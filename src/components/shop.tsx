import Link from 'next/link';
import { MapPin, ShoppingCart } from 'lucide-react';
import { WhatsIcon } from './ui';
import { all } from '@/lib/db';
import { brl, waLink } from '@/lib/format';
import { getSetting } from '@/lib/settings';

export type Product = { id: number; name: string; description: string; category: string; price_cents: number; qty: number; image: string; features: string; featured: number };
export const publicProducts = () => all<Product>('SELECT * FROM products WHERE active = 1 AND show_public = 1 ORDER BY featured DESC, id');

export function ProductGrid({ items }: { items: Product[] }) {
  return (
    <ul className="pgrid">
      {items.map((p) => (
        <li key={p.id} className="pcard">
          <Link href={`/produtos/${p.id}`}>{p.image ? <img src={p.image} alt={p.name} /> : <div className="noimg" />}</Link>
          <div className="b">
            <h3>{p.name}</h3><p>{p.description}</p>
            {p.qty <= 0 && <span className="out-tag">Indisponível no momento</span>}
            <div className="pr"><b>{brl(p.price_cents)}</b><Link href={`/produtos/${p.id}`} aria-label={`Ver ${p.name}`}><ShoppingCart /></Link></div>
          </div>
        </li>
      ))}
    </ul>
  );
}

const Insta = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r=".6" fill="currentColor" /></svg>;
export function Social() {
  const s = getSetting('shop');
  const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([s.name, s.address, s.city].filter(Boolean).join(', '))}`;
  return (
    <div className="social" style={{ width: '100%' }}><div className="trio">
      {s.instagram ? <a href={`https://instagram.com/${s.instagram.replace(/^@/, '')}`} target="_blank" rel="noreferrer"><Insta />Instagram<small>Acompanhe nosso dia a dia</small></a> : <div><Insta />Instagram<small>Em breve</small></div>}
      {s.phone ? <a href={waLink(s.phone, 'Olá! Vim pelo site.')} target="_blank" rel="noreferrer"><WhatsIcon size={30} />WhatsApp<small>Fale com a gente</small></a> : <div><WhatsIcon size={30} />WhatsApp<small>Em breve</small></div>}
      <a href={map} target="_blank" rel="noreferrer"><MapPin />Localização<small>{s.city}</small></a>
    </div></div>
  );
}
