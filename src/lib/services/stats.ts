// Todos os indicadores saem dos registros do banco. Atendimentos estornados não contam.
import { all, one } from '../db.ts';
import { addDays, addMonths, diffDays, monthEnd, today } from '../format.ts';

const OK = "a.status = 'concluido' AND a.date BETWEEN ? AND ?";

export function summary(from: string, to: string) {
  const r = one(`SELECT COALESCE(SUM(total_cents),0) revenue, COUNT(*) count, COUNT(DISTINCT client_id) clients, COALESCE(SUM(discount_cents),0) discounts
    FROM attendances a WHERE ${OK}`, from, to)!;
  const k = all(`SELECT i.kind, SUM(i.net_cents) v, SUM(i.qty) q FROM attendance_items i JOIN attendances a ON a.id = i.attendance_id WHERE ${OK} GROUP BY i.kind`, from, to);
  const get = (kind: string) => k.find((x) => x.kind === kind);
  const firsts = one(`SELECT COUNT(*) n FROM (SELECT client_id, MIN(date) f FROM attendances WHERE status='concluido' AND client_id IS NOT NULL GROUP BY client_id) WHERE f BETWEEN ? AND ?`, from, to)!.n as number;
  const manual = one(`SELECT COALESCE(SUM(CASE WHEN kind='entrada' THEN amount_cents END),0) inc, COALESCE(SUM(CASE WHEN kind='saida' THEN amount_cents END),0) out
    FROM cash_entries c WHERE origin='manual' AND date BETWEEN ? AND ? AND NOT EXISTS (SELECT 1 FROM cash_entries r WHERE r.reversal_of = c.id)`, from, to)!;
  return {
    revenue: r.revenue as number, count: r.count as number, clients: r.clients as number, discounts: r.discounts as number,
    ticket: r.count ? Math.round(r.revenue / r.count) : 0,
    services: (get('service')?.v ?? 0) as number, serviceQty: (get('service')?.q ?? 0) as number,
    products: (get('product')?.v ?? 0) as number, productQty: (get('product')?.q ?? 0) as number,
    newClients: firsts, returning: (r.clients as number) - firsts, manualIn: manual.inc as number, manualOut: manual.out as number,
  };
}

/** Intervalo anterior de comparação (mês cheio compara com o mês anterior). */
export function previous(from: string, to: string, now = today()): [string, string] {
  if (to > now && from <= now) to = now; // período em andamento compara com o mesmo trecho anterior
  if (from.endsWith('-01') && to === monthEnd(from)) return [addMonths(from, -1), addDays(from, -1)];
  if (from.endsWith('-01') && from.slice(0, 7) === to.slice(0, 7)) {
    const pf = addMonths(from, -1);
    const pt = addDays(pf, diffDays(to, from));
    return [pf, pt > monthEnd(pf) ? monthEnd(pf) : pt];
  }
  const len = diffDays(to, from) + 1;
  return [addDays(from, -len), addDays(from, -1)];
}

export function daily(from: string, to: string) {
  const m = new Map(all(`SELECT date, SUM(total_cents) v, COUNT(*) n FROM attendances a WHERE ${OK} GROUP BY date`, from, to).map((r) => [r.date, r]));
  const out: { date: string; value: number; count: number }[] = [];
  for (let d = from; d <= to && out.length < 400; d = addDays(d, 1)) out.push({ date: d, value: m.get(d)?.v ?? 0, count: m.get(d)?.n ?? 0 });
  return out;
}
export function monthly(year: number) {
  const m = new Map(all(`SELECT substr(date,6,2) m, SUM(total_cents) v, COUNT(*) n FROM attendances WHERE status='concluido' AND substr(date,1,4)=? GROUP BY 1`, String(year)).map((r) => [+r.m, r]));
  return Array.from({ length: 12 }, (_, i) => ({ month: i, value: (m.get(i + 1)?.v ?? 0) as number, count: (m.get(i + 1)?.n ?? 0) as number }));
}

export function topItems(kind: 'service' | 'product', from: string, to: string) {
  const img = kind === 'service' ? 'services' : 'products';
  return all<{ id: number; name: string; qty: number; value: number; cost: number; image: string }>(
    `SELECT i.ref_id id, i.name, SUM(i.qty) qty, SUM(i.net_cents) value, SUM(i.qty*i.unit_cost_cents) cost, (SELECT image FROM ${img} x WHERE x.id = i.ref_id) image
     FROM attendance_items i JOIN attendances a ON a.id = i.attendance_id WHERE i.kind = ? AND ${OK} GROUP BY i.ref_id ORDER BY qty DESC, value DESC`, kind, from, to);
}
export function byMethod(from: string, to: string) {
  return all<{ name: string; value: number }>(`SELECT p.method_name name, SUM(p.amount_cents) value FROM payments p JOIN attendances a ON a.id = p.attendance_id WHERE ${OK} GROUP BY 1 ORDER BY 2 DESC`, from, to);
}
export function bySource(from: string, to: string) {
  const news = all(`SELECT COALESCE(NULLIF(c.source,''),'Não informado') name, COUNT(*) n FROM clients c WHERE substr(c.created_at,1,10) BETWEEN ? AND ? GROUP BY 1`, from, to);
  const rev = all(`SELECT COALESCE(NULLIF(c.source,''),'Não informado') name, SUM(a.total_cents) v, COUNT(DISTINCT c.id) n FROM attendances a JOIN clients c ON c.id = a.client_id WHERE ${OK} GROUP BY 1`, from, to);
  const names = [...new Set([...news, ...rev].map((x) => x.name as string))];
  return names.map((name) => ({
    name, newClients: (news.find((x) => x.name === name)?.n ?? 0) as number,
    revenue: (rev.find((x) => x.name === name)?.v ?? 0) as number, served: (rev.find((x) => x.name === name)?.n ?? 0) as number,
  })).sort((a, b) => b.revenue - a.revenue || b.newClients - a.newClients);
}

export function ranking(kind: 'freq' | 'spend' | 'referrals' | 'oldest', from: string, to: string, limit = 5) {
  type R = { id: number; name: string; photo: string; value: number; since: string };
  const base = 'c.id, c.name, c.photo, c.created_at since';
  if (kind === 'freq' || kind === 'spend')
    return all<R>(`SELECT ${base}, ${kind === 'freq' ? 'COUNT(*)' : 'SUM(a.total_cents)'} value FROM attendances a JOIN clients c ON c.id=a.client_id
      WHERE ${OK} AND c.active=1 GROUP BY c.id ORDER BY value DESC, c.name LIMIT ?`, from, to, limit);
  if (kind === 'referrals')
    return all<R>(`SELECT ${base}, COUNT(*) value FROM clients r JOIN clients c ON c.id=r.referred_by_id WHERE substr(r.created_at,1,10) BETWEEN ? AND ? AND c.active=1
      GROUP BY c.id ORDER BY value DESC, c.name LIMIT ?`, from, to, limit);
  return all<R>(`SELECT c.id, c.name, c.photo, COALESCE((SELECT MIN(date) FROM attendances a WHERE a.client_id=c.id AND a.status='concluido'), substr(c.created_at,1,10)) since, 0 value
    FROM clients c WHERE c.active=1 ORDER BY since, c.id LIMIT ?`, limit);
}

export function cashDay(date: string) {
  const sum = (where: string, ...p: string[]) => one(`SELECT COALESCE(SUM(CASE WHEN kind='entrada' THEN amount_cents ELSE -amount_cents END),0) v FROM cash_entries WHERE ${where}`, ...p)!.v as number;
  const opening = sum('date < ?', date);
  const inc = one("SELECT COALESCE(SUM(amount_cents),0) v FROM cash_entries WHERE date=? AND kind='entrada'", date)!.v as number;
  const out = one("SELECT COALESCE(SUM(amount_cents),0) v FROM cash_entries WHERE date=? AND kind='saida'", date)!.v as number;
  return { opening, inc, out, balance: opening + inc - out };
}

export type AttFilter = { from?: string; to?: string; term?: string; status?: string; barberId?: number };
/** Histórico de atendimentos com os mesmos filtros na tela e no CSV. */
export function attendanceList(f: AttFilter, limit = 100000, offset = 0) {
  const w: string[] = ['1 = 1'], p: (string | number)[] = [];
  if (f.barberId !== undefined) { w.push('a.barber_id = ?'); p.push(f.barberId); }
  if (f.from) { w.push('a.date >= ?'); p.push(f.from); }
  if (f.to) { w.push('a.date <= ?'); p.push(f.to); }
  if (f.status) { w.push('a.status = ?'); p.push(f.status); }
  if (f.term) {
    w.push('(c.name LIKE ? OR b.name LIKE ? OR EXISTS (SELECT 1 FROM attendance_items i WHERE i.attendance_id = a.id AND i.name LIKE ?))');
    const like = `%${f.term}%`; p.push(like, like, like);
  }
  const from = `FROM attendances a LEFT JOIN clients c ON c.id = a.client_id JOIN barbers b ON b.id = a.barber_id WHERE ${w.join(' AND ')}`;
  const total = one(`SELECT COUNT(*) n ${from}`, ...p)!.n as number;
  const rows = all(`SELECT a.*, c.name client, b.name barber, (SELECT group_concat(name || CASE WHEN qty > 1 THEN ' x' || qty ELSE '' END, ' + ') FROM attendance_items i WHERE i.attendance_id = a.id) items,
    (SELECT group_concat(method_name, ', ') FROM payments x WHERE x.attendance_id = a.id) methods ${from} ORDER BY a.date DESC, a.id DESC LIMIT ? OFFSET ?`, ...p, limit, offset);
  return { total, rows };
}
