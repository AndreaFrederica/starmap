export interface BodyComment {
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

export interface BodyStat {
  body_id: string;
  body_name: string;
  category: string;
  nav_count: number;
  like_count: number;
  view_count: number;
  updated_at: number;
}

export type RankingTab = 'hot' | 'likes' | 'views';

const API_BASE =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'https://starmap.qwe1798418253.workers.dev'
    : '';

export async function fetchBodyComments(
  bodyId: string,
  limit = 30,
): Promise<{ comments: BodyComment[]; stats: { count: number; avgRating: number } }> {
  const res = await fetch(
    `${API_BASE}/api/comments?bodyId=${encodeURIComponent(bodyId)}&limit=${limit}`,
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as {
    comments: BodyComment[];
    stats: { count: number; avgRating: number };
  };
}

export async function fetchRecentComments(limit = 20): Promise<BodyComment[]> {
  const res = await fetch(`${API_BASE}/api/comments/recent?limit=${limit}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as { comments: BodyComment[] };
  return data.comments ?? [];
}

export async function postBodyComment(payload: {
  bodyId: string;
  bodyName: string;
  author: string;
  shipName: string;
  rating: number;
  content: string;
}): Promise<BodyComment> {
  const res = await fetch(`${API_BASE}/api/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  const data = (await res.json()) as { comment: BodyComment };
  return data.comment;
}

export async function likeBodyComment(commentId: number): Promise<number> {
  const res = await fetch(`${API_BASE}/api/comments/${commentId}/like`, { method: 'POST' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as { likes: number };
  return data.likes;
}

export async function fetchRankings(tab: RankingTab, limit = 15): Promise<BodyStat[]> {
  const res = await fetch(`${API_BASE}/api/rankings?tab=${tab}&limit=${limit}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as { items: BodyStat[] };
  return data.items ?? [];
}

export async function fetchBodyStat(bodyId: string): Promise<BodyStat | null> {
  const res = await fetch(`${API_BASE}/api/stats?bodyId=${encodeURIComponent(bodyId)}`);
  if (!res.ok) return null;
  const data = (await res.json()) as { stat?: BodyStat };
  return data.stat ?? null;
}

export async function hitBodyStat(payload: {
  bodyId: string;
  bodyName: string;
  category: string;
  kind: 'nav' | 'like' | 'view';
}): Promise<BodyStat | null> {
  try {
    const res = await fetch(`${API_BASE}/api/stats/hit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { stat?: BodyStat };
    return data.stat ?? null;
  } catch {
    return null;
  }
}
