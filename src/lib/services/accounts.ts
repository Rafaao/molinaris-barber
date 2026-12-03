// Códigos de uso único para criar conta ou redefinir senha (sem dependência do Next, para poder testar).
import { randomInt } from 'node:crypto';
import { one, run, tx, UserError } from '../db.ts';
import { normalizePhone, stamp } from '../format.ts';
import { checkNewPassword, hashPassword, sha } from '../security.ts';

const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem 0/O e 1/I
export const newCode = () => Array.from({ length: 8 }, () => ABC[randomInt(ABC.length)]).join('');
const expires = (hours: number) => new Date(Date.now() + hours * 3600e3).toISOString();

export function clientCode(clientId: number) {
  const c = one('SELECT id, active FROM clients WHERE id = ?', clientId);
  if (!c) throw new UserError('Cliente não encontrado.');
  if (!c.active) throw new UserError('Reative o cliente antes de gerar o acesso.');
  const code = newCode();
  run('UPDATE clients SET activation_code = ?, activation_expires = ? WHERE id = ?', sha(code), expires(48), clientId);
  return code;
}
export function staffCode(userId: number, hours = 2) {
  const u = one("SELECT id, active FROM users WHERE id = ? AND role <> 'client'", userId);
  if (!u) throw new UserError('Usuário não encontrado.');
  if (!u.active) throw new UserError('Reative o usuário antes de gerar o código.');
  const code = newCode();
  run('UPDATE users SET reset_code = ?, reset_expires = ? WHERE id = ?', sha(code), expires(hours), userId);
  return code;
}

export const normalizeLogin = (v: string) => (v.includes('@') ? v.trim().toLowerCase() : normalizePhone(v));

/**
 * Usa o código para definir a senha. Para clientes cria a conta se ainda não existir.
 * Devolve o id do usuário, ou null se o código não confere. Encerra as sessões antigas.
 */
export function redeemCode(loginRaw: string, codeRaw: string, password: string): number | null {
  checkNewPassword(password);
  const login = normalizeLogin(loginRaw);
  const hash = sha(codeRaw.replace(/[\s-]/g, '').toUpperCase());
  return tx(() => {
    if (login.includes('@')) {
      const u = one("SELECT * FROM users WHERE login = ? AND role <> 'client' AND active = 1", login);
      if (!u || u.reset_code !== hash || u.reset_expires < stamp()) return null;
      run('UPDATE users SET password_hash = ?, reset_code = NULL, reset_expires = NULL WHERE id = ?', hashPassword(password), u.id);
      run('DELETE FROM sessions WHERE user_id = ?', u.id);
      return u.id as number;
    }
    const c = one('SELECT * FROM clients WHERE phone = ? AND active = 1', login);
    if (!c || c.activation_code !== hash || c.activation_expires < stamp()) return null;
    run('UPDATE clients SET activation_code = NULL, activation_expires = NULL WHERE id = ?', c.id);
    const u = one('SELECT id FROM users WHERE client_id = ?', c.id);
    if (u) {
      run('UPDATE users SET password_hash = ?, login = ?, active = 1 WHERE id = ?', hashPassword(password), login, u.id);
      run('DELETE FROM sessions WHERE user_id = ?', u.id);
      return u.id as number;
    }
    if (one('SELECT 1 FROM users WHERE login = ?', login)) return null;
    return run("INSERT INTO users (name, login, password_hash, role, client_id, created_at) VALUES (?,?,?,'client',?,?)", c.name, login, hashPassword(password), c.id, stamp()).id;
  });
}
