import 'server-only';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { one, run, UserError } from './db.ts';
import { stamp } from './format.ts';
import { clientIp, tooManyFailures } from './services/limits.ts';
import { checkCode } from './totp.ts';
import { newToken, permsFor, sha, verifyPassword, type Permission, type Role } from './security.ts';

const COOKIE = 'rafao_sessao';
export type User = { id: number; name: string; login: string; role: Role; barber_id: number | null; client_id: number | null; photo: string; perms: Set<Permission> };

export const currentUser = cache(async (): Promise<User | null> => {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const u = one(`SELECT u.id, u.name, u.login, u.role, u.barber_id, u.client_id, u.photo FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1`, sha(t), stamp()) as Omit<User, 'perms'> | undefined;
  return u ? { ...u, perms: permsFor(u.role) } : null;
});

export const can = (u: User, ...p: Permission[]) => p.some((x) => u.perms.has(x));

/** Exige usuário da equipe com pelo menos uma das permissões. Chamado em toda página e ação do painel. */
export async function staff(...p: Permission[]): Promise<User> {
  const u = await currentUser();
  if (!u) redirect('/entrar');
  if (u.role === 'client') redirect('/minha-conta');
  if (p.length && !can(u, ...p)) redirect('/painel/sem-acesso');
  return u;
}
export async function clientUser(next = '/minha-conta') {
  const u = await currentUser();
  if (!u) redirect(`/entrar?next=${encodeURIComponent(next)}`);
  if (u.role !== 'client' || !u.client_id) redirect('/painel');
  return u as User & { client_id: number };
}

export async function visitorIp() {
  return clientIp((await headers()).get('x-forwarded-for'));
}
export async function logAccess(event: string, userId: number | null, login: string) {
  run('INSERT INTO access_log (user_id, login, event, ip, at) VALUES (?,?,?,?,?)', userId, login.slice(0, 120), event, await visitorIp(), stamp());
}

export async function startSession(userId: number) {
  const t = newToken(32);
  const expires = new Date(Date.now() + 14 * 864e5);
  run('DELETE FROM sessions WHERE expires_at < ?', stamp());
  run('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?,?,?,?)', sha(t), userId, expires.toISOString(), stamp());
  (await cookies()).set(COOKIE, t, { httpOnly: true, sameSite: 'lax', secure: process.env.COOKIE_SECURE === '1', path: '/', expires });
}
export async function endSession() {
  const c = await cookies();
  const t = c.get(COOKIE)?.value;
  if (t) run('DELETE FROM sessions WHERE token_hash = ?', sha(t));
  c.delete(COOKIE);
}

export async function login(loginRaw: string, password: string, otp = '') {
  let id = loginRaw.trim().toLowerCase();
  if (!id.includes('@')) id = id.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  if (tooManyFailures('falha', id, await visitorIp(), 6)) throw new UserError('Muitas tentativas. Aguarde 15 minutos.');
  const u = one('SELECT * FROM users WHERE login = ? AND active = 1', id);
  if (!u || !verifyPassword(password, u.password_hash)) {
    await logAccess('falha', u?.id ?? null, id);
    throw new UserError('Login ou senha incorretos.');
  }
  if (u.totp_secret) {
    if (!otp.trim()) throw new UserError('Informe o código de 6 dígitos do aplicativo autenticador.');
    const step = checkCode(u.totp_secret, otp, u.totp_last);
    if (step === null) { await logAccess('falha', u.id, id); throw new UserError('Código de verificação inválido ou já usado.'); }
    run('UPDATE users SET totp_last = ? WHERE id = ?', step, u.id);
  }
  await startSession(u.id);
  await logAccess('entrada', u.id, id);
  return u.role as Role;
}
