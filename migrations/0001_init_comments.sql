CREATE TABLE IF NOT EXISTS body_comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  body_id TEXT NOT NULL,
  body_name TEXT NOT NULL,
  author TEXT NOT NULL,
  ship_name TEXT NOT NULL DEFAULT '',
  rating INTEGER NOT NULL DEFAULT 5,
  content TEXT NOT NULL,
  likes INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_body_comments_body_time
  ON body_comments (body_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_body_comments_recent
  ON body_comments (created_at DESC);

CREATE TABLE IF NOT EXISTS body_stats (
  body_id TEXT PRIMARY KEY,
  body_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'planet',
  nav_count INTEGER NOT NULL DEFAULT 0,
  like_count INTEGER NOT NULL DEFAULT 0,
  view_count INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_body_stats_nav ON body_stats (nav_count DESC);
CREATE INDEX IF NOT EXISTS idx_body_stats_like ON body_stats (like_count DESC);
CREATE INDEX IF NOT EXISTS idx_body_stats_view ON body_stats (view_count DESC);
