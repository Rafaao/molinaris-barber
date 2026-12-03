import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { CalendarPlus, ChevronRight } from 'lucide-react';
import { BottomNav, Phone, SiteMenu } from '@/components/mobile';
import { Cta, StatusBadge } from '@/components/ui';
import { currentUser } from '@/lib/auth';
import { fmtDate, hhmm } from '@/lib/format';
import { appointmentByToken } from '@/lib/services/booking';

export default async function MeusAgendamentos() {
  const u = await currentUser();
  if (u?.role === 'client') redirect('/minha-conta/agendamentos');
  const list = ((await cookies()).get('rafao_ag')?.value.split('.') || []).map(appointmentByToken).filter(Boolean);
  return (
    <Phone left={<SiteMenu logged={false} />} nav={<BottomNav active="agendamentos" />} bg="/img/telas/inicio.jpg" dim>
      <div className="dash-top" />
      <h1 className="mt">Meus <em>agendamentos</em></h1>
      <p className="ms">Feitos neste aparelho.</p>
      <div className="mlist" style={{ marginTop: 20 }}>
        {list.map((a) => (
          <Link key={a.id} href={`/agendamento/${a.token}`} className="panel card-m row between" style={{ marginTop: 0 }}>
            <span><b>{fmtDate(a.date)} • {hhmm(a.start_min)}</b><br />{a.services} com {a.barber_name}</span>
            <span className="row"><StatusBadge status={a.status} /><ChevronRight size={16} /></span>
          </Link>
        ))}
        {!list.length && <p className="panel card-m">Nenhum agendamento neste aparelho. Se você já é cliente, <Link className="link" href="/entrar">entre na sua conta</Link> ou <Link className="link" href="/ativar">peça seu acesso</Link>.</p>}
      </div>
      <Cta href="/agendar" icon={<CalendarPlus />}>Agendar novo horário</Cta>
    </Phone>
  );
}
