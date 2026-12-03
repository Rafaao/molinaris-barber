CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE TABLE barbers (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT DEFAULT '', photo TEXT DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0, is_demo INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE campaigns (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, channel TEXT NOT NULL, start_date TEXT, end_date TEXT,
  cost_cents INTEGER NOT NULL DEFAULT 0, reach INTEGER, clicks INTEGER, notes TEXT DEFAULT '',
  is_demo INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE clients (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE, birthday TEXT, instagram TEXT DEFAULT '',
  city TEXT DEFAULT '', source TEXT DEFAULT '', referred_by_id INTEGER REFERENCES clients(id), referral_note TEXT DEFAULT '',
  campaign_id INTEGER REFERENCES campaigns(id), notes TEXT DEFAULT '', tags TEXT DEFAULT '', photo TEXT DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1, activation_code TEXT, activation_expires TEXT,
  created_at TEXT NOT NULL, is_demo INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE users (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, login TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','manager','barber','reception','client')),
  barber_id INTEGER REFERENCES barbers(id), client_id INTEGER UNIQUE REFERENCES clients(id),
  photo TEXT DEFAULT '', active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, is_demo INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL, created_at TEXT NOT NULL
);

CREATE TABLE role_permissions (role TEXT NOT NULL, permission TEXT NOT NULL, PRIMARY KEY (role, permission));

CREATE TABLE access_log (id INTEGER PRIMARY KEY, user_id INTEGER, login TEXT, event TEXT NOT NULL, ip TEXT, at TEXT NOT NULL);

CREATE TABLE hours (
  id INTEGER PRIMARY KEY, barber_id INTEGER REFERENCES barbers(id) ON DELETE CASCADE,
  weekday INTEGER NOT NULL, start_min INTEGER NOT NULL, end_min INTEGER NOT NULL CHECK (end_min > start_min)
);

CREATE TABLE blocks (
  id INTEGER PRIMARY KEY, barber_id INTEGER REFERENCES barbers(id) ON DELETE CASCADE,
  date_start TEXT NOT NULL, date_end TEXT NOT NULL, start_min INTEGER, end_min INTEGER,
  kind TEXT NOT NULL DEFAULT 'bloqueio', reason TEXT DEFAULT '', is_demo INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE services (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, description TEXT DEFAULT '', category TEXT DEFAULT '',
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0), duration_min INTEGER NOT NULL CHECK (duration_min > 0),
  image TEXT DEFAULT '', active INTEGER NOT NULL DEFAULT 1, club_eligible INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0, is_demo INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE products (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, description TEXT DEFAULT '', category TEXT DEFAULT '',
  cost_cents INTEGER NOT NULL DEFAULT 0, price_cents INTEGER NOT NULL DEFAULT 0, qty INTEGER NOT NULL DEFAULT 0,
  min_qty INTEGER, image TEXT DEFAULT '', features TEXT DEFAULT '', active INTEGER NOT NULL DEFAULT 1,
  show_public INTEGER NOT NULL DEFAULT 1, featured INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE appointments (
  id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients(id), barber_id INTEGER NOT NULL REFERENCES barbers(id),
  date TEXT NOT NULL, start_min INTEGER NOT NULL, end_min INTEGER NOT NULL CHECK (end_min > start_min),
  status TEXT NOT NULL CHECK (status IN ('agendado','confirmado','em_andamento','concluido','cancelado','falta')),
  notes TEXT DEFAULT '', origin TEXT NOT NULL DEFAULT 'painel', token TEXT NOT NULL UNIQUE, guest_name TEXT NOT NULL,
  price_cents INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, is_demo INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_appt_day ON appointments(date, barber_id);
CREATE INDEX idx_appt_client ON appointments(client_id);

CREATE TABLE appointment_services (
  appointment_id INTEGER NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  service_id INTEGER NOT NULL REFERENCES services(id), name TEXT NOT NULL,
  price_cents INTEGER NOT NULL, duration_min INTEGER NOT NULL
);

CREATE TABLE payment_methods (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0);

CREATE TABLE attendances (
  id INTEGER PRIMARY KEY, appointment_id INTEGER REFERENCES appointments(id), client_id INTEGER REFERENCES clients(id),
  barber_id INTEGER NOT NULL REFERENCES barbers(id), date TEXT NOT NULL, time_min INTEGER NOT NULL,
  subtotal_cents INTEGER NOT NULL, discount_cents INTEGER NOT NULL DEFAULT 0, total_cents INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'concluido' CHECK (status IN ('concluido','estornado')),
  idempotency_key TEXT NOT NULL UNIQUE, notes TEXT DEFAULT '', user_id INTEGER, created_at TEXT NOT NULL,
  voided_at TEXT, void_reason TEXT, is_demo INTEGER NOT NULL DEFAULT 0
);
-- um agendamento só pode ter um atendimento concluído
CREATE UNIQUE INDEX uq_att_appt ON attendances(appointment_id) WHERE status = 'concluido' AND appointment_id IS NOT NULL;
CREATE INDEX idx_att_date ON attendances(date);
CREATE INDEX idx_att_client ON attendances(client_id);

CREATE TABLE attendance_items (
  id INTEGER PRIMARY KEY, attendance_id INTEGER NOT NULL REFERENCES attendances(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('service','product')), ref_id INTEGER NOT NULL, name TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0), unit_price_cents INTEGER NOT NULL, unit_cost_cents INTEGER NOT NULL DEFAULT 0,
  total_cents INTEGER NOT NULL, net_cents INTEGER NOT NULL
);

CREATE TABLE payments (
  id INTEGER PRIMARY KEY, attendance_id INTEGER NOT NULL REFERENCES attendances(id) ON DELETE CASCADE,
  method_id INTEGER REFERENCES payment_methods(id), method_name TEXT NOT NULL, amount_cents INTEGER NOT NULL
);

CREATE TABLE cash_entries (
  id INTEGER PRIMARY KEY, date TEXT NOT NULL, time_min INTEGER NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('entrada','saida')),
  origin TEXT NOT NULL CHECK (origin IN ('atendimento','manual','estorno')), category TEXT DEFAULT '',
  description TEXT NOT NULL, amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0), method_name TEXT DEFAULT '',
  attendance_id INTEGER REFERENCES attendances(id), user_id INTEGER, created_at TEXT NOT NULL, is_demo INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE stock_movements (
  id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id), delta INTEGER NOT NULL, qty_after INTEGER NOT NULL,
  kind TEXT NOT NULL, note TEXT DEFAULT '', attendance_id INTEGER REFERENCES attendances(id), user_id INTEGER, created_at TEXT NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE club_levels (id INTEGER PRIMARY KEY, name TEXT NOT NULL, min_points INTEGER NOT NULL, benefits TEXT DEFAULT '');
CREATE TABLE club_rewards (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, description TEXT DEFAULT '', cost_points INTEGER NOT NULL CHECK (cost_points > 0),
  min_level_points INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE club_ledger (
  id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients(id), points INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('ganho','resgate','estorno','ajuste')), attendance_id INTEGER REFERENCES attendances(id),
  reward_id INTEGER, description TEXT NOT NULL, user_id INTEGER, created_at TEXT NOT NULL, is_demo INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE message_templates (
  id INTEGER PRIMARY KEY, kind TEXT NOT NULL, name TEXT NOT NULL, body TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1
);

-- registro de aberturas do WhatsApp (o sistema não envia nada sozinho; resposta é marcada pela equipe)
CREATE TABLE contacts (
  id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients(id), kind TEXT NOT NULL, body TEXT NOT NULL,
  user_id INTEGER, created_at TEXT NOT NULL, replied INTEGER NOT NULL DEFAULT 0, is_demo INTEGER NOT NULL DEFAULT 0
);

INSERT INTO payment_methods (name, sort) VALUES ('Dinheiro',1),('PIX',2),('Cartão de Débito',3),('Cartão de Crédito',4),('Outros',5);

INSERT INTO message_templates (kind, name, body) VALUES
('confirmacao','Confirmação','Olá, {nome}!

Seu horário está confirmado para {data} às {horario} ({servico}).

Qualquer imprevisto, é só nos avisar.

Te esperamos! 💈'),
('lembrete','Lembrete','Oi, {nome}!

Passando para lembrar do seu horário {data} às {horario}.

Qualquer alteração, só chamar aqui.

Até logo! 👊'),
('recuperacao','Recuperação','Fala, {nome}! 👊
Já faz um tempo que não te vejo por aqui.
Que tal agendar seu próximo corte?
A cadeira tá sempre à disposição!

— {barbearia}'),
('aniversario','Aniversário','🎉 Parabéns, {nome}!
Hoje é o seu dia e a {barbearia} quer te desejar tudo de melhor!

{beneficio}

Que continue sempre por aqui! 👊

– Equipe {barbearia}'),
('pos','Pós-atendimento','E aí, {nome}!

Valeu pela visita hoje. Curtiu o resultado do {servico}?

Seu retorno ajuda a gente a melhorar. Até a próxima! 👊');

INSERT INTO hours (barber_id, weekday, start_min, end_min) VALUES
(NULL,1,480,720),(NULL,1,810,1200),(NULL,2,480,720),(NULL,2,810,1200),(NULL,3,480,720),(NULL,3,810,1200),
(NULL,4,480,720),(NULL,4,810,1200),(NULL,5,480,720),(NULL,5,810,1260),(NULL,6,480,840);

INSERT INTO club_levels (name, min_points, benefits) VALUES
('Bronze',0,'Desconto de 5%
Mensagem especial
Prioridade na agenda'),
('Prata',6,'Desconto de 10%
1 produto cortesia
Brinde no aniversário
Prioridade na agenda'),
('Ouro',11,'Desconto de 15%
Corte gratuito
Brinde exclusivo
Acesso a promoções
Atendimento VIP');

INSERT INTO club_rewards (name, description, cost_points) VALUES ('Corte gratuito','Um corte por conta da casa',10);
