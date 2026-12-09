CREATE TABLE accounts (
  id TEXT PRIMARY KEY NOT NULL,
  username TEXT NOT NULL COLLATE NOCASE UNIQUE,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  registration_ip_key TEXT NOT NULL
);

CREATE INDEX idx_accounts_registration_ip ON accounts (registration_ip_key);

CREATE TABLE account_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

CREATE INDEX idx_account_sessions_expiry ON account_sessions (expires_at);
