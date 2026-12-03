import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BicepsFlexed, Droplet, ShoppingBag, ShoppingCart } from 'lucide-react';
import { Phone } from '@/components/mobile';
import { publicProducts, type Product } from '@/components/shop';
import { Cta } from '@/components/ui';
import { one } from '@/lib/db';
import { brl, waLink } from '@/lib/format';
import { getSetting } from '@/lib/settings';

export default async function Produto({ params }: { params: Promise<{ id: string }> }) {
  const p = one<Product>('SELECT * FROM products WHERE id = ? AND active = 1 AND show_public = 1', Number((await params).id) || 0);
  if (!p) notFound();
  const shop = getSetting('shop');
  const cats = [...new Set(publicProducts().map((x) => x.category).filter(Boolean))].slice(0, 4);
  const feats = p.features.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 2);
  const scene = p.image === '/img/prod-pomada.jpg'; // foto de cena original da referência
  const msg = p.qty > 0 ? `Olá! Quero reservar: ${p.name} (${brl(p.price_cents)}).` : `Olá! Quando volta o produto ${p.name}?`;
  const [brandFirst, ...brandRest] = p.name.split(' ');
  return (
    <Phone back="/produtos" bg={scene ? '/img/telas/pomada.jpg' : undefined} right={shop.phone ? <a className="cart" href={waLink(shop.phone, msg)} target="_blank" rel="noreferrer" aria-label="Reservar pelo WhatsApp"><ShoppingCart /></a> : undefined}>
      <div style={{ width: 'calc(100% + var(--u) * 114)' }}>
        <div className={`phero ${scene ? '' : 'generic'}`}>
          <h1 className="mt xl" style={{ fontSize: 'calc(var(--u) * 98)' }}>Produtos</h1>
          <p className="cats" style={{ marginTop: 'calc(var(--u) * 6)' }}>{cats.map((c, i) => <Link key={c} href={`/produtos?cat=${encodeURIComponent(c)}`} className={c === p.category ? 'on' : ''} >{c}</Link>)}</p>
          <div className="dash-top" style={{ marginTop: 'calc(var(--u) * 20)' }} />
          {!scene && p.image && <img src={p.image} alt={p.name} />}
        </div>
      </div>
      <h2 className="mt prod-name">{p.name}</h2>
      <p className="ms caps" style={{ color: 'var(--gold)', marginTop: 4 }}>{shop.name}</p>
      {feats.length > 0 ? (
        <div className="feat">{feats.map((f, i) => <div key={f}><i>{i ? <Droplet /> : <BicepsFlexed />}</i>{f}</div>)}</div>
      ) : <p className="ms">{p.description}</p>}
      <p className="price-xl">R$ <b>{brl(p.price_cents).replace('R$ ', '')}</b></p>
      {p.qty <= 0 && <p className="out-tag">Sem estoque no momento</p>}
      {shop.phone && <div className="buy"><Cta external arrow={false} href={waLink(shop.phone, msg)} icon={<ShoppingBag />}>{p.qty > 0 ? 'Quero reservar' : 'Consultar disponibilidade'}</Cta></div>}
      <p className="lock">{shop.phone ? 'A reserva é combinada pelo WhatsApp. Nenhum pagamento é feito pelo site.' : 'Reserva pelo site indisponível: consulte na barbearia.'}</p>
    </Phone>
  );
}
