import Link from 'next/link';
import { Select } from '@/components/client';
import { CalendarDays, ChevronDown } from '@/components/icons';
import { WhatsIcon } from '@/components/ui';
import { addDays, addMonths, fmtDate, isDate, monthEnd, monthStart, today, weekStart } from '@/lib/format';

export const wa = (clientId: number, kind: string) => `/painel/whatsapp/abrir?c=${clientId}&k=${kind}`;
export const WaButton = ({ id, kind, children, className = 'btn green' }: { id: number; kind: string; children: React.ReactNode; className?: string }) =>
  <a className={className} href={wa(id, kind)} target="_blank" rel="noreferrer"><WhatsIcon size={16} />{children}</a>;

export type Period = { key: string; from: string; to: string; label: string };
export function period(q: { periodo?: string; de?: string; ate?: string }, def = 'mes'): Period {
  const t = today();
  const key = q.periodo || (isDate(q.de) && isDate(q.ate) ? 'custom' : def);
  const map: Record<string, [string, string, string]> = {
    hoje: [t, t, 'Hoje'], semana: [weekStart(t), addDays(weekStart(t), 6), 'Esta semana'], mes: [monthStart(t), monthEnd(t), 'Este mês'],
    anterior: [addMonths(t, -1), addDays(monthStart(t), -1), 'Mês anterior'], '30': [addDays(t, -29), t, 'Últimos 30 dias'], ano: [t.slice(0, 4) + '-01-01', t.slice(0, 4) + '-12-31', 'Este ano'],
  };
  if (key === 'custom' && isDate(q.de) && isDate(q.ate) && q.de <= q.ate) return { key, from: q.de, to: q.ate, label: `${fmtDate(q.de)} - ${fmtDate(q.ate)}` };
  const [from, to, label] = map[key] || map[def];
  return { key: map[key] ? key : def, from, to, label };
}
const OPTS: [string, string][] = [['hoje', 'Hoje'], ['semana', 'Esta semana'], ['mes', 'Este mês'], ['anterior', 'Mês anterior'], ['30', 'Últimos 30 dias'], ['ano', 'Este ano']];

/** Seletor de período com intervalo personalizado. `keep` preserva outros parâmetros (ex.: aba). */
export function PeriodPicker({ p, keep = {} }: { p: Period; keep?: Record<string, string> }) {
  return (
    <details className="menu">
      <summary className="btn period"><CalendarDays size={19} />{fmtDate(p.from)} - {fmtDate(p.to)}<ChevronDown size={17} /></summary>
      <div className="menu-pop" style={{ minWidth: 260, padding: 12, gap: 10 }}>
        {OPTS.map(([k, t]) => <Link key={k} href={`?${new URLSearchParams({ ...keep, periodo: k })}`}>{t}</Link>)}
        <form className="stack" style={{ gap: 8 }}>
          {Object.entries(keep).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <label className="f">De<input type="date" name="de" defaultValue={p.from} required /></label>
          <label className="f">Até<input type="date" name="ate" defaultValue={p.to} required /></label>
          <button className="btn gold" style={{ justifyContent: 'center' }}>Aplicar</button>
        </form>
      </div>
    </details>
  );
}

export function Pager({ page, pages, href, per, perParam, first }: { page: number; pages: number; href: (p: number) => string; per?: number; perParam?: boolean; first?: boolean }) {
  const nums = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  return (
    <nav className="pager" aria-label="Paginação">
      {first && <Link href={href(1)} aria-label="Primeira página">«</Link>}
      {page > 1 ? <Link href={href(page - 1)} aria-label="Anterior">‹</Link> : <span>‹</span>}
      {nums.map((n, i) => <span key={n} style={{ display: 'contents' }}>{i > 0 && n - nums[i - 1] > 1 && <span>…</span>}<Link href={href(n)} className={n === page ? 'on' : ''}>{n}</Link></span>)}
      {page < pages ? <Link href={href(page + 1)} aria-label="Próxima">›</Link> : <span>›</span>}
      {perParam && <span className="pp" style={{ display: 'flex' }}>Itens por página <Select param="por" label="Itens por página" value={String(per)} options={[['10', '10'], ['12', '12'], ['25', '25'], ['50', '50']]} /></span>}
    </nav>
  );
}
export const qs = (base: Record<string, string | undefined>, patch: Record<string, string | number | undefined>) => {
  const o = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...base, ...patch })) if (v !== undefined && v !== '') o.set(k, String(v));
  return `?${o}`;
};
