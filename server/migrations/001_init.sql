CREATE TABLE users (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL,
  email_normalized TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  email_verified_at TEXT,
  guest_imported_at TEXT,
  created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX users_email_normalized_unique
  ON users (email_normalized);

CREATE TABLE sessions (
  id_hash TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  idle_expires_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX sessions_user_id ON sessions (user_id);
CREATE INDEX sessions_expiry ON sessions (expires_at, idle_expires_at);

CREATE TABLE email_tokens (
  token_hash TEXT PRIMARY KEY NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('verify', 'reset')),
  user_id TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX email_tokens_user_type
  ON email_tokens (user_id, type, used_at);

CREATE TABLE habits (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 40),
  created_at TEXT NOT NULL,
  growth_total INTEGER NOT NULL DEFAULT 0 CHECK (growth_total >= 0),
  UNIQUE (id, user_id),
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX habits_user_id ON habits (user_id);

CREATE TABLE completions (
  habit_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  date TEXT NOT NULL CHECK (date GLOB '????-??-??'),
  created_at TEXT NOT NULL,
  PRIMARY KEY (habit_id, date),
  FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  FOREIGN KEY (habit_id, user_id)
    REFERENCES habits (id, user_id) ON DELETE CASCADE
);

CREATE INDEX completions_user_date ON completions (user_id, date);
