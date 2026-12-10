CREATE TABLE cloud_catalog (
  id TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  payload TEXT NOT NULL,
  bytes INTEGER NOT NULL CHECK(bytes BETWEEN 1 AND 131072),
  updated_at INTEGER NOT NULL
);

CREATE INDEX cloud_catalog_owner ON cloud_catalog (account_id);
CREATE INDEX cloud_catalog_recent ON cloud_catalog (updated_at DESC, id DESC);

CREATE TRIGGER cloud_catalog_insert_quota BEFORE INSERT ON cloud_catalog
WHEN (SELECT count(*) FROM cloud_catalog WHERE account_id = NEW.account_id) >= 30
  OR (SELECT coalesce(sum(bytes), 0) FROM cloud_catalog WHERE account_id = NEW.account_id) + NEW.bytes > 2097152
BEGIN
  SELECT RAISE(ABORT, 'cloud_catalog_quota');
END;

CREATE TRIGGER cloud_catalog_update_quota BEFORE UPDATE OF bytes ON cloud_catalog
WHEN (SELECT coalesce(sum(bytes), 0) FROM cloud_catalog WHERE account_id = NEW.account_id AND id <> OLD.id) + NEW.bytes > 2097152
BEGIN
  SELECT RAISE(ABORT, 'cloud_catalog_quota');
END;
