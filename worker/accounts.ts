import type { D1Database } from './index';
import { jsonResponse } from './http';

export interface RateLimit {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface AccountEnv {
  DB: D1Database;
  ACCOUNT_SECRET: string;
  AUTH_ATTEMPT_LIMIT: RateLimit;
}

interface Session {
  id: string;
  account_id: string;
  username: string;
}

const SESSION_NAME = '__Host-starmap_session';
const SESSION_AGE = 30 * 24 * 60 * 60;
const ACCOUNT_LIMIT = 3;
const encoder = new TextEncoder();

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function fromHex(value: string): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(value.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(value.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

const hmacAlgorithm = { name: 'HMAC', hash: 'SHA-256' };

function signingKey(secret: string) {
  return crypto.subtle.importKey('raw', encoder.encode(secret), hmacAlgorithm, false, [
    'sign',
    'verify',
  ]);
}

async function sign(secret: string, value: string): Promise<string> {
  const signature = await crypto.subtle.sign(
    'HMAC',
    await signingKey(secret),
    encoder.encode(value),
  );
  return hex(new Uint8Array(signature));
}

async function passwordHash(secret: string, password: string, salt: string) {
  const peppered = await sign(secret, `password:${password}`);
  const key = await crypto.subtle.importKey('raw', fromHex(peppered), 'PBKDF2', false, [
    'deriveBits',
  ]);
  return new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(salt), iterations: 100_000 },
      key,
      256,
    ),
  );
}

function equalHash(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a[i]! ^ b[i]!;
  return mismatch === 0;
}

export function clientIpKey(request: Request): string {
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip) return 'unknown';
  if (!ip.includes(':')) return ip;
  const [left = '', right = ''] = ip.toLowerCase().split('::');
  const first = left ? left.split(':') : [];
  const last = right ? right.split(':') : [];
  const expanded = [
    ...first,
    ...Array<string>(Math.max(0, 8 - first.length - last.length)).fill('0'),
    ...last,
  ];
  return `${expanded
    .slice(0, 4)
    .map((word) => word.padStart(4, '0'))
    .join(':')}::/64`;
}

function sessionCookie(value: string, maxAge: number) {
  return `${SESSION_NAME}=${value}; Path=/; Max-Age=${maxAge}; Secure; HttpOnly; SameSite=Lax`;
}

export async function getSession(request: Request, env: AccountEnv): Promise<Session | null> {
  const cookie = request.headers
    .get('Cookie')
    ?.match(/(?:^|;\s*)__Host-starmap_session=([^;]*)/)?.[1];
  const token = cookie?.match(/^([\da-f]{64})\.([\da-f]{64})$/);
  const id = token?.[1];
  const signature = token?.[2];
  if (!id || !signature) return null;
  const valid = await crypto.subtle.verify(
    'HMAC',
    await signingKey(env.ACCOUNT_SECRET),
    fromHex(signature),
    encoder.encode(`session:${id}`),
  );
  if (!valid) return null;
  return env.DB.prepare(
    `SELECT s.id, s.account_id, a.username FROM account_sessions s JOIN accounts a ON a.id = s.account_id
     WHERE s.id = ? AND s.expires_at > ?`,
  )
    .bind(id, Date.now())
    .first<Session>();
}

export function tooManyRequests(error: string) {
  return jsonResponse({ error }, 429, { 'Retry-After': '60' });
}

export async function handleAccount(
  request: Request,
  action: string,
  env: AccountEnv,
  ip: string,
  guestReadLimit: RateLimit,
) {
  if (request.method === 'GET' && action === 'me') {
    const session = await getSession(request, env);
    if (!session && !(await guestReadLimit.limit({ key: ip })).success) {
      return tooManyRequests('访问过于频繁，请稍后再试或登录账号');
    }
    return jsonResponse({ account: session ? { username: session.username } : null });
  }
  if (request.method !== 'POST' || !['register', 'login', 'logout'].includes(action)) {
    return jsonResponse({ error: 'API route not found' }, 404);
  }
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) {
    return jsonResponse({ error: '账号操作需要同源请求' }, 403);
  }
  if (action === 'logout') {
    const session = await getSession(request, env);
    if (session)
      await env.DB.prepare('DELETE FROM account_sessions WHERE id = ?').bind(session.id).run();
    return jsonResponse({ account: null }, 200, { 'Set-Cookie': sessionCookie('', 0) });
  }
  if (!(await env.AUTH_ATTEMPT_LIMIT.limit({ key: ip })).success) {
    return tooManyRequests('账号操作过于频繁，请稍后再试');
  }
  const payload = (await request.json().catch(() => null)) as {
    username?: unknown;
    password?: unknown;
  } | null;
  const username = typeof payload?.username === 'string' ? payload.username.trim() : '';
  const password = payload?.password;
  if (
    !/^[a-zA-Z0-9_]{3,24}$/.test(username) ||
    typeof password !== 'string' ||
    password.length < 10 ||
    password.length > 128
  ) {
    return jsonResponse(
      { error: '用户名须为 3–24 位字母、数字或下划线，密码须为 10–128 个字符' },
      400,
    );
  }

  const id = hex(crypto.getRandomValues(new Uint8Array(32)));
  const now = Date.now();
  const expiresAt = now + SESSION_AGE * 1000;
  const signature = await sign(env.ACCOUNT_SECRET, `session:${id}`);
  let accountName = username;

  if (action === 'register') {
    if (ip === 'unknown') return jsonResponse({ error: '无法识别注册来源' }, 403);
    const ipKey = await sign(env.ACCOUNT_SECRET, `registration:${ip}`);
    const accountId = crypto.randomUUID();
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    const hash = hex(await passwordHash(env.ACCOUNT_SECRET, password, salt));
    // D1 serializes this conditional insert and creates the session in the same transaction.
    const [created] = await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO accounts (id, username, password_salt, password_hash, registration_ip_key)
         SELECT ?, ?, ?, ?, ?
         WHERE (SELECT COUNT(*) FROM accounts WHERE registration_ip_key = ?) < ?
         ON CONFLICT(username) DO NOTHING`,
      ).bind(accountId, username, salt, hash, ipKey, ipKey, ACCOUNT_LIMIT),
      env.DB.prepare(
        `INSERT INTO account_sessions (id, account_id, expires_at)
         SELECT ?, id, ? FROM accounts WHERE id = ?`,
      ).bind(id, expiresAt, accountId),
      env.DB.prepare('DELETE FROM account_sessions WHERE expires_at <= ?').bind(now),
    ]);
    if (!created?.meta.changes) {
      const count = await env.DB.prepare(
        'SELECT COUNT(*) AS count FROM accounts WHERE registration_ip_key = ?',
      )
        .bind(ipKey)
        .first<{ count: number }>();
      if ((count?.count ?? 0) >= ACCOUNT_LIMIT) {
        return jsonResponse({ error: '当前网络已达到注册上限（3 个账号）' }, 403);
      }
      return jsonResponse({ error: '用户名已被使用' }, 409);
    }
  } else {
    const account = await env.DB.prepare(
      'SELECT id, username, password_salt, password_hash FROM accounts WHERE username = ?',
    )
      .bind(username)
      .first<{ id: string; username: string; password_salt: string; password_hash: string }>();
    const hash = await passwordHash(
      env.ACCOUNT_SECRET,
      password,
      account?.password_salt ?? '0'.repeat(32),
    );
    if (!equalHash(hash, fromHex(account?.password_hash ?? '0'.repeat(64))) || !account) {
      return jsonResponse({ error: '用户名或密码错误' }, 401);
    }
    accountName = account.username;
    await env.DB.batch([
      env.DB.prepare('DELETE FROM account_sessions WHERE expires_at <= ?').bind(now),
      env.DB.prepare(
        'INSERT INTO account_sessions (id, account_id, expires_at) VALUES (?, ?, ?)',
      ).bind(id, account.id, expiresAt),
    ]);
  }
  return jsonResponse({ account: { username: accountName } }, action === 'register' ? 201 : 200, {
    'Set-Cookie': sessionCookie(`${id}.${signature}`, SESSION_AGE),
  });
}
