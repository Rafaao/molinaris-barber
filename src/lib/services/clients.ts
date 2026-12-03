import { all, one, run, tx, UserError } from '../db.ts';
import { addDays, diffDays, isDate, normalizePhone, phoneVariants, stamp, today, validPhone } from '../format.ts';
import { getSetting } from '../settings.ts';

export type ClientStatus = 'novo' | 'ativo' | 'proximo' | 'em_risco' | 'inativo' | 'sem_visitas';
export const CLIENT_STATUS: Record<ClientStatus, string> = {
  novo: 'Novo', ativo: 'Ativo', proximo: 'Próximo do retorno', em_risco: 'Em risco', inativo: 'Inativo', sem_visitas: 'Sem visitas',
};

export type ClientRow = {
  id: number; name: string; phone: string; birthday: string | null; instagram: string; city: string; source: string;
  referred_by_id: number | null; referral_note: string; campaign_id: number | null; notes: string; tags: string; photo: string;
  active: number; created_at: string; is_demo: number;
};
export type ClientStats = ClientRow & {
  visits: number; spent: number; ticket: number; maxSpend: number; first: string | null; last: string | null;
  frequency: number | null; nextReturn: string | null; daysSince: number | null; daysLeft: number | null; status: ClientStatus;
};

/**
 * Frequência = média de dias entre visitas distintas. Sem o mínimo de visitas configurado,
 * não há estimativa (frequency = null), e a interface mostra "sem dados".
 */
export function frequencyOf(dates: string[], minVisits: number): number | null {
  const d = [...new Set(dates)].sort();
  if (d.length < Math.max(2, minVisits)) return null;
  return Math.max(1, Math.round(diffDays(d[d.length - 1], d[0]) / (d.length - 1)));
}

export function statusOf(visits: number, daysSince: number | null, frequency: number | null, createdDaysAgo: number,
  cfg = getSetting('recovery')): ClientStatus {
  if (!visits || daysSince === null) return createdDaysAgo <= 30 ? 'novo' : 'sem_visitas';
  if (daysSince > cfg.lostDays) return 'inativo';
  if (frequency === null) return visits === 1 && daysSince <= 30 ? 'novo' : 'ativo';
  const left = frequency - daysSince;
  if (left < -cfg.lateDays) return 'em_risco';
  if (left <= cfg.soonDays) return 'proximo';
  return 'ativo';
}

type P = (string | number | null)[];
export const clientStats = (where = '', ...params: P) => statsOf('c.active = 1', where, params);
export const archivedClients = () => statsOf('c.active = 0', '', []);
/** Clientes que já passaram pela agenda ou pelos atendimentos de um profissional. */
export const OWN_CLIENTS = 'AND c.id IN (SELECT client_id FROM appointments WHERE barber_id = ? UNION SELECT client_id FROM attendances WHERE barber_id = ?)';
export const isOwnClient = (clientId: number, barberId: number) => !!one(`SELECT 1 FROM clients c WHERE c.id = ? ${OWN_CLIENTS}`, clientId, barberId, barberId);

function statsOf(base: string, where: string, params: P): ClientStats[] {
  const cfg = getSetting('recovery');
  const now = today();
  const rows = all<ClientRow>(`SELECT * FROM clients c WHERE ${base} ${where} ORDER BY c.name COLLATE NOCASE`, ...params);
  const byClient = new Map<number, { date: string; total: number }[]>();
  for (const a of all("SELECT client_id, date, total_cents total FROM attendances WHERE status = 'concluido' AND client_id IS NOT NULL ORDER BY date")) {
    if (!byClient.has(a.client_id)) byClient.set(a.client_id, []);
    byClient.get(a.client_id)!.push(a);
  }
  return rows.map((c) => {
    const v = byClient.get(c.id) || [];
    const spent = v.reduce((s, x) => s + x.total, 0);
    const first = v[0]?.date ?? null;
    const last = v.at(-1)?.date ?? null;
    const frequency = frequencyOf(v.map((x) => x.date), cfg.minVisits);
    const daysSince = last ? diffDays(now, last) : null;
    const nextReturn = last && frequency ? addDays(last, frequency) : null;
    return {
      ...c, visits: v.length, spent, ticket: v.length ? Math.round(spent / v.length) : 0,
      maxSpend: v.reduce((m, x) => Math.max(m, x.total), 0), first, last, frequency, nextReturn, daysSince,
      daysLeft: nextReturn ? diffDays(nextReturn, now) : null,
      status: statusOf(v.length, daysSince, frequency, diffDays(now, c.created_at.slice(0, 10)), cfg),
    };
  });
}
/** Inclui arquivados: o histórico e a ficha continuam acessíveis. */
export const clientById = (id: number) => statsOf('1 = 1', 'AND c.id = ?', [id])[0];

/** Procura o cliente pelo telefone, preferindo a grafia exata. */
export function findByPhone(phone: string) {
  const [exact, other = exact] = phoneVariants(normalizePhone(phone));
  return one<ClientRow>('SELECT * FROM clients WHERE phone IN (?, ?) ORDER BY phone = ? DESC LIMIT 1', exact, other, exact);
}

export type ClientInput = {
  name: string; phone: string; birthday?: string | null; instagram?: string; city?: string; source?: string;
  referred_by_id?: number | null; referral_note?: string; campaign_id?: number | null; notes?: string; tags?: string;
};

export function validateClient(i: ClientInput) {
  const name = i.name.trim().replace(/\s+/g, ' ');
  const phone = normalizePhone(i.phone);
  if (name.length < 2 || name.length > 80) throw new UserError('Informe o nome do cliente.');
  if (!validPhone(phone)) throw new UserError('Telefone inválido. Use DDD + número.');
  if (i.birthday && (!isDate(i.birthday) || i.birthday > today() || i.birthday < '1900-01-01')) throw new UserError('Data de nascimento inválida.');
  return { ...i, name, phone };
}

export function saveClient(input: ClientInput, id?: number): number {
  const c = validateClient(input);
  return tx(() => {
    const dup = findByPhone(c.phone);
    if (dup && dup.id !== id) {
      if (!dup.active && !id) run('UPDATE clients SET active = 1 WHERE id = ?', dup.id);
      throw new UserError(`Já existe um cliente com este telefone: ${dup.name}.`);
    }
    if (id && c.referred_by_id === id) throw new UserError('O cliente não pode indicar a si mesmo.');
    const v = [c.name, c.phone, c.birthday || null, (c.instagram || '').replace(/^@/, '').trim(), c.city || '', c.source || '',
      c.referred_by_id || null, c.referral_note || '', c.campaign_id || null, c.notes || '', c.tags || ''];
    if (id) {
      run(`UPDATE clients SET name=?, phone=?, birthday=?, instagram=?, city=?, source=?, referred_by_id=?, referral_note=?, campaign_id=?, notes=?, tags=? WHERE id=?`, ...v, id);
      return id;
    }
    return run(`INSERT INTO clients (name, phone, birthday, instagram, city, source, referred_by_id, referral_note, campaign_id, notes, tags, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, ...v, stamp()).id;
  });
}

/** Usado pelo agendamento público: associa pelo telefone sem sobrescrever dados já cadastrados. */
export function upsertPublicClient(i: ClientInput): number {
  const c = validateClient(i);
  return tx(() => {
    const cur = findByPhone(c.phone);
    if (!cur) return saveClient(c);
    run(`UPDATE clients SET active = 1, birthday = COALESCE(birthday, ?), source = CASE WHEN source = '' THEN ? ELSE source END,
      referral_note = CASE WHEN referral_note = '' THEN ? ELSE referral_note END WHERE id = ?`,
      c.birthday || null, c.source || '', c.referral_note || '', cur.id);
    return cur.id;
  });
}

export function nextBirthday(birthday: string, from = today()) {
  const md = birthday.slice(5);
  const fix = (y: number) => (md === '02-29' && !isDate(`${y}-02-29`) ? `${y}-02-28` : `${y}-${md}`);
  const y = +from.slice(0, 4);
  return fix(y) >= from ? fix(y) : fix(y + 1);
}
export function birthdays(from: string, to: string) {
  return clientStats('AND c.birthday IS NOT NULL')
    .map((c) => { const next = nextBirthday(c.birthday!, from); return { ...c, next, age: +next.slice(0, 4) - +c.birthday!.slice(0, 4) }; })
    .filter((c) => c.next <= to)
    .sort((a, b) => a.next.localeCompare(b.next) || a.name.localeCompare(b.name));
}

/** Clientes que voltaram, no período, depois de terem passado da própria frequência. */
export function recovered(from: string, to: string) {
  const cfg = getSetting('recovery');
  const hist = new Map<number, string[]>();
  for (const a of all("SELECT client_id, date FROM attendances WHERE status='concluido' AND client_id IS NOT NULL ORDER BY date")) {
    if (!hist.has(a.client_id)) hist.set(a.client_id, []);
    const h = hist.get(a.client_id)!;
    if (h.at(-1) !== a.date) h.push(a.date);
  }
  const out: { id: number; date: string; after: number }[] = [];
  for (const [id, d] of hist) {
    for (let i = 1; i < d.length; i++) {
      if (d[i] < from || d[i] > to) continue;
      const freq = frequencyOf(d.slice(0, i), cfg.minVisits);
      const gap = diffDays(d[i], d[i - 1]);
      if (freq !== null && gap > freq + cfg.lateDays) out.push({ id, date: d[i], after: gap });
    }
  }
  const names = new Map(all<ClientRow>('SELECT * FROM clients').map((c) => [c.id, c]));
  return out.map((r) => ({ ...r, client: names.get(r.id)! })).sort((a, b) => b.date.localeCompare(a.date));
}

export type ListQuery = { aba?: string; q?: string; status?: string; origem?: string; freq?: string; tag?: string; ordem?: string };
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const matches = (c: ClientStats, q: string) => {
  const term = fold(q.trim()), digits = q.replace(/\D/g, '');
  return !term || fold(c.name).includes(term) || (digits.length > 2 && c.phone.includes(digits)) || fold(c.instagram || '').includes(term.replace('@', ''));
};
/** Lista de clientes com os filtros e a ordenação da tela (também usada na exportação). */
export function clientList(q: ListQuery, everyone = clientStats()) {
  const aba = q.aba || 'todos';
  const bd = aba === 'aniversariantes' ? new Set(birthdays(today(), addDays(today(), 30)).map((c) => c.id)) : null;
  const list = (aba === 'arquivados' ? archivedClients() : everyone).filter((c) =>
    (aba === 'aniversariantes' ? bd!.has(c.id) : aba === 'recuperar' ? ['proximo', 'em_risco', 'inativo'].includes(c.status) : aba === 'novos' ? c.created_at.slice(0, 10) >= addDays(today(), -30) : true)
    && matches(c, q.q || '') && (!q.status || c.status === q.status) && (!q.origem || c.source === q.origem)
    && (!q.tag || fold(c.tags || '').includes(fold(q.tag)))
    && (!q.freq || (q.freq === 'sem' ? !c.frequency : q.freq === '15' ? !!c.frequency && c.frequency <= 15 : q.freq === '30' ? !!c.frequency && c.frequency > 15 && c.frequency <= 30 : !!c.frequency && c.frequency > 30)));
  const order = q.ordem || 'nome';
  return list.sort((a, b) => order === 'cadastro' ? a.id - b.id : order === 'gasto' ? b.spent - a.spent : order === 'ultimo' ? (b.last || '').localeCompare(a.last || '') : order === 'freq' ? (a.frequency ?? 9999) - (b.frequency ?? 9999) : a.name.localeCompare(b.name, 'pt-BR'));
}
export type RecoveryTab = 'proximos' | 'passaram' | 'd15' | 'd30';
export function recoverySets(everyone = clientStats()): Record<RecoveryTab, ClientStats[]> {
  const cfg = getSetting('recovery');
  const f = everyone.filter((c) => c.frequency !== null);
  const late = (n: number) => f.filter((c) => c.daysLeft! < -n);
  return { proximos: f.filter((c) => c.daysLeft! >= 0 && c.daysLeft! <= cfg.soonDays), passaram: late(0), d15: late(15), d30: late(30) };
}
export const recoveryList = (list: ClientStats[], q = '') => list.filter((c) => matches(c, q)).sort((a, b) => b.visits - a.visits || a.last!.localeCompare(b.last!));
