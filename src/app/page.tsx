import Link from 'next/link';
import { CalendarDays, ShieldCheck, ShoppingBag, Truck, CreditCard } from 'lucide-react';
import { Bag, BarberScissors, Storefront } from '@/components/mobile-icons';
import { BottomNav, Phone, Sign, SiteMenu } from '@/components/mobile';
import { ProductGrid, publicProducts, Social } from '@/components/shop';
import { Cta, Logo } from '@/components/ui';
import { currentUser } from '@/lib/auth';
import { getSetting } from '@/lib/settings';

export default async function Landing() {
  const u = await currentUser();
  const shop = getSetting('shop');
  const [a, b, c] = getSetting('public').showcase;
  const products = publicProducts().slice(0, 3);
  return (
    <Phone brandLeft right={<SiteMenu logged={u?.role === 'client'} />}>
      <div style={{ width: 'calc(100% + var(--u) * 114)', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <section className="hero">
          <span className="over">Bem-vindo à</span>
          <h1><Logo name={shop.name} /></h1>
          <p className="slog">{shop.slogan}</p>
          <Cta href="/agendar" icon={<CalendarDays />}>Agendar horário</Cta>
        </section>
        <nav className="trio" aria-label="Seções">
          <Link href="/servicos"><BarberScissors />Serviços</Link>
          <Link href="/produtos"><Bag />Produtos</Link>
          <Link href="/barbearia"><Storefront />Barbearia</Link>
        </nav>
        {products.length > 0 && (
          <section className="sec">
            <p className="side-words" aria-hidden>Cuidado<br />Estilo<br />Confiança<br />Sempre</p>
            <div className="dash-top" />
            <h2 className="mt xl">Prod<em>utos</em></h2>
            <p className="ms caps">Qualidade para o seu estilo</p>
            <ProductGrid items={products} />
            <Cta href="/produtos" icon={<ShoppingBag />}>Ver todos os produtos</Cta>
            <div className="trio mini"><div><ShieldCheck /><span>{a}</span></div><div><Truck /><span>{b}</span></div><div><CreditCard /><span>{c}</span></div></div>
          </section>
        )}
        <section className="sec" style={{ paddingBottom: 0 }}><Social /></section>
        <Sign />
      </div>
    </Phone>
  );
}
