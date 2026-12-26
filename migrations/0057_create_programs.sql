-- 0057_create_programs.sql
-- Program lifecycle state used by the admin Programs page and public program visibility.

CREATE TABLE IF NOT EXISTS programs (
  slug TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  archived_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO programs (slug, status) VALUES
  ('meal-delivery', 'active'),
  ('legal-observers', 'active'),
  ('community-pets', 'active'),
  ('winter-food-drive', 'active');
