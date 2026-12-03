'use server';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { clientUser, currentUser, visitorIp } from '@/lib/auth';
import { one, run, tx, UserError } from '@/lib/db';
import { guard, int, ints, str, type State } from '@/lib/form';
import { isDate, normalizePhone, SOURCES, stamp, validPhone } from '@/lib/format';
import { appointmentByToken, availability, clientCancel, clientReschedule, createAppointment } from '@/lib/services/booking';
import { findByPhone, saveClient, upsertPublicClient, validateClient } from '@/lib/services/clients';
import { hit } from '@/lib/services/limits';

const GUEST = 'rafao_ag';
async function remember(token: string) {
  const c = await cookies();
  const list = [token, ...(c.get(GUEST)?.value.split('.') || []).filter((t) => t !== token)].slice(0, 8);
  c.set(GUEST, list.join('.'), { httpOnly: true, sameSite: 'lax', secure: process.env.COOKIE_SECURE === '1', path: '/', maxAge: 180 * 86400 });
}

async function limit() {
  hit('agendamento', await visitorIp(), 20, 3600e3, 'Muitos agendamentos em pouco tempo. Tente mais tarde ou chame no WhatsApp.');
}

export async function confirmBooking(_: State, f: FormData): Promise<State> {
  return guard(async () => {
    await limit();
    const u = await currentUser();
    const date = str(f, 'd'), start = Number(str(f, 't')), serviceIds = ints(f, 's');
    if (!isDate(date) || !Number.isInteger(start)) throw new UserError('Escolha data e horário novamente.');
    let barberId = int(f, 'b');
    const source = SOURCES.includes(str(f, 'source')) ? str(f, 'source') : '';
    const logged = u?.role === 'client' && u.client_id ? one('SELECT * FROM clients WHERE id = ?', u.client_id)! : null;
    const input = logged
      ? { name: logged.name as string, phone: logged.phone as string, birthday: logged.birthday as string | null }
      : { name: str(f, 'name', 80), phone: str(f, 'phone', 30), birthday: str(f, 'birthday') || null, source, referral_note: str(f, 'referral', 80) };
    if (!logged && !input.birthday) throw new UserError('Informe a data de nascimento.');
    validateClient(input);
    const made = tx(() => {
      if (!barberId) {
        const slot = availability(date, serviceIds, null).find((s) => s.min === start);
        if (!slot) throw new UserError('Esse horário acabou de ser ocupado. Escolha outro.');
        barberId = slot.barberId;
      }
      const clientId = logged ? (logged.id as number) : upsertPublicClient(input);
      return createAppointment({ clientId, guestName: input.name.trim(), barberId, date, start, serviceIds, isPublic: true });
    });
    await remember(made.token);
    redirect(`/agendamento/${made.token}`);
  });
}

export async function cancelByToken(_: State, f: FormData): Promise<State> {
  return guard(() => {
    const a = appointmentByToken(str(f, 'token', 64));
    if (!a) throw new UserError('Agendamento não encontrado.');
    clientCancel(a.id);
    revalidatePath('/', 'layout'); // sem isto a tela continuaria mostrando o horário como ativo
    return { ok: 'Agendamento cancelado.' };
  });
}
export async function rescheduleByToken(_: State, f: FormData): Promise<State> {
  return guard(() => {
    const a = appointmentByToken(str(f, 'token', 64));
    if (!a) throw new UserError('Agendamento não encontrado.');
    const t = str(f, 't');
    if (!t) throw new UserError('Escolha um horário.');
    clientReschedule(a.id, str(f, 'd'), Number(t), int(f, 'b') || a.barber_id);
    redirect(`/agendamento/${a.token}`);
  });
}

export async function saveProfile(_: State, f: FormData): Promise<State> {
  const u = await clientUser();
  return guard(() => {
    // o cliente só altera o próprio cadastro: o id vem da sessão, nunca do formulário
    const cur = one('SELECT * FROM clients WHERE id = ?', u.client_id)!;
    const phone = normalizePhone(str(f, 'phone'));
    if (phone !== cur.phone) {
      if (!validPhone(phone)) throw new UserError('Telefone inválido.');
      if (findByPhone(phone) || one('SELECT 1 FROM users WHERE login = ?', phone)) throw new UserError('Não foi possível usar este telefone. Fale com a barbearia.');
    }
    tx(() => {
      saveClient({ ...(cur as any), name: str(f, 'name', 80), phone, birthday: str(f, 'birthday') || null, instagram: str(f, 'instagram', 60), city: str(f, 'city', 80) }, u.client_id);
      run('UPDATE users SET name = ?, login = ? WHERE id = ?', str(f, 'name', 80), phone, u.id);
    });
    revalidatePath('/', 'layout');
    return { ok: 'Dados atualizados.' };
  });
}
