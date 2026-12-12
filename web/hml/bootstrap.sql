-- Marcador exclusivo do D1 novo e sintético da extensão. Fora da cadeia comercial.
CREATE TABLE hml_extension_guard (
  id INTEGER PRIMARY KEY CHECK (id=1),
  stage TEXT NOT NULL CHECK (stage='H1_H2_READ_ONLY'),
  client_id TEXT NOT NULL
);
INSERT INTO hml_extension_guard(id,stage,client_id)
VALUES(1,'H1_H2_READ_ONLY','cmkpblfelhlaknkgieinkbjehklcbkec');
