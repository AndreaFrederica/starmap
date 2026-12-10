import {
  clientIpKey,
  getSession,
  handleAccount,
  tooManyRequests,
  type AccountEnv,
  type RateLimit,
} from './accounts';
import { CORS_HEADERS, jsonResponse } from './http';
import { handleCloudCatalog } from './cloudCatalog';

interface D1Result<T = Record<string, unknown>> {
  results: T[];
  success: boolean;
  meta: {
    last_row_id?: number;
    changes?: number;
  };
}

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<D1Result>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<D1Result[]>;
}

interface Fetcher {
  fetch(request: Request | string, init?: RequestInit): Promise<Response>;
}

interface Env extends AccountEnv {
  ASSETS: Fetcher;
  GUEST_READ_LIMIT: RateLimit;
  GUEST_WRITE_LIMIT: RateLimit;
}

interface CommentRow {
  id: number;
  body_id: string;
  body_name: string;
  author: string;
  ship_name: string;
  rating: number;
  content: string;
  likes: number;
  created_at: number;
}

interface BodyStatRow {
  body_id: string;
  body_name: string;
  category: string;
  nav_count: number;
  like_count: number;
  view_count: number;
  updated_at: number;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      }

      try {
        const ip = clientIpKey(request);
        if (url.pathname.startsWith('/api/account/')) {
          return await handleAccount(
            request,
            url.pathname.slice('/api/account/'.length),
            env,
            ip,
            env.GUEST_READ_LIMIT,
          );
        }
        const session = await getSession(request, env);
        if (!session) {
          const limiter = request.method === 'GET' ? env.GUEST_READ_LIMIT : env.GUEST_WRITE_LIMIT;
          if (!(await limiter.limit({ key: ip })).success) {
            return tooManyRequests('访问过于频繁，请稍后再试或登录账号');
          }
        } else if (request.method === 'POST') {
          const origin = request.headers.get('Origin');
          if (origin && origin !== url.origin)
            return jsonResponse({ error: '账号操作需要同源请求' }, 403);
        }

        if (url.pathname === '/api/cloud-catalog') {
          if (session && request.method === 'POST' &&
            !(await env.GUEST_WRITE_LIMIT.limit({ key: `cloud-catalog:${session.account_id}` })).success) {
            return tooManyRequests('云端星表写入过于频繁，请稍后再试');
          }
          return await handleCloudCatalog(request, url, env.DB, session?.account_id);
        }

        // GET /api/rankings?tab=hot|likes|views&limit=15
        if (request.method === 'GET' && url.pathname === '/api/rankings') {
          const tab = url.searchParams.get('tab') || 'hot';
          const limit = Math.max(1, Math.min(30, Number(url.searchParams.get('limit') || 15)));
          const orderCol =
            tab === 'likes'
              ? 'like_count DESC, nav_count DESC'
              : tab === 'views'
                ? 'view_count DESC, nav_count DESC'
                : 'nav_count DESC, like_count DESC';
          const { results } = await env.DB.prepare(
            `SELECT body_id, body_name, category, nav_count, like_count, view_count, updated_at
             FROM body_stats
             ORDER BY ${orderCol}
             LIMIT ?`,
          )
            .bind(limit)
            .all<BodyStatRow>();
          return jsonResponse({ items: results });
        }

        // POST /api/stats/hit { bodyId, bodyName, category, kind: 'nav'|'like'|'view' }
        if (request.method === 'POST' && url.pathname === '/api/stats/hit') {
          const payload = (await request.json()) as {
            bodyId?: string;
            bodyName?: string;
            category?: string;
            kind?: 'nav' | 'like' | 'view';
          };
          const bodyId = (payload.bodyId || '').trim().slice(0, 80);
          const bodyName = (payload.bodyName || bodyId).trim().slice(0, 80);
          const category = (payload.category || 'planet').trim().slice(0, 32);
          const kind = payload.kind === 'like' || payload.kind === 'view' ? payload.kind : 'nav';
          if (!bodyId) return jsonResponse({ error: 'Missing bodyId' }, 400);

          const navInc = kind === 'nav' ? 1 : 0;
          const likeInc = kind === 'like' ? 1 : 0;
          const viewInc = kind === 'view' ? 1 : 0;
          const now = Date.now();

          await env.DB.prepare(
            `INSERT INTO body_stats (body_id, body_name, category, nav_count, like_count, view_count, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(body_id) DO UPDATE SET
               body_name = excluded.body_name,
               category = excluded.category,
               nav_count = body_stats.nav_count + ?,
               like_count = body_stats.like_count + ?,
               view_count = body_stats.view_count + ?,
               updated_at = excluded.updated_at`,
          )
            .bind(
              bodyId,
              bodyName,
              category,
              navInc,
              likeInc,
              viewInc,
              now,
              navInc,
              likeInc,
              viewInc,
            )
            .run();

          const row = await env.DB.prepare(
            `SELECT body_id, body_name, category, nav_count, like_count, view_count, updated_at
             FROM body_stats WHERE body_id = ?`,
          )
            .bind(bodyId)
            .first<BodyStatRow>();

          return jsonResponse({ stat: row });
        }

        // GET /api/stats?bodyId=mars
        if (request.method === 'GET' && url.pathname === '/api/stats') {
          const bodyId = (url.searchParams.get('bodyId') || '').trim();
          if (!bodyId) return jsonResponse({ error: 'Missing bodyId' }, 400);
          const row = await env.DB.prepare(
            `SELECT body_id, body_name, category, nav_count, like_count, view_count, updated_at
             FROM body_stats WHERE body_id = ?`,
          )
            .bind(bodyId)
            .first<BodyStatRow>();
          return jsonResponse({
            stat: row ?? {
              body_id: bodyId,
              body_name: bodyId,
              category: 'planet',
              nav_count: 0,
              like_count: 0,
              view_count: 0,
              updated_at: 0,
            },
          });
        }

        // GET /api/comments/recent?limit=20
        if (request.method === 'GET' && url.pathname === '/api/comments/recent') {
          const limit = Math.max(1, Math.min(50, Number(url.searchParams.get('limit') || 20)));
          const { results } = await env.DB.prepare(
            `SELECT id, body_id, body_name, author, ship_name, rating, content, likes, created_at
             FROM body_comments
             ORDER BY created_at DESC
             LIMIT ?`,
          )
            .bind(limit)
            .all<CommentRow>();
          return jsonResponse({ comments: results });
        }

        // GET /api/comments?bodyId=mars&limit=30
        if (request.method === 'GET' && url.pathname === '/api/comments') {
          const bodyId = (url.searchParams.get('bodyId') || '').trim();
          if (!bodyId) return jsonResponse({ error: 'Missing bodyId' }, 400);
          const limit = Math.max(1, Math.min(60, Number(url.searchParams.get('limit') || 30)));

          const [{ results }, stats] = await Promise.all([
            env.DB.prepare(
              `SELECT id, body_id, body_name, author, ship_name, rating, content, likes, created_at
               FROM body_comments
               WHERE body_id = ?
               ORDER BY created_at DESC
               LIMIT ?`,
            )
              .bind(bodyId, limit)
              .all<CommentRow>(),
            env.DB.prepare(
              `SELECT COUNT(*) AS count, COALESCE(AVG(rating), 0) AS avg_rating
               FROM body_comments
               WHERE body_id = ?`,
            )
              .bind(bodyId)
              .first<{ count: number; avg_rating: number }>(),
          ]);

          return jsonResponse({
            comments: results,
            stats: {
              count: Number(stats?.count ?? 0),
              avgRating: Number(stats?.avg_rating ?? 0),
            },
          });
        }

        // POST /api/comments
        if (request.method === 'POST' && url.pathname === '/api/comments') {
          const payload = (await request.json()) as {
            bodyId?: string;
            bodyName?: string;
            author?: string;
            shipName?: string;
            rating?: number;
            content?: string;
          };

          const bodyId = (payload.bodyId || '').trim().slice(0, 80);
          const bodyName = (payload.bodyName || bodyId).trim().slice(0, 80);
          const author =
            session?.username ??
            ((payload.author || '匿名宇航员').trim().slice(0, 32) || '匿名宇航员');
          const shipName = (payload.shipName || '').trim().slice(0, 64);
          const rating = Math.max(1, Math.min(5, Math.round(Number(payload.rating) || 5)));
          const content = (payload.content || '').trim().slice(0, 500);

          if (!bodyId || !content) {
            return jsonResponse({ error: '请填写有效的天体 ID 与评论内容' }, 400);
          }

          const now = Date.now();
          const res = await env.DB.prepare(
            `INSERT INTO body_comments (body_id, body_name, author, ship_name, rating, content, likes, created_at)
             VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
          )
            .bind(bodyId, bodyName, author, shipName, rating, content, now)
            .run();

          const created: CommentRow = {
            id: Number(res.meta.last_row_id ?? 0),
            body_id: bodyId,
            body_name: bodyName,
            author,
            ship_name: shipName,
            rating,
            content,
            likes: 0,
            created_at: now,
          };
          return jsonResponse({ comment: created }, 201);
        }

        // POST /api/comments/:id/like
        const likeMatch = url.pathname.match(/^\/api\/comments\/(\d+)\/like$/);
        if (request.method === 'POST' && likeMatch) {
          const id = Number(likeMatch[1]);
          await env.DB.prepare(`UPDATE body_comments SET likes = likes + 1 WHERE id = ?`)
            .bind(id)
            .run();
          const updated = await env.DB.prepare(`SELECT id, likes FROM body_comments WHERE id = ?`)
            .bind(id)
            .first<{ id: number; likes: number }>();
          if (!updated) return jsonResponse({ error: 'Not found' }, 404);
          return jsonResponse(updated);
        }

        return jsonResponse({ error: 'API route not found' }, 404);
      } catch (err) {
        console.error('Worker API error:', err);
        return jsonResponse({ error: 'Database operation failed' }, 500);
      }
    }

    // Serve SPA static assets for all non-API routes
    return env.ASSETS.fetch(request);
  },
};
