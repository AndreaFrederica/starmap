import { CLOUD_ENTRY_BYTES, parseCatalogDraft, type CatalogDraft } from '../src/data/cloudCatalog';
import { jsonResponse } from './http';
import type { D1Database } from './index';

interface CatalogRow {
  id: string;
  username: string;
  account_id: string;
  payload: string;
  updated_at: number;
}

const rowFields = 'c.id, a.username, c.account_id, c.payload, c.updated_at';
const uuid = /^community-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const pageSize = 24;

function serialize(row: CatalogRow, owner?: string) {
  return { id: row.id, author: row.username, mine: row.account_id === owner, updatedAt: row.updated_at,
    draft: JSON.parse(row.payload) as CatalogDraft };
}

async function readPayload(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('缺少条目数据');
  const decoder = new TextDecoder();
  let size = 0;
  let body = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) return JSON.parse(body + decoder.decode()) as unknown;
    size += value.byteLength;
    if (size > CLOUD_ENTRY_BYTES + 1024) {
      await reader.cancel();
      throw new Error('单条数据超过 128 KiB');
    }
    body += decoder.decode(value, { stream: true });
  }
}

export async function handleCloudCatalog(request: Request, url: URL, db: D1Database, owner?: string): Promise<Response> {
  if (request.method === 'GET') {
    const entryId = url.searchParams.get('id');
    if (entryId) {
      if (!uuid.test(entryId)) return jsonResponse({ error: '条目编号无效' }, 400);
      const row = await db.prepare(`SELECT ${rowFields} FROM cloud_catalog c JOIN accounts a ON c.account_id = a.id WHERE c.id = ?`)
        .bind(entryId).first<CatalogRow>();
      return row ? jsonResponse({ entry: serialize(row, owner) }) : jsonResponse({ error: '条目不存在' }, 404);
    }
    const mine = url.searchParams.get('mine') === '1';
    if (mine && !owner) return jsonResponse({ error: '请先登录' }, 401);
    const page = Math.max(0, Math.min(100_000, Math.trunc(Number(url.searchParams.get('page')) || 0)));
    const statement = db.prepare(`SELECT ${rowFields} FROM cloud_catalog c JOIN accounts a ON c.account_id = a.id
      ${mine ? 'WHERE c.account_id = ?' : ''} ORDER BY c.updated_at DESC, c.id DESC LIMIT ? OFFSET ?`);
    const { results } = await statement.bind(...(mine ? [owner] : []), pageSize + 1, page * pageSize).all<CatalogRow>();
    const quota = owner ? await db.prepare('SELECT count(*) AS count, coalesce(sum(bytes), 0) AS bytes FROM cloud_catalog WHERE account_id = ?')
      .bind(owner).first() : null;
    return jsonResponse({ entries: results.slice(0, pageSize).map((row) => serialize(row, owner)), more: results.length > pageSize, quota });
  }
  if (request.method !== 'POST') return jsonResponse({ error: '请求方法无效' }, 405);
  if (!owner) return jsonResponse({ error: '请先登录再上传' }, 401);
  let payload: { action?: unknown; id?: unknown; draft?: unknown };
  try {
    const input = await readPayload(request);
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('上传格式无效');
    payload = input;
  } catch (error) {
    return jsonResponse({ error: error instanceof SyntaxError ? 'JSON 格式无效' : error instanceof Error ? error.message : '读取失败' }, 400);
  }
  if (payload.id !== undefined && (typeof payload.id !== 'string' || !uuid.test(payload.id))) {
    return jsonResponse({ error: '条目编号无效' }, 400);
  }
  if (payload.action === 'delete') {
    const result = await db.prepare('DELETE FROM cloud_catalog WHERE id = ? AND account_id = ?').bind(payload.id ?? '', owner).run();
    return result.meta.changes ? jsonResponse({ ok: true }) : jsonResponse({ error: '条目不存在或无权修改' }, 404);
  }
  if (payload.action !== 'save') return jsonResponse({ error: '操作无效' }, 400);
  let draft: CatalogDraft;
  try {
    draft = parseCatalogDraft(payload.draft);
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : '条目内容无效' }, 400);
  }
  const id = payload.id ?? `community-${crypto.randomUUID()}`;
  if (draft.kind === 'body' && draft.orbit?.parentId === id) return jsonResponse({ error: '母体不能引用自身' }, 400);
  const contents = JSON.stringify(draft);
  const bytes = new TextEncoder().encode(contents).length;
  if (bytes > CLOUD_ENTRY_BYTES) return jsonResponse({ error: '单条数据超过 128 KiB' }, 413);
  const updatedAt = Date.now();
  try {
    if (payload.id) {
      const result = await db.prepare('UPDATE cloud_catalog SET payload = ?, bytes = ?, updated_at = ? WHERE id = ? AND account_id = ?')
        .bind(contents, bytes, updatedAt, id, owner).run();
      if (!result.meta.changes) return jsonResponse({ error: '条目不存在或无权修改' }, 404);
    } else {
      await db.prepare('INSERT INTO cloud_catalog (id, account_id, payload, bytes, updated_at) VALUES (?, ?, ?, ?, ?)')
        .bind(id, owner, contents, bytes, updatedAt).run();
    }
  } catch (error) {
    if (String(error).includes('cloud_catalog_quota')) return jsonResponse({ error: '已达到账号限额（30 条或 2 MiB）' }, 409);
    throw error;
  }
  const row = await db.prepare(`SELECT ${rowFields} FROM cloud_catalog c JOIN accounts a ON c.account_id = a.id WHERE c.id = ?`)
    .bind(id).first<CatalogRow>();
  return row ? jsonResponse({ entry: serialize(row, owner) }) : jsonResponse({ error: '条目已被删除' }, 404);
}
