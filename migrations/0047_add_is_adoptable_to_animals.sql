-- Marks a sponsored pet as available for adoption. Public pages render an
-- "Adoptable" badge from this flag; it is independent of sponsorship status.
ALTER TABLE animals ADD COLUMN is_adoptable INTEGER NOT NULL DEFAULT 0;
