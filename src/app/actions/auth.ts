'use server';
import { existsSync, readFileSync, unlinkSync } from 'node:fs';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { currentUser, endSession, logAccess, login, staff, startSession, visitorIp } from '@/lib/auth';
import { one, run, UserError } from '@/lib/db';
import { guard, str, type State } from '@/lib/form';
import { normalizePhone, stamp, validPhone } from '@/lib/format';
import { checkNewPassword, hashPassword, verifyPassword } from '@/lib/security';
import { normalizeLogin, redeemCode, staffCode } from '@/lib/services/accounts';
import { hit, tooManyFailures } from '@/lib/services/limits';
import { mailReady, sendMail } from '@/lib/services/mail';
import { setupCodeFile } from '@/lib/setup';
import { checkCode, newSecret } from '@/lib/totp';

const safeNext = (n: string) => (n.startsWith('/') && !n.startsWith('//') && !n.includes('\\') ? n : '');

export async function doLogin(_: State, f: FormData): Promise<State> {
  return guard(async () => {
    const role = await login(str(f, 'login', 120), String(f.get('password') ?? ''), str(f, 'otp', 12));
    redirect(safeNext(str(f, 'next')) || (role === 'client' ? '/minha-conta' : '/painel'));
  });
}
export async function doLogout() {
  const u = await currentUser();
  if (u) await logAccess('saida', u.id, u.login);
  await endSession();
  redirect('/entrar');
}

export async function doSetup(_: State, f: FormData): Promise<State> {
  return guard(async () => {
    if (one("SELECT 1 FROM users WHERE role = 'admin'")) throw new UserError('O sistema já foi configurado.');
    const file = setupCodeFile();
    if (!existsSync(file) || str(f, 'code') !== readFileSync(file, 'utf8').trim()) throw new UserError('Código de instalação incorreto.');
    const name = str(f, 'name', 80), email = str(f, 'login', 120).toLowerCase(), pw = String(f.get('password') ?? '');
    if (name.length < 2) throw new UserError('Informe seu nome.');
    if (!/^[^@\s]+@[^@\s]+$/.test(email)) throw new UserError('Informe um e-mail válido.');
    checkNewPassword(pw);
    const { id } = run("INSERT INTO users (name, login, password_hash, role, created_at) VALUES (?,?,?,'admin',?)", name, email, hashPassword(pw), stamp());
    unlinkSync(file);
    await startSession(id);
    redirect('/painel');
  });
}

/** Limita tentativas de código (5 erros do mesmo endereço no mesmo login a cada 15 minutos). */
async function useCode(loginRaw: string, code: string, pw: string) {
  const login = normalizeLogin(loginRaw);
  if (tooManyFailures('codigo_errado', login, await visitorIp(), 5)) throw new UserError('Muitas tentativas. Aguarde 15 minutos.');
  const id = redeemCode(login, code, pw);
  if (!id) {
    await logAccess('codigo_errado', null, login);
    throw new UserError('Dados ou código inválidos. Confira e, se preciso, peça um código novo.');
  }
  return { id, login };
}

/** Cliente cria a conta com o código enviado pela barbearia ao WhatsApp dele (comprova o telefone). */
export async function doActivate(_: State, f: FormData): Promise<State> {
  return guard(async () => {
    const phone = normalizePhone(str(f, 'phone'));
    const pw = String(f.get('password') ?? '');
    if (!validPhone(phone)) throw new UserError('Telefone inválido.');
    if (pw !== String(f.get('confirm') ?? '')) throw new UserError('A confirmação não confere.');
    const { id } = await useCode(phone, str(f, 'code', 20), pw);
    await startSession(id);
    await logAccess('conta_ativada', id, phone);
    redirect('/minha-conta');
  });
}

/** Redefine a senha de quem esqueceu, com código gerado pela barbearia (ou enviado por e-mail à equipe). */
export async function doReset(_: State, f: FormData): Promise<State> {
  return guard(async () => {
    const raw = str(f, 'login', 120), pw = String(f.get('password') ?? '');
    if (!raw.includes('@') && !validPhone(normalizePhone(raw))) throw new UserError('Informe seu e-mail ou WhatsApp com DDD.');
    if (pw !== String(f.get('confirm') ?? '')) throw new UserError('A confirmação não confere.');
    const { id, login } = await useCode(raw, str(f, 'code', 20), pw);
    await logAccess('senha_redefinida', id, login);
    return { ok: 'Senha redefinida. Agora você já pode entrar.' };
  });
}

/** Envia o código por e-mail à equipe, se o envio estiver configurado. A resposta não revela se o e-mail existe. */
export async function requestResetEmail(_: State, f: FormData): Promise<State> {
  return guard(async () => {
    if (!mailReady()) throw new UserError('O envio por e-mail não está configurado. Peça o código ao administrador.');
    const email = str(f, 'email', 120).toLowerCase();
    if (!/^[^@\s]+@[^@\s]+$/.test(email)) throw new UserError('Informe um e-mail válido.');
    hit('pedido_codigo', await visitorIp(), 10, 3600e3, 'Muitos pedidos. Tente mais tarde.');
    const since = new Date(Date.now() - 3600e3).toISOString();
    const n = one("SELECT COUNT(*) n FROM access_log WHERE login = ? AND event = 'pedido_codigo' AND at > ?", email, since)!.n as number;
    const u = one("SELECT id FROM users WHERE login = ? AND role <> 'client' AND active = 1", email);
    await logAccess('pedido_codigo', u?.id ?? null, email);
    if (u && n < 3) {
      const code = staffCode(u.id);
      await sendMail(email, 'Código para redefinir sua senha', `Seu código é ${code}. Ele vale por 2 horas. Se você não pediu, ignore esta mensagem.`);
    }
    return { ok: 'Se houver um usuário da equipe com este e-mail, o código será enviado. Confira a caixa de entrada.' };
  });
}

export async function changePassword(_: State, f: FormData): Promise<State> {
  return guard(async () => {
    const u = await currentUser();
    if (!u) redirect('/entrar');
    const row = one('SELECT password_hash FROM users WHERE id = ?', u.id)!;
    if (!verifyPassword(String(f.get('current') ?? ''), row.password_hash)) throw new UserError('Senha atual incorreta.');
    const pw = String(f.get('password') ?? '');
    checkNewPassword(pw);
    if (pw !== String(f.get('confirm') ?? '')) throw new UserError('A confirmação não confere.');
    run('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(pw), u.id);
    run('DELETE FROM sessions WHERE user_id = ?', u.id);
    await startSession(u.id);
    await logAccess('senha_alterada', u.id, u.login);
    return { ok: 'Senha alterada. Os outros acessos foram encerrados.' };
  });
}

export async function totpAction(_: State, f: FormData): Promise<State> {
  const u = await staff();
  const result = await guard(async () => {
    const row = one('SELECT password_hash, totp_secret, totp_pending FROM users WHERE id = ?', u.id)!;
    const step = str(f, 'step');
    if (step === 'start') {
      if (row.totp_secret) throw new UserError('A verificação em duas etapas já está ativa.');
      run('UPDATE users SET totp_pending = ? WHERE id = ?', newSecret(), u.id);
      return { ok: 'Chave criada. Cadastre no aplicativo e confirme com o código.' };
    }
    if (step === 'cancel') { run('UPDATE users SET totp_pending = NULL WHERE id = ?', u.id); return { ok: 'Configuração cancelada.' }; }
    if (step === 'confirm') {
      const s = row.totp_pending ? checkCode(row.totp_pending, str(f, 'otp', 12)) : null;
      if (s === null) throw new UserError('Código incorreto. Confira o horário do celular e tente de novo.');
      run('UPDATE users SET totp_secret = totp_pending, totp_pending = NULL, totp_last = ? WHERE id = ?', s, u.id);
      await logAccess('duas_etapas_ativada', u.id, u.login);
      return { ok: 'Verificação em duas etapas ativada.' };
    }
    if (step === 'disable') {
      if (!verifyPassword(String(f.get('current') ?? ''), row.password_hash)) throw new UserError('Senha atual incorreta.');
      run('UPDATE users SET totp_secret = NULL, totp_pending = NULL, totp_last = NULL WHERE id = ?', u.id);
      await logAccess('duas_etapas_desativada', u.id, u.login);
      return { ok: 'Verificação em duas etapas desativada.' };
    }
    throw new UserError('Ação inválida.');
  });
  if (!result.error) revalidatePath('/painel', 'layout');
  return result;
}
