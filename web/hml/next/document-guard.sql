-- Only in a separate, empty synthetic database after M023.
-- Incompatible with the H1/H2 marker by design. Initial state denies access.
CREATE TABLE hml_extension_guard (
  id INTEGER PRIMARY KEY CHECK (id=1),
  stage TEXT NOT NULL CHECK (stage IN ('DISABLED','H3','H4')),
  client_id TEXT NOT NULL CHECK (client_id='pjbdiomghcbjofgkhgkelakeibnmnbjp')
);
INSERT INTO hml_extension_guard(id,stage,client_id)
VALUES(1,'DISABLED','pjbdiomghcbjofgkhgkelakeibnmnbjp');
-- H3 and H4 share the documentary client. Do not promote an existing
-- credential or unconsumed code. Disabling must always remain possible.
CREATE TRIGGER hml_document_phase_change BEFORE UPDATE OF stage ON hml_extension_guard
WHEN NEW.stage <> OLD.stage AND NEW.stage <> 'DISABLED' AND (
  EXISTS (SELECT 1 FROM extensao_credenciais WHERE revogado IS NULL AND expira > unixepoch())
  OR EXISTS (SELECT 1 FROM extensao_autorizacoes WHERE consumo_id IS NULL AND expira > unixepoch())
  OR EXISTS (SELECT 1 FROM pncp_document_slots WHERE expira > unixepoch())
)
BEGIN
  SELECT RAISE(ABORT,'hml_document_active_session');
END;
