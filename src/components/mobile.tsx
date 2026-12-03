// Moldura das telas de celular (site e área do cliente).
import Link from 'next/link';
import type { ComponentType, ReactNode } from 'react';
import { ArrowLeft, CalendarPlus, CircleUserRound, Home, Menu as MenuIcon } from 'lucide-react';
import { Bag, BarberScissors, Storefront } from './mobile-icons';
import { Menu } from './client';
import { Crown, Logo } from './ui';
import { currentUser } from '@/lib/auth';
import { getSetting } from '@/lib/settings';

export function SiteMenu({ logged }: { logged: boolean }) {
  return (
    <Menu label="Abrir menu" trigger={<MenuIcon />}>
      <Link href="/">Início</Link><Link href="/agendar">Agendar horário</Link><Link href="/servicos">Serviços</Link>
      <Link href="/produtos">Produtos</Link><Link href="/barbearia">A barbearia</Link>
      {logged ? <><Link href="/minha-conta">Minha conta</Link><Link href="/minha-conta/club">Molinari's Club</Link></> : <><Link href="/agendamentos">Meus agendamentos</Link><Link href="/entrar">Entrar</Link></>}
    </Menu>
  );
}

type NavKey = 'inicio' | 'agendamentos' | 'servicos' | 'produtos' | 'barbearia';
export async function BottomNav({ active, three }: { active?: NavKey; three?: boolean }) {
  const logged = (await currentUser())?.role === 'client';
  const items: readonly (readonly [NavKey, string, ComponentType, string])[] = three
    ? [['servicos', '/servicos', BarberScissors, 'Serviços'], ['produtos', '/produtos', Bag, 'Produtos'], ['barbearia', '/barbearia', Storefront, 'Barbearia']]
    : [['inicio', '/', Home, 'Início'], ['agendamentos', '/agendamentos', CalendarPlus, 'Agendamentos'], ['servicos', '/servicos', BarberScissors, 'Serviços'], ['produtos', '/produtos', Bag, 'Produtos']];
  return (
    <nav className={`mnav ${three ? 'three' : ''}`} aria-label="Navegação">
      {items.map(([k, href, Icon, label]) => <Link key={k} href={k === 'inicio' && logged ? '/minha-conta' : href} className={k === active ? 'on' : ''}><Icon />{label}</Link>)}
    </nav>
  );
}

export function Phone({ children, back, progress, left, right, nav, bg, dim, brandLeft, className = '' }: {
  children: ReactNode; back?: string; progress?: number; left?: ReactNode; right?: ReactNode; nav?: ReactNode; bg?: string; dim?: boolean; brandLeft?: boolean; className?: string;
}) {
  const shop = getSetting('shop');
  const brand = <Link href="/" aria-label={shop.name}>{shop.logo ? <img src={shop.logo} alt={shop.name} style={{ height: 'calc(var(--u) * 80)' }} /> : <Logo name={shop.name} dashes={!brandLeft} />}</Link>;
  return (
    <div className="m">
      <div className={`phone ${className}`}>
        <header className={`mh ${brandLeft ? 'left' : ''}`}>
          {brandLeft ? <>{brand}{right}</> : (
            <>
              <span>{back ? <Link href={back} aria-label="Voltar"><ArrowLeft /></Link> : left}</span>
              {brand}
              <span>{progress ? <span className="prog" aria-label={`Etapa ${progress} de 4`}>{[1, 2, 3, 4].map((i) => <i key={i} className={i <= progress ? 'on' : ''} />)}</span> : right}</span>
            </>
          )}
        </header>
        {bg && <img className={`mbg ${dim ? 'dim' : ''}`} src={bg} alt="" />}
        <main className={`mc ${nav ? 'nav-pad' : ''}`}>{children}</main>
        {nav}
      </div>
    </div>
  );
}

export function Sign({ left = 'Disciplina\ngera\nresultado', bare }: { left?: string; bare?: boolean }) {
  const shop = getSetting('shop');
  return (
    <footer className={`sign ${bare ? 'bare' : ''}`}>
      <p>{left}</p>
      <Logo name={shop.name} dashes />
      <span className="script">Mais que<br />um corte.<Crown size={20} /></span>
    </footer>
  );
}
export const ProfileLink = () => <Link href="/minha-conta/perfil" aria-label="Meu perfil"><CircleUserRound /></Link>;
