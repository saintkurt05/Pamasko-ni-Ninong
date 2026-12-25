CREATE TABLE settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  giver TEXT NOT NULL,
  message TEXT NOT NULL,
  reveal_message TEXT NOT NULL,
  release_at INTEGER NOT NULL            -- epoch milliseconds
);

CREATE TABLE recipients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  amount_centavos INTEGER NOT NULL CHECK (amount_centavos > 0),
  note TEXT NOT NULL DEFAULT '',
  token_hash TEXT NOT NULL UNIQUE,       -- used to look up an invitation
  token_enc TEXT NOT NULL,               -- encrypted, so the dashboard can show the link again
  created_at INTEGER NOT NULL,
  sent_at INTEGER                        -- set only when the admin confirms the GCash transfer
);

CREATE TABLE submissions (
  recipient_id TEXT PRIMARY KEY REFERENCES recipients(id) ON DELETE CASCADE,
  payload_enc TEXT NOT NULL,
  submitted_at INTEGER NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  password_tag TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);

-- Starting values. Change them on the admin page.
INSERT INTO settings (id, giver, message, reveal_message, release_at) VALUES (
  1,
  'Ninong',
  'Hi {name}! May pamasko para sa’yo si {giver}.',
  'Maligayang Pasko, {name}! Mula kay {giver}.',
  1829664000000                          -- 2027-12-25 00:00, Philippine time
);
