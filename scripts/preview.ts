// Ambiente de DEMONSTRAÇÃO isolado (pasta data-demo). Não usa nem altera os dados reais.
import { existsSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
process.env.DATA_DIR = 'data-demo';
const { one, run, closeDb } = await import('../src/lib/db.ts');
const { seedDemo } = await import('../src/lib/services/demo.ts');
const { hashPassword, newToken } = await import('../src/lib/security.ts');
if (!one('SELECT 1 FROM clients LIMIT 1')) seedDemo();
if (!one("SELECT 1 FROM users WHERE role='admin'") || !existsSync('data-demo/acesso-demo.txt')) {
  const pw = newToken(9) + 'a1';
  run("DELETE FROM users WHERE login IN ('admin@demo.test','54999990001')");
  run("INSERT INTO users (name, login, password_hash, role, photo, created_at, is_demo) VALUES ('Rafa Molinari','admin@demo.test',?,'admin','/img/demo/rafa-molinari.jpg',?,1)", hashPassword(pw), new Date().toISOString());
  const c = one("SELECT id, name FROM clients WHERE phone='54999990001'");
  if (c) run("INSERT INTO users (name, login, password_hash, role, client_id, created_at, is_demo) VALUES (?,'54999990001',?,'client',?,?,1)", c.name, hashPassword(pw), c.id, new Date().toISOString());
  writeFileSync('data-demo/acesso-demo.txt', `Acessos SOMENTE do ambiente de demonstração
Administrador: admin@demo.test
Cliente: 54999990001
Senha (ambos): ${pw}
`);
}
closeDb();
spawn(process.execPath, ['node_modules/next/dist/bin/next', process.argv[2] || 'dev', '-p', process.env.PORT || '3123'], { stdio: 'inherit', env: process.env });
