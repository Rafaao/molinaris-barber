import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = mkdtempSync(path.join(os.tmpdir(), 'rafao-test-'));
process.env.DATA_DIR = tmp;
const { closeDb, one, run, all } = await import('../src/lib/db.ts');
const booking = await import('../src/lib/services/booking.ts');
const clients = await import('../src/lib/services/clients.ts');
const sales = await import('../src/lib/services/sales.ts');
const stats = await import('../src/lib/services/stats.ts');
const demo = await import('../src/lib/services/demo.ts');
const sec = await import('../src/lib/security.ts');

const now = { date: '2030-03-04', min: 0 }; // segunda-feira
let barber: number, corte: number, pomada: number, cli: number;
before(() => {
  barber = run("INSERT INTO barbers (name) VALUES ('Teste')").id;
  corte = run("INSERT INTO services (name, price_cents, duration_min) VALUES ('Corte', 4500, 45)").id;
  pomada = run("INSERT INTO products (name, price_cents, cost_cents, qty, created_at) VALUES ('Pomada', 4000, 1000, 2, 'x')").id;
  cli = clients.saveClient({ name: 'Maria Teste', phone: '(54) 99911-2233' });
});
after(() => { closeDb(); rmSync(tmp, { recursive: true, force: true }); });

test('não permite cliente duplicado pelo mesmo telefone', () => {
  assert.throws(() => clients.saveClient({ name: 'Outra', phone: '+55 54 99911-2233' }), /Já existe/);
  assert.equal(clients.upsertPublicClient({ name: 'Nome Diferente', phone: '54999112233' }), cli);
  assert.equal(clients.findByPhone('54999112233')!.name, 'Maria Teste');
});

test('não sobrepõe agendamentos do mesmo profissional', () => {
  const base = { clientId: cli, guestName: 'Maria', barberId: barber, date: now.date, serviceIds: [corte], isPublic: true, now };
  booking.createAppointment({ ...base, start: 480 });
  assert.throws(() => booking.createAppointment({ ...base, start: 510 }), /ocupado/);
  assert.throws(() => booking.createAppointment({ ...base, start: 510, isPublic: false, force: true }), /ocupado/);
  assert.throws(() => booking.createAppointment({ ...base, start: 700 }), /não está mais disponível/); // invade o intervalo
  const free = booking.freeSlots(barber, now.date, 45, { isPublic: true, now });
  assert.ok(!free.includes(480) && !free.includes(510) && free.includes(525));
});

test('bloqueio tira o horário da agenda pública', () => {
  run("INSERT INTO blocks (date_start, date_end, kind) VALUES ('2030-03-05','2030-03-05','feriado')");
  assert.deepEqual(booking.freeSlots(barber, '2030-03-05', 45, { isPublic: true, now }), []);
});

test('frequência só é estimada com histórico suficiente', () => {
  assert.equal(clients.frequencyOf(['2030-01-01'], 2), null);
  assert.equal(clients.frequencyOf(['2030-01-01', '2030-01-01'], 2), null);
  assert.equal(clients.frequencyOf(['2030-01-01', '2030-01-22', '2030-02-12'], 2), 21);
});

test('atendimento: total, estoque, caixa, pontos, duplicidade e estorno', () => {
  const input = { key: 'k1', clientId: cli, barberId: barber, services: [{ id: corte, qty: 1 }], products: [{ id: pomada, qty: 2 }],
    discount: { type: 'percent' as const, amount: 10 }, payments: [{ methodId: 2, amount: 11250 }] };
  const a = sales.checkout(input);
  assert.equal(sales.checkout(input).duplicate, true);
  assert.equal(one('SELECT COUNT(*) n FROM attendances')!.n, 1);
  assert.equal(one('SELECT total_cents t FROM attendances')!.t, 11250);
  assert.equal(one('SELECT SUM(net_cents) t FROM attendance_items')!.t, 11250);
  assert.equal(one('SELECT qty FROM products WHERE id=?', pomada)!.qty, 0);
  assert.equal(sales.clubStatus(cli).balance, 1);
  assert.throws(() => sales.checkout({ ...input, key: 'k2' }), /Estoque insuficiente/);
  assert.equal(one('SELECT COUNT(*) n FROM attendances')!.n, 1);
  const day = one('SELECT date FROM attendances')!.date as string;
  const s = stats.summary(day, day);
  assert.equal(s.revenue, 11250);
  assert.equal(s.manualIn, 0); // venda não conta como lançamento manual
  assert.equal(stats.cashDay(day).balance, 11250);
  run('UPDATE services SET price_cents = 9999 WHERE id=?', corte); // não altera o histórico
  assert.equal(stats.summary(day, day).revenue, 11250);
  sales.voidAttendance(a.id, 'teste', 1);
  assert.equal(stats.summary(day, day).revenue, 0);
  assert.equal(stats.cashDay(day).balance, 0);
  assert.equal(one('SELECT qty FROM products WHERE id=?', pomada)!.qty, 2);
  assert.equal(sales.clubStatus(cli).balance, 0);
});

test('pagamento precisa fechar com o total e resgate exige saldo', () => {
  assert.throws(() => sales.checkout({ key: 'k3', barberId: barber, services: [{ id: corte, qty: 1 }], products: [], discount: { type: 'value', amount: 0 }, payments: [{ methodId: 1, amount: 100 }] }), /soma/);
  assert.throws(() => sales.redeem(cli, all('SELECT id FROM club_rewards')[0].id, 1), /Saldo insuficiente/);
});

test('senhas e permissões', () => {
  const h = sec.hashPassword('abc12345');
  assert.ok(sec.verifyPassword('abc12345', h) && !sec.verifyPassword('abc12346', h));
  assert.ok(!sec.permsFor('barber').has('finance.view'));
  assert.equal(sec.permsFor('client').size, 0);
  assert.ok(sec.permsFor('admin').has('users.manage') && !sec.permsFor('manager').has('users.manage'));
});

test('dados de demonstração carregam e podem ser removidos', () => {
  for (const t of ['club_ledger', 'cash_entries', 'stock_movements', 'attendances', 'appointments', 'clients', 'products', 'services', 'barbers', 'blocks']) run(`DELETE FROM ${t}`);
  demo.seedDemo();
  assert.ok((one('SELECT COUNT(*) n FROM attendances')!.n as number) > 50);
  demo.clearDemo();
  assert.equal(one('SELECT COUNT(*) n FROM clients')!.n, 0);
  assert.equal(one('SELECT COUNT(*) n FROM attendances')!.n, 0);
});
