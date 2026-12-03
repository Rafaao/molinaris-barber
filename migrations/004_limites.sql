-- Contagem de usos para limitar abuso (agendamentos pelo site e pedidos de código)
CREATE TABLE rate_hits (kind TEXT NOT NULL, key TEXT NOT NULL, at TEXT NOT NULL);
CREATE INDEX rate_hits_busca ON rate_hits (kind, key, at);
CREATE INDEX access_log_recentes ON access_log (event, at);
