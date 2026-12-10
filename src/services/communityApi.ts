import type { CatalogDraft, CloudEntry, CloudQuota } from '@/data/cloudCatalog';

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

export interface CommunityAccount {
  username: string;
}

async function apiError(res: Response): Promise<Error> {
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  return new Error(data.error || `HTTP ${res.status}`);
}

export async function fetchCloudCatalog(page: number, mine: boolean) {
  const res = await fetch(`/api/cloud-catalog?page=${page}&mine=${mine ? 1 : 0}`);
  if (!res.ok) throw await apiError(res);
  return (await res.json()) as { entries: CloudEntry[]; more: boolean; quota: CloudQuota | null };
}

export async function fetchCloudEntry(id: string) {
  const res = await fetch(`/api/cloud-catalog?id=${encodeURIComponent(id)}`);
  if (!res.ok) throw await apiError(res);
  return ((await res.json()) as { entry: CloudEntry }).entry;
}

export async function writeCloudEntry(payload: { action: 'save'; id?: string; draft: CatalogDraft } | { action: 'delete'; id: string }) {
  const res = await fetch('/api/cloud-catalog', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  if (!res.ok) throw await apiError(res);
  return (await res.json()) as { entry?: CloudEntry };
}

export async function requestAccount(
  action: 'me' | 'login' | 'register' | 'logout',
  credentials?: { username: string; password: string },
): Promise<CommunityAccount | null> {
  const res = await fetch(`/api/account/${action}`, {
    method: action === 'me' ? 'GET' : 'POST',
    ...(credentials && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    }),
  });
  if (!res.ok) throw await apiError(res);
  const data = (await res.json()) as { account: CommunityAccount | null };
  return data.account;
}

export async function fetchBodyComments(
  bodyId: string,
  limit = 30,
): Promise<{ comments: BodyComment[]; stats: { count: number; avgRating: number } }> {
  const res = await fetch(`/api/comments?bodyId=${encodeURIComponent(bodyId)}&limit=${limit}`);
  if (!res.ok) throw await apiError(res);
  return (await res.json()) as {
    comments: BodyComment[];
    stats: { count: number; avgRating: number };
  };
}

export async function fetchRecentComments(limit = 20): Promise<BodyComment[]> {
  const res = await fetch(`/api/comments/recent?limit=${limit}`);
  if (!res.ok) throw await apiError(res);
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
  const res = await fetch('/api/comments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw await apiError(res);
  const data = (await res.json()) as { comment: BodyComment };
  return data.comment;
}

export async function likeBodyComment(commentId: number): Promise<number> {
  const res = await fetch(`/api/comments/${commentId}/like`, { method: 'POST' });
  if (!res.ok) throw await apiError(res);
  const data = (await res.json()) as { likes: number };
  return data.likes;
}

export async function fetchRankings(tab: RankingTab, limit = 15): Promise<BodyStat[]> {
  const res = await fetch(`/api/rankings?tab=${tab}&limit=${limit}`);
  if (!res.ok) throw await apiError(res);
  const data = (await res.json()) as { items: BodyStat[] };
  return data.items ?? [];
}

export async function fetchBodyStat(bodyId: string): Promise<BodyStat | null> {
  const res = await fetch(`/api/stats?bodyId=${encodeURIComponent(bodyId)}`);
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
    const res = await fetch('/api/stats/hit', {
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
