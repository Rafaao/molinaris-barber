import { CalendarDays } from 'lucide-react';
import { BottomNav, Phone, Sign, SiteMenu } from '@/components/mobile';
import { Social } from '@/components/shop';
import { Avatar, Cta } from '@/components/ui';
import { currentUser } from '@/lib/auth';
import { all } from '@/lib/db';
import { hhmm, WEEKDAYS } from '@/lib/format';
import { activeBarbers } from '@/lib/services/booking';
import { getSetting } from '@/lib/settings';

export default async function Barbearia() {
  const u = await currentUser();
  const s = getSetting('shop');
  const hours = all('SELECT * FROM hours WHERE barber_id IS NULL ORDER BY weekday, start_min');
  return (
    <Phone brandLeft right={<SiteMenu logged={u?.role === 'client'} />} nav={<BottomNav three active="barbearia" />} bg="/img/telas/inicio.jpg" dim>
      <div className="dash-top" />
      <h1 className="mt">A <em>barbearia</em></h1>
      <p className="ms">{s.address ? `${s.address} — ${s.city}` : s.city}</p>
      <div className="panel card-m">
        <h2 style={{ marginBottom: 10 }}>Horários de funcionamento</h2>
        <dl className="dl">{[1, 2, 3, 4, 5, 6, 0].map((d) => (
          <span key={d} style={{ display: 'contents' }}><dt>{WEEKDAYS[d]}</dt><dd>{hours.filter((h) => h.weekday === d).map((h) => `${hhmm(h.start_min)}–${hhmm(h.end_min)}`).join(' · ') || 'Fechado'}</dd></span>
        ))}</dl>
      </div>
      <div className="panel card-m">
        <h2 style={{ marginBottom: 10 }}>Profissionais</h2>
        <ul className="list">{activeBarbers().map((b) => <li key={b.id}><Avatar src={b.photo} name={b.name} />{b.name}</li>)}</ul>
      </div>
      <Cta href="/agendar" icon={<CalendarDays />}>Agendar horário</Cta>
      <Social />
      <div style={{ width: 'calc(100% + var(--u) * 114)' }}><Sign /></div>
    </Phone>
  );
}
