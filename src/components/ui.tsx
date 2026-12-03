// Componentes visuais compartilhados (servidor e navegador).
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight, ChevronRight, TrendingDown, TrendingUp } from 'lucide-react';
import { delta, initials, STATUS } from '@/lib/format';
import { Wordmark } from './wordmark';

export function Crown({ size = 40, className = '' }: { size?: number; className?: string }) {
  return (
    <svg className={`crown ${className}`} width={size} height={size * 0.82} viewBox="0 0 50 41" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
      <path d="M8 30 4 10l12 9 9-14 9 14 12-9-4 20z" /><path d="M9 37h32" />
      <circle cx="4" cy="8" r="2" /><circle cx="25" cy="4" r="2" /><circle cx="46" cy="8" r="2" />
    </svg>
  );
}
export function Logo({ name = "Molinari's Barber", crown = false, dashes = false, className = '', src }: { name?: string; crown?: boolean; dashes?: boolean; className?: string; src?: string }) {
  const [a, ...b] = name.split(' ');
  if (src) return <span className={`logo img ${className}`}><img src={src} alt={name} style={{ maxWidth: '100%', maxHeight: 84 }} /></span>;
  return (
    <span className={`logo ${dashes ? 'dashes' : ''} ${className}`}>
      {crown && <Crown size={46} />}
      <strong>{/^molinari['’]s$/i.test(a) ? <Wordmark /> : a}</strong><small>{b.join(' ') || ' '}</small>
    </span>
  );
}

export function Avatar({ src, name, size = 40 }: { src?: string | null; name: string; size?: number }) {
  return src
    ? <img className="avatar" src={src} alt="" width={size} height={size} style={{ width: size, height: size }} />
    : <span className="avatar ini" style={{ width: size, height: size, fontSize: size * 0.36 }} aria-hidden>{initials(name)}</span>;
}

export function Card({ title, icon, sub, action, children, className = '' }: { title?: ReactNode; icon?: ReactNode; sub?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(title || action) && (
        <header className="card-h">
          {icon && <span className="ci">{icon}</span>}
          <div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>
          {action && <div className="card-a">{action}</div>}
        </header>
      )}
      {children}
    </section>
  );
}
export const More = ({ href, children = 'Ver todos' }: { href: string; children?: ReactNode }) => (
  <Link href={href} className="more">{children}<ChevronRight size={16} /></Link>
);

export function Trend({ cur, prev, label }: { cur: number; prev: number; label: string }) {
  const d = delta(cur, prev);
  if (d === null) return <span className="trend none">sem base de comparação</span>;
  const Icon = d < 0 ? TrendingDown : TrendingUp;
  return <span className={`trend ${d < 0 ? 'down' : ''}`}><Icon size={13} /> <b>{d > 0 ? '+' : ''}{d}%</b> <i>{label}</i></span>;
}
export function Kpi({ icon, label, value, foot, tone, href, active, valueFirst = false }: { icon: ReactNode; label: ReactNode; value: ReactNode; foot?: ReactNode; tone?: string; href?: string; active?: boolean; valueFirst?: boolean }) {
  const body = (
    <>
      <span className={`ki ${tone || ''}`}>{icon}</span>
      <span className="kt">
        {valueFirst ? <><strong>{value}</strong><span>{label}</span></> : <><span>{label}</span><strong>{value}</strong></>}
        {foot && <em>{foot}</em>}
      </span>
    </>
  );
  const cls = `card kpi ${active ? 'on' : ''}`;
  return href ? <Link className={cls} href={href}>{body}</Link> : <div className={cls}>{body}</div>;
}

export function Tabs({ items, active, className = '' }: { items: { key: string; label: ReactNode; href: string }[]; active: string; className?: string }) {
  return <nav className={`tabs ${className}`}>{items.map((t) => <Link key={t.key} href={t.href} className={t.key === active ? 'on' : ''} aria-current={t.key === active ? 'page' : undefined}>{t.label}</Link>)}</nav>;
}
export const Badge = ({ tone = '', children }: { tone?: string; children: ReactNode }) => <span className={`badge ${tone}`}>{children}</span>;
export const StatusBadge = ({ status }: { status: string }) => <Badge tone={`st-${status}`}>{STATUS[status] ?? status}</Badge>;
export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>;
export const Cta = ({ href, icon, children, ghost, external, arrow = true }: { href: string; icon?: ReactNode; children: ReactNode; ghost?: boolean; external?: boolean; arrow?: boolean }) => {
  const inner = <>{icon}<span>{children}</span>{!ghost && arrow && <ArrowRight />}</>;
  const cls = `cta ${ghost ? 'ghost' : ''}`;
  return external ? <a className={cls} href={href} target="_blank" rel="noreferrer">{inner}</a> : <Link className={cls} href={href}>{inner}</Link>;
};
export const WhatsIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
    <path d="M3 21l1.6-4.8A9 9 0 1 1 8 19.5z" strokeLinejoin="round" />
    <path d="M9 8.2c-.9.6-.9 2 .3 3.800 1.400 2 3 3.200 4.800 3.700.9.200 1.800-.3 2-1.100l-2-1-.9.900c-1.400-.6-2.400-1.600-3-3l.9-.9-1-2.200z" fill="currentColor" stroke="none" />
  </svg>
);
