import { redirect } from 'next/navigation';
import { BottomNav, Phone, Sign } from '@/components/mobile';
import { currentUser } from '@/lib/auth';
import { one } from '@/lib/db';
import { isDate } from '@/lib/format';
import { activeBarbers, activeServices, availability } from '@/lib/services/booking';
import { getSetting } from '@/lib/settings';
import { Flow } from './flow';

export default async function Dados({ searchParams }: { searchParams: Promise<{ s?: string | string[]; d?: string; b?: string; t?: string }> }) {
  const q = await searchParams;
  const services = activeServices().filter((s) => [q.s || []].flat().map(Number).includes(s.id));
  if (!services.length) redirect('/agendar?erro=1');
  const sq = services.map((s) => `s=${s.id}`).join('&');
  const time = Number(q.t);
  const slot = isDate(q.d) && q.t ? availability(q.d, services.map((s) => s.id), Number(q.b) || null).find((x) => x.min === time) : undefined;
  if (!slot) redirect(`/agendar/data?${sq}${q.d ? `&d=${q.d}` : ''}`);
  const barber = activeBarbers().find((b) => b.id === slot.barberId)!;
  const u = await currentUser();
  const logged = u?.role === 'client' && u.client_id ? one('SELECT name, phone, birthday FROM clients WHERE id = ?', u.client_id) as any : null;
  const shop = getSetting('shop');
  return (
    <Phone className="fx-dados-page" back={`/agendar/data?${sq}&d=${q.d}`} progress={3}>
      <Flow logged={logged} nav={<BottomNav active="inicio" />}
        sign={<div style={{ width: 'calc(100% + var(--u) * 114)', marginTop: 'auto', paddingTop: 24, marginBottom: 'calc(var(--u) * -50)' }}><Sign /></div>} shopName={shop.name} shopPhone={shop.phone}
        hidden={[...services.map((s) => ['s', String(s.id)] as [string, string]), ['d', q.d!], ['t', String(time)], ['b', String(barber.id)]]}
        summary={{ services: services.map((s) => s.name).join(' + '), barber: barber.name, date: q.d!, time, price: services.reduce((n, s) => n + s.price_cents, 0) }} />
    </Phone>
  );
}
