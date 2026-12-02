-- Upiti s forme "Postanite partner" na aibg.best.hr.
-- Podatke brišemo nakon natjecanja (tako piše i u privoli na formi).
CREATE TABLE IF NOT EXISTS partner_upiti (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kreirano TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  tvrtka TEXT NOT NULL,
  ime TEXT NOT NULL,
  email TEXT NOT NULL,
  poruka TEXT,
  stranica TEXT
);

CREATE INDEX IF NOT EXISTS idx_partner_upiti_email ON partner_upiti (email, kreirano);
