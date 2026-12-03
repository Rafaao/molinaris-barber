import { redirect } from 'next/navigation';
import { ArrowRight, Gift } from 'lucide-react';
import { Phone } from '@/components/mobile';
import { Crown, WhatsIcon } from '@/components/ui';
import { clientUser } from '@/lib/auth';
import { one } from '@/lib/db';
import { firstName, today, waLink } from '@/lib/format';
import { benefitText } from '@/lib/services/messages';
import { getSetting } from '@/lib/settings';

export default async function Presente({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const u = await clientUser('/minha-conta/presente');
  const c = one('SELECT name, birthday FROM clients WHERE id = ?', u.client_id)!;
  if (c.birthday?.slice(5) !== today().slice(5)) redirect('/minha-conta');
  const { ver } = await searchParams;
  const shop = getSetting('shop');
  const benefit = benefitText();
  return (
    <Phone back="/minha-conta">
      <div style={{ width: 'calc(100% + var(--u) * 114)' }}>
        <div className="gift">
          <Crown />
          <h1>Parabéns,<em>{firstName(c.name)}!</em></h1>
          <h2>Hoje é teu dia.</h2><hr />
          <p>Tem um <b>presente</b> da {shop.name} te esperando 👊</p>
          <span className="grow" />
          {ver ? (
            <div className="panel card-m" style={{ width: 'calc(var(--u) * 798)', marginBottom: 'calc(var(--u) * 80)', textAlign: 'center' }}>
              <p style={{ margin: '0 auto 12px', maxWidth: 'none' }}>{benefit || 'Passe na barbearia para receber seu mimo.'}</p>
              <a className="cta" href={waLink(shop.phone, `Olá! Hoje é meu aniversário e quero aproveitar meu presente. ${c.name}`)} target="_blank" rel="noreferrer"><WhatsIcon /><span>Combinar no WhatsApp</span></a>
            </div>
          ) : <a className="cta" href="/minha-conta/presente?ver=1"><Gift /><span>Ver meu presente</span><ArrowRight /></a>}
        </div>
      </div>
    </Phone>
  );
}
