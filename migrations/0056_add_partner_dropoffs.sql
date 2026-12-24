-- 0056_add_partner_dropoffs.sql
-- Partner drop-off locations and the frozen meal drop-offs recorded against
-- admin-managed frozen service weeks.

CREATE TABLE IF NOT EXISTS partner_locations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  address1 TEXT NOT NULL,
  address2 TEXT,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  zip_code TEXT NOT NULL,
  contact_name TEXT,
  contact_phone TEXT,
  contact_email TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS partner_dropoffs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  partner_location_id INTEGER NOT NULL REFERENCES partner_locations(id),
  frozen_week_id INTEGER NOT NULL REFERENCES frozen_service_weeks(id),
  dropoff_date TEXT NOT NULL,
  plate_quantity INTEGER NOT NULL CHECK (plate_quantity >= 1),
  comments TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- One drop-off entry per location per frozen service week.
CREATE UNIQUE INDEX IF NOT EXISTS idx_partner_dropoffs_location_week
  ON partner_dropoffs(partner_location_id, frozen_week_id);

CREATE INDEX IF NOT EXISTS idx_partner_dropoffs_week
  ON partner_dropoffs(frozen_week_id);

CREATE INDEX IF NOT EXISTS idx_partner_dropoffs_date
  ON partner_dropoffs(dropoff_date);
