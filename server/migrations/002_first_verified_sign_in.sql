ALTER TABLE users ADD COLUMN first_verified_login_at TEXT;

ALTER TABLE sessions
  ADD COLUMN is_first_verified_login INTEGER NOT NULL DEFAULT 0
  CHECK (is_first_verified_login IN (0, 1));
