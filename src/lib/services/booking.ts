import { all, one, run, tx, UserError } from '../db.ts';
import { addDays, diffDays, isDate, nowLocal, stamp, weekday } from '../format.ts';
import { getSetting } from '../settings.ts';
import { newToken } from '../security.ts';

export const BUSY = "('agendado','confirmado','em_andamento','concluido')";
type Range = [number, number];

export type Service = { id: number; name: string; description: string; category: string; price_cents: number; duration_min: number; image: string; active: number; club_eligible: number };
export type Barber = { id: number; name: string; phone: string; photo: string; active: number };

export const activeServices = () => all<Service>('SELECT * FROM services WHERE active = 1 ORDER BY sort, id');
export const activeBarbers = () => all<Barber>('SELECT * FROM barbers WHERE active = 1 ORDER BY sort, id');

export function servicesByIds(ids: number[], onlyActive = true): Service[] {
  const uniq = [...new Set(ids)];
  if (!uniq.length) throw new UserError('Selecione pelo menos um serviço.');
  return uniq.map((id) => {
    const s = one<Service>('SELECT * FROM services WHERE id = ?', id);
    if (!s || (onlyActive && !s.active)) throw new UserError('Um dos serviços escolhidos não está mais disponível.');
    return s;
  });
}

/** Horário do profissional: se houver horário próprio ele vale; senão, o da barbearia. */
export function workRanges(barberId: number, date: string): Range[] {
  const own = one('SELECT COUNT(*) n FROM hours WHERE barber_id = ?', barberId)!.n > 0;
  const rows = own
    ? all('SELECT start_min, end_min FROM hours WHERE barber_id = ? AND weekday = ? ORDER BY start_min', barberId, weekday(date))
    : all('SELECT start_min, end_min FROM hours WHERE barber_id IS NULL AND weekday = ? ORDER BY start_min', weekday(date));
  return rows.map((r) => [r.start_min, r.end_min] as Range);
}
export function blockedRanges(barberId: number, date: string): Range[] {
  return all(`SELECT start_min, end_min FROM blocks WHERE (barber_id IS NULL OR barber_id = ?) AND date_start <= ? AND date_end >= ?`, barberId, date, date)
    .map((b) => [b.start_min ?? 0, b.end_min ?? 1440] as Range);
}
export function busyRanges(barberId: number, date: string, ignoreId = 0): Range[] {
  return all(`SELECT start_min, end_min FROM appointments WHERE barber_id = ? AND date = ? AND status IN ${BUSY} AND id <> ?`, barberId, date, ignoreId)
    .map((b) => [b.start_min, b.end_min] as Range);
}
const overlaps = (s: number, e: number, list: Range[]) => list.some(([a, b]) => s < b && e > a);

export function freeSlots(barberId: number, date: string, duration: number, opts: { ignoreId?: number; isPublic?: boolean; now?: { date: string; min: number } } = {}): number[] {
  if (!isDate(date) || duration <= 0) return [];
  const cfg = getSetting('booking');
  const now = opts.now ?? nowLocal();
  let minStart = 0;
  if (opts.isPublic) {
    if (date < now.date || diffDays(date, now.date) > cfg.maxAdvanceDays) return [];
    minStart = diffDays(now.date, date) * 1440 + now.min + cfg.minAdvanceMin;
  }
  const busy = [...busyRanges(barberId, date, opts.ignoreId), ...blockedRanges(barberId, date)];
  const out: number[] = [];
  for (const [a, b] of workRanges(barberId, date))
    for (let s = a; s + duration <= b; s += Math.max(5, cfg.slotStep))
      if (s >= minStart && !overlaps(s, s + duration, busy)) out.push(s);
  return out;
}

/** Horários disponíveis considerando um ou todos os profissionais. */
export function availability(date: string, serviceIds: number[], barberId: number | null, ignoreId = 0): { min: number; barberId: number }[] {
  const duration = servicesByIds(serviceIds).reduce((s, x) => s + x.duration_min, 0);
  const barbers = activeBarbers().filter((b) => !barberId || b.id === barberId);
  const map = new Map<number, number>();
  for (const b of barbers) for (const m of freeSlots(b.id, date, duration, { isPublic: true, ignoreId })) if (!map.has(m)) map.set(m, b.id);
  return [...map].sort((x, y) => x[0] - y[0]).map(([min, id]) => ({ min, barberId: id }));
}

function assertSlot(barberId: number, date: string, start: number, duration: number, opts: { ignoreId?: number; isPublic?: boolean; force?: boolean; now?: { date: string; min: number } }) {
  if (!isDate(date)) throw new UserError('Data inválida.');
  if (!Number.isInteger(start) || start < 0 || start + duration > 1440) throw new UserError('Horário inválido.');
  if (!one('SELECT 1 FROM barbers WHERE id = ? AND active = 1', barberId)) throw new UserError('Profissional indisponível.');
  if (overlaps(start, start + duration, busyRanges(barberId, date, opts.ignoreId)))
    throw new UserError('Esse horário acabou de ser ocupado para este profissional. Escolha outro.');
  if (opts.isPublic) {
    if (!freeSlots(barberId, date, duration, opts).includes(start)) throw new UserError('Esse horário não está mais disponível. Escolha outro.');
  } else if (!opts.force) {
    const inside = workRanges(barberId, date).some(([a, b]) => start >= a && start + duration <= b);
    if (!inside) throw new UserError('Horário fora do expediente. Marque "encaixe" para agendar mesmo assim.');
    if (overlaps(start, start + duration, blockedRanges(barberId, date))) throw new UserError('Há um bloqueio ou folga nesse horário. Marque "encaixe" para agendar mesmo assim.');
  }
}

export type NewAppointment = {
  clientId: number; guestName: string; barberId: number; date: string; start: number; serviceIds: number[];
  status?: string; notes?: string; isPublic?: boolean; force?: boolean; now?: { date: string; min: number };
};
export function createAppointment(a: NewAppointment): { id: number; token: string } {
  return tx(() => {
    const services = servicesByIds(a.serviceIds);
    const duration = services.reduce((s, x) => s + x.duration_min, 0);
    assertSlot(a.barberId, a.date, a.start, duration, a);
    if (a.isPublic) {
      const max = getSetting('booking').maxUpcoming;
      const n = one("SELECT COUNT(*) n FROM appointments WHERE client_id = ? AND date >= ? AND status IN ('agendado','confirmado')", a.clientId, (a.now ?? nowLocal()).date)!.n;
      if (max && n >= max) throw new UserError('Este telefone já atingiu o limite de agendamentos futuros. Fale conosco pelo WhatsApp.');
    }
    const token = newToken(18);
    const price = services.reduce((s, x) => s + x.price_cents, 0);
    const { id } = run(`INSERT INTO appointments (client_id, barber_id, date, start_min, end_min, status, notes, origin, token, guest_name, price_cents, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      a.clientId, a.barberId, a.date, a.start, a.start + duration, a.status || 'agendado', a.notes || '', a.isPublic ? 'publico' : 'painel', token, a.guestName, price, stamp(), stamp());
    for (const s of services) run('INSERT INTO appointment_services VALUES (?,?,?,?,?)', id, s.id, s.name, s.price_cents, s.duration_min);
    return { id, token };
  });
}

export function updateAppointment(id: number, u: { barberId: number; date: string; start: number; serviceIds: number[]; notes: string; status: string; force?: boolean }) {
  tx(() => {
    const cur = one('SELECT * FROM appointments WHERE id = ?', id);
    if (!cur) throw new UserError('Agendamento não encontrado.');
    if (cur.status === 'concluido') throw new UserError('Agendamento concluído não pode ser alterado. Estorne o atendimento primeiro.');
    if (u.status === 'concluido') throw new UserError('Para concluir, registre o atendimento e o pagamento.');
    const old = all('SELECT * FROM appointment_services WHERE appointment_id = ?', id);
    // serviços já presentes mantêm preço e duração combinados
    const lines = [...new Set(u.serviceIds)].map((sid) => {
      const o = old.find((x) => x.service_id === sid);
      if (o) return { id: sid, name: o.name, price_cents: o.price_cents, duration_min: o.duration_min };
      return servicesByIds([sid])[0];
    });
    if (!lines.length) throw new UserError('Selecione pelo menos um serviço.');
    const duration = lines.reduce((s, x) => s + x.duration_min, 0);
    const moved = u.date !== cur.date || u.start !== cur.start_min || u.barberId !== cur.barber_id || u.start + duration !== cur.end_min;
    const reactivated = ['cancelado', 'falta'].includes(cur.status);
    if (!['cancelado', 'falta'].includes(u.status) && (moved || reactivated)) assertSlot(u.barberId, u.date, u.start, duration, { ignoreId: id, force: u.force });
    run('UPDATE appointments SET barber_id=?, date=?, start_min=?, end_min=?, status=?, notes=?, price_cents=?, updated_at=? WHERE id=?',
      u.barberId, u.date, u.start, u.start + duration, u.status, u.notes, lines.reduce((s, x) => s + x.price_cents, 0), stamp(), id);
    run('DELETE FROM appointment_services WHERE appointment_id = ?', id);
    for (const s of lines) run('INSERT INTO appointment_services VALUES (?,?,?,?,?)', id, s.id, s.name, s.price_cents, s.duration_min);
  });
}

export function setStatus(id: number, status: string) {
  tx(() => {
    const a = one('SELECT * FROM appointments WHERE id = ?', id);
    if (!a) throw new UserError('Agendamento não encontrado.');
    if (a.status === 'concluido') throw new UserError('Atendimento já concluído.');
    if (!['agendado', 'confirmado', 'em_andamento', 'cancelado', 'falta'].includes(status)) throw new UserError('Status inválido.');
    if (['cancelado', 'falta'].includes(a.status) && !['cancelado', 'falta'].includes(status))
      assertSlot(a.barber_id, a.date, a.start_min, a.end_min - a.start_min, { ignoreId: id, force: true });
    run('UPDATE appointments SET status = ?, updated_at = ? WHERE id = ?', status, stamp(), id);
  });
}

/** Regras de prazo para o cliente cancelar ou remarcar. */
export function clientCan(a: { date: string; start_min: number; status: string }, action: 'cancel' | 'reschedule', now = nowLocal()) {
  if (!['agendado', 'confirmado'].includes(a.status)) return false;
  const cfg = getSetting('booking');
  const hours = action === 'cancel' ? cfg.cancelLimitHours : cfg.rescheduleLimitHours;
  return diffDays(a.date, now.date) * 1440 + a.start_min - now.min >= hours * 60;
}
export function clientCancel(id: number) {
  tx(() => {
    const a = one('SELECT * FROM appointments WHERE id = ?', id);
    if (!a || !clientCan(a, 'cancel')) throw new UserError('O prazo para cancelar pelo site já passou. Fale conosco pelo WhatsApp.');
    setStatus(id, 'cancelado');
  });
}
export function clientReschedule(id: number, date: string, start: number, barberId: number, now?: { date: string; min: number }) {
  tx(() => {
    const a = one('SELECT * FROM appointments WHERE id = ?', id);
    if (!a || !clientCan(a, 'reschedule', now)) throw new UserError('O prazo para remarcar pelo site já passou. Fale conosco pelo WhatsApp.');
    const duration = a.end_min - a.start_min;
    assertSlot(barberId, date, start, duration, { ignoreId: id, isPublic: true, now });
    run("UPDATE appointments SET barber_id=?, date=?, start_min=?, end_min=?, status='agendado', updated_at=? WHERE id=?", barberId, date, start, start + duration, stamp(), id);
  });
}

export type Appt = {
  id: number; client_id: number; barber_id: number; date: string; start_min: number; end_min: number; status: string; notes: string;
  origin: string; token: string; guest_name: string; price_cents: number; client_name: string; client_phone: string; client_photo: string;
  barber_name: string; services: string;
};
export function appointments(where: string, ...p: (string | number | null)[]): Appt[] {
  return all<Appt>(`SELECT a.*, c.name client_name, c.phone client_phone, c.photo client_photo, b.name barber_name,
    (SELECT group_concat(name, ' + ') FROM appointment_services s WHERE s.appointment_id = a.id) services
    FROM appointments a JOIN clients c ON c.id = a.client_id JOIN barbers b ON b.id = a.barber_id WHERE ${where} ORDER BY a.date, a.start_min`, ...p);
}
export const appointmentById = (id: number) => appointments('a.id = ?', id)[0];
export const appointmentByToken = (t: string) => appointments('a.token = ?', t)[0];
export const serviceIdsOf = (id: number) => all('SELECT service_id FROM appointment_services WHERE appointment_id = ?', id).map((r) => r.service_id as number);
export const nextDays = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));
