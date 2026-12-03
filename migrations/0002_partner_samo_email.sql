-- Forma "Postanite partner" sada traži samo e-mail (bez tvrtke, imena i poruke).
-- SQLite ne može maknuti NOT NULL sa stupca, zato tablicu gradimo iznova i prenosimo adrese.
CREATE TABLE partner_upiti_novo (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kreirano TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  email TEXT NOT NULL,
  stranica TEXT
);

INSERT INTO partner_upiti_novo (id, kreirano, email, stranica)
  SELECT id, kreirano, email, stranica FROM partner_upiti;

DROP TABLE partner_upiti;
ALTER TABLE partner_upiti_novo RENAME TO partner_upiti;

CREATE INDEX IF NOT EXISTS idx_partner_upiti_email ON partner_upiti (email, kreirano);
