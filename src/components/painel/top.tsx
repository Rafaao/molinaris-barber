import Link from 'next/link';
import type { ReactNode } from 'react';
import { Bell, CalendarDays, KeyRound, LogOut, Globe, Sparkles } from '@/components/icons';
import { doLogout } from '@/app/actions/auth';
import { Menu } from '@/components/client';
import { Avatar } from '@/components/ui';
import { can, currentUser, type User } from '@/lib/auth';
import { all, one } from '@/lib/db';
import { addDays, longDate, ROLES, today } from '@/lib/format';
import { birthdays, clientStats } from '@/lib/services/clients';
import { stockState } from '@/lib/services/sales';
import { getSetting } from '@/lib/settings';

export function notices(u: User) {
  const n = getSetting('notifications');
  const out: { href: string; text: string }[] = [];
  if (n.stock && can(u, 'products.manage')) {
    const def = getSetting('stock').defaultMin;
    const low = all('SELECT qty, min_qty FROM products WHERE active = 1').filter((p) => stockState(p as any, def) !== 'ok').length;
    if (low) out.push({ href: '/painel/produtos?aba=baixo', text: `${low} produto(s) com estoque baixo ou zerado` });
  }
  if (n.birthdays && can(u, 'recovery.view')) {
    const b = birthdays(today(), today()).length;
    if (b) out.push({ href: '/painel/aniversariantes', text: `${b} aniversariante(s) hoje` });
  }
  if (n.recovery && can(u, 'recovery.view')) {
    const r = clientStats().filter((c) => c.status === 'em_risco').length;
    if (r) out.push({ href: '/painel/recuperacao?aba=passaram', text: `${r} cliente(s) passaram da frequência` });
  }
  const tomorrow = one("SELECT COUNT(*) n FROM appointments WHERE date = ? AND status = 'agendado'", addDays(today(), 1))!.n as number;
  if (tomorrow && can(u, 'agenda.view')) out.push({ href: `/painel/agenda?d=${addDays(today(), 1)}`, text: `${tomorrow} horário(s) de amanhã sem confirmação` });
  return out;
}

export async function UserArea({ full }: { full?: boolean }) {
  const u = (await currentUser())!;
  const list = notices(u);
  return (
    <>
      <Menu label={`Notificações: ${list.length}`} trigger={<span className="bell"><Bell size={26} />{list.length > 0 && <b><span className="sr">{list.length}</span></b>}</span>}>
        {list.length ? list.map((n) => <Link key={n.href} href={n.href}>{n.text}</Link>) : <span className="empty">Nada pendente.</span>}
      </Menu>
      <Menu label="Menu do usuário" className={full ? 'icon-btn' : 'user-dot'} trigger={full ? <span className="who" style={{ display: 'flex', gap: 12, alignItems: 'center', textAlign: 'left', padding: '0 6px' }}><Avatar src={u.photo} name={u.name} size={44} /><span><b style={{ display: 'block', textTransform: 'uppercase' }}>{u.name}</b><small className="muted">{ROLES[u.role]}</small></span> ▾</span> : <span>{u.name.slice(0, 1).toUpperCase()}</span>}>
        <span style={{ padding: '6px 10px' }}><b>{u.name}</b><br /><small className="muted">{ROLES[u.role]}</small></span>
        <Link href="/painel/conta"><KeyRound size={15} />Minha conta e senha</Link>
        {can(u, 'reports.view', 'messages.manage') && <Link href="/painel/ia"><Sparkles size={15} />Assistente IA</Link>}
        <Link href="/" target="_blank"><Globe size={15} />Ver o site</Link>
        <form action={doLogout}><button><LogOut size={15} />Sair</button></form>
      </Menu>
    </>
  );
}

export async function Top({ icon, title, sub, quote, action, date = true, user = true }: { icon: ReactNode; title: string; sub: string; quote?: string; action?: ReactNode; date?: boolean; user?: boolean }) {
  return (
    <header className="top">
      <span className="pi">{icon}</span>
      <div className="t"><h1>{title}</h1><p>{sub}</p></div>
      <p className="quote" aria-hidden>{quote}</p>
      <div className="tr">
        <div className="meta">{date && <span className="d"><CalendarDays size={20} />{longDate(today())}</span>}{user && <UserArea />}</div>
        {action}
      </div>
    </header>
  );
}
