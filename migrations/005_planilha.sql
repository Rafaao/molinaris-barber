-- Fila de clientes a copiar para a planilha do Google (opcional).
-- Os gatilhos pegam qualquer cadastro ou alteração, venha de onde vier no sistema.
-- old_phone/sent_phone: telefones sob os quais a linha pode estar na planilha.
CREATE TABLE sheet_queue (
  client_id INTEGER PRIMARY KEY, version INTEGER NOT NULL DEFAULT 1,
  old_phone TEXT NOT NULL DEFAULT '', sent_phone TEXT NOT NULL DEFAULT '',
  attempts INTEGER NOT NULL DEFAULT 0, next_try TEXT NOT NULL DEFAULT '', error TEXT NOT NULL DEFAULT ''
);
CREATE TABLE sheet_state (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE TRIGGER sheet_queue_novo AFTER INSERT ON clients BEGIN
  INSERT INTO sheet_queue (client_id) VALUES (new.id)
  ON CONFLICT(client_id) DO UPDATE SET version = version + 1, next_try = '';
END;
CREATE TRIGGER sheet_queue_mudou AFTER UPDATE OF name, phone, birthday, instagram, city, source, referred_by_id, referral_note, notes, active ON clients BEGIN
  INSERT INTO sheet_queue (client_id, old_phone) VALUES (new.id, old.phone)
  ON CONFLICT(client_id) DO UPDATE SET version = version + 1, next_try = '',
    old_phone = CASE WHEN old_phone = '' THEN excluded.old_phone ELSE old_phone END;
END;

-- quem já estava cadastrado também vai para a planilha quando ela for configurada
INSERT INTO sheet_queue (client_id) SELECT id FROM clients;
