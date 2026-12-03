// Cria um administrador (ou redefine a senha) pelo terminal. A senha não fica no código.
import './env.ts';
import { createInterface } from 'node:readline/promises';
import { one, run } from '../src/lib/db.ts';
import { checkNewPassword, hashPassword } from '../src/lib/security.ts';
import { stamp } from '../src/lib/format.ts';

const rl = createInterface({ input: process.stdin, output: process.stdout });
const name = (await rl.question('Nome: ')).trim();
const login = (await rl.question('E-mail de acesso: ')).trim().toLowerCase();
const pw = await rl.question('Senha (mín. 8, letras e números): ');
rl.close();
checkNewPassword(pw);
const u = one('SELECT id FROM users WHERE login = ?', login);
if (u) run("UPDATE users SET password_hash=?, role='admin', active=1, client_id=NULL, totp_secret=NULL, totp_pending=NULL WHERE id=?", hashPassword(pw), u.id);
else run("INSERT INTO users (name, login, password_hash, role, created_at) VALUES (?,?,?,'admin',?)", name || login, login, hashPassword(pw), stamp());
console.log(u ? 'Senha redefinida.' : 'Administrador criado.');
