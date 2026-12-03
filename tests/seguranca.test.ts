import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = mkdtempSync(path.join(os.tmpdir(), 'rafao-seg-'));
process.env.DATA_DIR = tmp;
const { closeDb, one, run } = await import('../src/lib/db.ts');
const limits = await import('../src/lib/services/limits.ts');
const backup = await import('../src/lib/services/backup.ts');
after(() => { closeDb(); rmSync(tmp, { recursive: true, force: true }); });

test('endereço do visitante ignora o que ele mesmo escreveu no cabeçalho', () => {
  assert.equal(limits.clientIp('1.1.1.1, 200.0.0.9', 1), '200.0.0.9');
  assert.equal(limits.clientIp('1.1.1.1, 200.0.0.9, 10.0.0.1', 2), '200.0.0.9');
  assert.equal(limits.clientIp('200.0.0.9', 3), '200.0.0.9');
  assert.equal(limits.clientIp(null, 1), 'local');
});

test('limite de uso fica no banco, vale por endereço e vence com o tempo', () => {
  const go = (key: string, now: number) => limits.hit('teste', key, 2, 3600e3, 'limite', now);
  const t = Date.now();
  go('a', t); go('a', t + 1);
  assert.throws(() => go('a', t + 2), /limite/);
  closeDb(); // como um reinício
  assert.throws(() => go('a', t + 3), /limite/);
  go('b', t + 4);
  go('a', t + 3600e3 + 10);
});

test('erros de senha travam o par login e endereço sem travar facilmente o dono da conta', () => {
  const fail = (login: string, ip: string) => run("INSERT INTO access_log (login, event, ip, at) VALUES (?, 'falha', ?, ?)", login, ip, new Date().toISOString());
  for (let i = 0; i < 6; i++) fail('dono@x', 'estranho');
  assert.equal(limits.tooManyFailures('falha', 'dono@x', 'estranho', 6), true);
  assert.equal(limits.tooManyFailures('falha', 'dono@x', 'casa', 6), false);
  for (let i = 0; i < 30; i++) fail(`outro${i}@x`, 'robo');
  assert.equal(limits.tooManyFailures('falha', 'novo@x', 'robo', 6), true);
  for (let i = 0; i < 42; i++) fail('dono@x', `ip${i}`);
  assert.equal(limits.tooManyFailures('falha', 'dono@x', 'casa', 6), true);
});

test('cópia leva banco e imagens, e a restauração devolve os dois guardando o estado anterior', () => {
  run("INSERT INTO barbers (name) VALUES ('Antes')");
  mkdirSync(path.join(tmp, 'uploads'), { recursive: true });
  writeFileSync(path.join(tmp, 'uploads', 'foto.png'), 'x');
  const file = backup.makeBackup();
  run("UPDATE barbers SET name = 'Depois'");
  rmSync(path.join(tmp, 'uploads'), { recursive: true });
  const r = backup.restoreBackup(file);
  assert.equal(one('SELECT name FROM barbers')!.name, 'Antes');
  assert.ok(existsSync(path.join(tmp, 'uploads', 'foto.png')));
  assert.ok(existsSync(r.safety));
  const bad = path.join(tmp, 'ruim.db');
  writeFileSync(bad, 'isto não é um banco');
  assert.throws(() => backup.restoreBackup(bad), /Nada foi alterado/);
  assert.equal(one('SELECT name FROM barbers')!.name, 'Antes');
});

test('backup automático respeita o intervalo e mantém só as cópias mais novas', () => {
  const day = 864e5, start = Date.now() + 2 * day;
  assert.ok(backup.autoBackup(24, 2, start));
  assert.equal(backup.autoBackup(24 * 365, 2), null);
  for (const i of [1, 2, 3]) assert.ok(backup.autoBackup(24, 2, start + i * 2 * day));
  assert.equal(backup.listBackups().length, 2);
});
