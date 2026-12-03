'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BarChart3, CalendarDays, ChartColumnBig, Crown, FileText, Gift, Home, Megaphone, Menu, MessageCircle, RefreshCw, Scissors, Search, Settings, ShoppingBag, Sparkles, Tags, Trophy, Users, X } from '@/components/icons';

const ICONS: Record<string, typeof Home> = {
  home: Home, agenda: CalendarDays, clients: Users, attend: Scissors, services: Tags, products: ShoppingBag, finance: ChartColumnBig,
  recovery: RefreshCw, birthday: Gift, club: Crown, marketing: Megaphone, whatsapp: MessageCircle, reports: FileText, rankings: Trophy, ai: Sparkles, settings: Settings,
};
export type NavItem = { href: string; label: string; icon: string };

export function Sidebar({ items, logo, children }: { items: NavItem[]; logo: ReactNode; children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  return (
    <div className={`shell ${open ? 'nav-open' : ''}`}>
      <button type="button" className="burger" aria-label="Abrir menu" aria-expanded={open} onClick={() => setOpen(true)}><Menu /></button>
      <aside className="side">
        <button type="button" className="side-close icon-btn" aria-label="Fechar menu" onClick={() => setOpen(false)}><X /></button>
        <Link href="/painel">{logo}</Link>
        <nav className="nav" aria-label="Painel">
          {items.map((i) => {
            const Icon = ICONS[i.icon] || BarChart3;
            const on = i.href === '/painel' ? path === '/painel' : path.startsWith(i.href);
            return <Link key={i.href} href={i.href} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}><Icon />{i.label}</Link>;
          })}
        </nav>
        <p className="motto">Mais<br />que um<br />corte.</p>
        <p className="motto-box" aria-hidden><Crown size={30} /><span>Disciplina<br />gera<br />resultado</span></p>
      </aside>
      {children}
    </div>
  );
}

export function SearchBar({ initial = '' }: { initial?: string }) {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ref.current?.focus(); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  return (
    <form className="searchbar" role="search" onSubmit={(e) => { e.preventDefault(); router.push(`/painel/busca?q=${encodeURIComponent(ref.current!.value)}`); }}>
      <Search size={18} /><input ref={ref} defaultValue={initial} placeholder="Buscar cliente, agendamento, produto…" aria-label="Busca geral" /><kbd>Ctrl + K</kbd>
    </form>
  );
}
