CREATE TABLE inquiries (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  company TEXT NOT NULL,
  contact TEXT NOT NULL,
  email TEXT NOT NULL,
  country TEXT NOT NULL,
  port TEXT NOT NULL,
  brief TEXT NOT NULL,
  filename TEXT NOT NULL,
  object_key TEXT NOT NULL
);
