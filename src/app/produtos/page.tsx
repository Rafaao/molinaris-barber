import Link from 'next/link';
import { CreditCard, ShieldCheck, Truck } from 'lucide-react';
import { BottomNav, Phone, Sign, SiteMenu } from '@/components/mobile';
import { ProductGrid, publicProducts, Social } from '@/components/shop';
import { Empty } from '@/components/ui';
import { currentUser } from '@/lib/auth';
import { getSetting } from '@/lib/settings';

export default async function Produtos({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const u = await currentUser();
  const { cat = '' } = await searchParams;
  const all = publicProducts();
  const cats = [...new Set(all.map((p) => p.category).filter(Boolean))];
  const list = cat ? all.filter((p) => p.category === cat) : all;
  const [a, b, c] = getSetting('public').showcase;
  return (
    <Phone brandLeft right={<SiteMenu logged={u?.role === 'client'} />} nav={<BottomNav active="produtos" />}>
      <div className="dash-top" />
      <h1 className="mt xl">Prod<em>utos</em></h1>
      <p className="ms caps">Qualidade para o seu estilo</p>
      <nav className="cats" aria-label="Categorias">
        <Link href="/produtos" className={cat ? '' : 'on'}>Todos</Link>
        {cats.map((x) => <Link key={x} href={`/produtos?cat=${encodeURIComponent(x)}`} className={cat === x ? 'on' : ''}>{x}</Link>)}
      </nav>
      {list.length ? <ProductGrid items={list} /> : <Empty>Nenhum produto nesta categoria.</Empty>}
      <div className="trio mini"><div><ShieldCheck /><span>{a}</span></div><div><Truck /><span>{b}</span></div><div><CreditCard /><span>{c}</span></div></div>
      <div style={{ width: 'calc(100% + var(--u) * 114)', marginTop: 'calc(var(--u) * 40)' }}><div className="sec" style={{ paddingBottom: 0 }}><Social /></div><Sign /></div>
    </Phone>
  );
}
