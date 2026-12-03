import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = mkdtempSync(path.join(os.tmpdir(), 'rafao-acesso-'));
process.env.DATA_DIR = tmp;
const { closeDb, one, run } = await import('../src/lib/db.ts');
const clients = await import('../src/lib/services/clients.ts');
const accounts = await import('../src/lib/services/accounts.ts');
const sales = await import('../src/lib/services/sales.ts');
const stats = await import('../src/lib/services/stats.ts');
const totp = await import('../src/lib/totp.ts');
const { today } = await import('../src/lib/format.ts');
after(() => { closeDb(); rmSync(tmp, { recursive: true, force: true }); });

test('código de acesso cria a conta do cliente, vale uma vez e confere o telefone', () => {
  const a = clients.saveClient({ name: 'Ana Acesso', phone: '54999000111' });
  clients.saveClient({ name: 'Bia Outra', phone: '54999000222' });
  const code = accounts.clientCode(a);
  assert.equal(accounts.redeemCode('54999000222', code, 'segredo123'), null); // código de outra pessoa
  const id = accounts.redeemCode('(54) 99900-0111', code.toLowerCase(), 'segredo123');
  assert.ok(id);
  assert.equal(one('SELECT client_id FROM users WHERE id = ?', id)!.client_id, a);
  assert.equal(accounts.redeemCode('54999000111', code, 'segredo456'), null); // já usado
});

test('código da equipe redefine a senha, encerra sessões e expira', () => {
  const id = run("INSERT INTO users (name, login, password_hash, role, created_at) VALUES ('Eq','eq@teste.local','x','reception','x')").id;
  run("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES ('t', ?, '2099', 'x')", id);
  const expired = accounts.staffCode(id, -1);
  assert.equal(accounts.redeemCode('eq@teste.local', expired, 'segredo123'), null);
  const code = accounts.staffCode(id);
  assert.throws(() => accounts.redeemCode('eq@teste.local', code, 'curta'), /senha/i);
  assert.equal(accounts.redeemCode('EQ@teste.local', code, 'segredo123'), id);
  assert.equal(one('SELECT COUNT(*) n FROM sessions WHERE user_id = ?', id)!.n, 0);
});

test('verificação em duas etapas segue a RFC 6238 e não aceita repetir o código', () => {
  const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  assert.equal(totp.codeAt(secret, 1), '287082');
  assert.equal(totp.checkCode(secret, '287082', null, 59000), 1);
  assert.equal(totp.checkCode(secret, '287082', 1, 59000), null);
  assert.equal(totp.checkCode(secret, '000000', null, 59000), null);
});

test('estorno de lançamento manual mantém o histórico e sai dos totais', () => {
  sales.manualCash({ date: today(), kind: 'saida', category: 'Teste', description: 'Aluguel', amount: 5000, method: 'PIX', userId: 1 });
  const id = one("SELECT id FROM cash_entries WHERE description = 'Aluguel'")!.id;
  assert.equal(stats.summary(today(), today()).manualOut, 5000);
  sales.reverseCash(id, 'lançado errado', 1);
  assert.equal(stats.summary(today(), today()).manualOut, 0);
  assert.equal(stats.cashDay(today()).balance, 0);
  assert.equal(one('SELECT COUNT(*) n FROM cash_entries')!.n, 2);
  assert.throws(() => sales.reverseCash(id, 'de novo', 1), /já foi estornado/);
});

test('barbeiro só alcança clientes da própria agenda; arquivado continua com ficha', () => {
  const barber = run("INSERT INTO barbers (name) VALUES ('Um')").id;
  const c = clients.saveClient({ name: 'Carla Arquivo', phone: '54999000333' });
  assert.equal(clients.isOwnClient(c, barber), false);
  run("INSERT INTO appointments (client_id, barber_id, date, start_min, end_min, status, token, guest_name, created_at, updated_at) VALUES (?,?,'2030-01-01',480,510,'agendado','tk','Carla','x','x')", c, barber);
  assert.equal(clients.isOwnClient(c, barber), true);
  run('UPDATE clients SET active = 0 WHERE id = ?', c);
  assert.equal(clients.clientStats().some((x) => x.id === c), false);
  assert.equal(clients.clientById(c).name, 'Carla Arquivo');
  assert.equal(clients.clientList({ aba: 'arquivados' }).length, 1);
});
