-- recuperação de senha da equipe (clientes usam o código de acesso da ficha)
ALTER TABLE users ADD COLUMN reset_code TEXT;
ALTER TABLE users ADD COLUMN reset_expires TEXT;
-- verificação em duas etapas (aplicativo autenticador), opcional por usuário
ALTER TABLE users ADD COLUMN totp_secret TEXT;
ALTER TABLE users ADD COLUMN totp_pending TEXT;
ALTER TABLE users ADD COLUMN totp_last INTEGER;
-- correção de lançamento manual sem apagar o histórico
ALTER TABLE cash_entries ADD COLUMN reversal_of INTEGER REFERENCES cash_entries(id);
CREATE UNIQUE INDEX uq_cash_reversal ON cash_entries(reversal_of) WHERE reversal_of IS NOT NULL;
-- arte de divulgação anexada à campanha
ALTER TABLE campaigns ADD COLUMN image TEXT DEFAULT '';
