import Link from 'next/link';
import { CalendarDays, Clock } from 'lucide-react';
import { BarberScissors, Beard } from '@/components/mobile-icons';
import { BottomNav, Phone, SiteMenu } from '@/components/mobile';
import { Cta, Empty } from '@/components/ui';
import { currentUser } from '@/lib/auth';
import { brl } from '@/lib/format';
import { activeServices } from '@/lib/services/booking';

export default async function Servicos() {
  const u = await currentUser();
  const list = activeServices();
  return (
    <Phone className="fx-serv" brandLeft right={<SiteMenu logged={u?.role === 'client'} />} nav={<BottomNav three active="servicos" />} bg="/img/telas/servicos.jpg">
      <p className="over-t">Serviços</p>
      <h1 className="mt serv-title">Nossos <em>serviços</em></h1>
      <p className="ms">Qualidade, estilo e atendimento como tem que ser.<br />Escolha o seu e agende agora.</p>
      <div className="dash-top" style={{ marginTop: 'calc(var(--u) * 28)', marginBottom: 'calc(var(--u) * 12)' }} />
      {!list.length && <Empty>Nenhum serviço disponível no momento.</Empty>}
      {list.map((s) => (
        <Link key={s.id} href={`/agendar?s=${s.id}`} className="svc-card show">
          <span className="mark">{/barba/i.test(s.name) ? <Beard /> : <BarberScissors />}</span>
          <span className="tx">
            <h3>{s.name}</h3><p>{s.description}</p>
            <span className="info"><span><Clock />{s.duration_min} minutos</span><b>{brl(s.price_cents)}</b></span>
          </span>
          {s.image && <img className="ph" src={s.image} alt="" />}
        </Link>
      ))}
      <div className="services-cta"><Cta href="/agendar" icon={<CalendarDays />}>Agendar horário</Cta></div>
    </Phone>
  );
}
