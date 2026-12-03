// Funções puras: podem ser usadas no servidor e no navegador.
export const TZ = 'America/Sao_Paulo'; // fuso de Ibirubá/RS

export const brl = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/ /g, ' ');

export function parseMoney(v: unknown): number {
  let s = String(v ?? '').replace(/[R$\s]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
  return Math.round(Number(s) * 100);
}
export const moneyInput = (cents: number) => (cents / 100).toFixed(2).replace('.', ',');

export function normalizePhone(v: unknown): string {
  let d = String(v ?? '').replace(/\D/g, '');
  if (d.length >= 12 && d.startsWith('55')) d = d.slice(2);
  return d;
}
export const validPhone = (d: string) => /^[1-9]\d\d{8,9}$/.test(d);
/** O mesmo celular pode ter sido digitado com ou sem o nono dígito. */
export function phoneVariants(d: string): string[] {
  if (/^\d\d9[6-9]\d{7}$/.test(d)) return [d, d.slice(0, 2) + d.slice(3)];
  if (/^\d\d[6-9]\d{7}$/.test(d)) return [d, d.slice(0, 2) + '9' + d.slice(2)];
  return [d];
}
export function fmtPhone(d: string) {
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d[2]} ${d.slice(3, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return d;
}
export const waLink = (phone: string, text = '') =>
  `https://wa.me/${phone ? '55' + normalizePhone(phone) : ''}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

export const firstName = (n: string) => n.trim().split(/\s+/)[0] || '';
export const initials = (n: string) =>
  n.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('');

export const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
export function parseTime(v: unknown): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(v ?? '').trim());
  if (!m || +m[1] > 24 || +m[2] > 59) return NaN;
  return +m[1] * 60 + +m[2];
}

export const isDate = (s: unknown): s is string => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return new Date(s + 'T12:00:00Z').toISOString().startsWith(s);
};
const utc = (s: string) => new Date(s + 'T12:00:00Z');
const iso = (d: Date) => d.toISOString().slice(0, 10);
export function addDays(s: string, n: number) { const d = utc(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); }
export function addMonths(s: string, n: number) {
  const d = utc(s.slice(0, 8) + '01'); d.setUTCMonth(d.getUTCMonth() + n); return iso(d);
}
export const diffDays = (a: string, b: string) => Math.round((utc(a).getTime() - utc(b).getTime()) / 864e5);
export const weekday = (s: string) => utc(s).getUTCDay();
export const monthStart = (s: string) => s.slice(0, 8) + '01';
export const monthEnd = (s: string) => addDays(addMonths(s, 1), -1);
export const weekStart = (s: string) => addDays(s, -((weekday(s) + 6) % 7));

export const WEEKDAYS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
export const WD = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const MON = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const fmtDate = (s?: string | null) => (s ? s.slice(0, 10).split('-').reverse().join('/') : '—');
export const fmtDM = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
export const dayMonth = (s: string) => `${+s.slice(8, 10)} de ${MONTHS[+s.slice(5, 7) - 1]}`;
export const longDate = (s: string) => `${WEEKDAYS[weekday(s)]}, ${dayMonth(s)} de ${s.slice(0, 4)}`;
export const monthLabel = (s: string) => `${cap(MONTHS[+s.slice(5, 7) - 1])} de ${s.slice(0, 4)}`;

export function nowLocal(base?: Date): { date: string; min: number } {
  // relógio fixo SOMENTE no ambiente de comparação visual (pasta data-ref)
  const env = typeof process !== 'undefined' ? process.env : undefined;
  if (!base && env?.DATA_DIR === 'data-ref' && env.DEMO_NOW) return { date: env.DEMO_NOW.slice(0, 10), min: +env.DEMO_NOW.slice(11, 13) * 60 + +env.DEMO_NOW.slice(14, 16) };
  base ??= new Date();
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(base).map((x) => [x.type, x.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute };
}
export const today = () => nowLocal().date;
export const stamp = () => new Date().toISOString();
export function fmtStamp(s: string) {
  const l = nowLocal(new Date(s));
  return `${fmtDate(l.date)} - ${hhmm(l.min)}`;
}

/** Converte data/hora local para o formato UTC usado em calendários (.ics). */
export function toUtcCompact(date: string, min: number) {
  const guess = new Date(`${date}T00:00:00Z`).getTime() + min * 60000;
  const l = nowLocal(new Date(guess));
  const offset = (diffDays(l.date, date) * 1440 + l.min - min) * 60000;
  return new Date(guess - offset).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

export const STATUS: Record<string, string> = {
  agendado: 'Agendado', confirmado: 'Confirmado', em_andamento: 'Em andamento',
  concluido: 'Concluído', cancelado: 'Cancelado', falta: 'Falta',
};
export const SOURCES = ['Instagram', 'Indicação', 'Google', 'Adesivos', 'Passou na frente', 'Outros'];
export const ROLES: Record<string, string> = {
  admin: 'Administrador', manager: 'Gestor', barber: 'Barbeiro', reception: 'Recepção', client: 'Cliente',
};

export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
/** Variação percentual; null quando não há base de comparação. */
export const delta = (cur: number, prev: number) => (prev ? Math.round(((cur - prev) / prev) * 100) : null);
