import Link from 'next/link';
import { CalendarPlus, ChevronRight } from 'lucide-react';
import { BottomNav, Phone, ProfileLink } from '@/components/mobile';
import { Cta, StatusBadge } from '@/components/ui';
import { clientUser } from '@/lib/auth';
import { all } from '@/lib/db';
import { brl, fmtDate, hhmm, today } from '@/lib/format';
import { appointments } from '@/lib/services/booking';

export default async function Historico() {
  const u = await clientUser('/minha-conta/agendamentos');
  const next = appointments("a.client_id = ? AND a.date >= ? AND a.status IN ('agendado','confirmado','em_andamento')", u.client_id, today());
  const hist = all(`SELECT a.id, a.date, a.total_cents, b.name barber, (SELECT group_concat(name, ' + ') FROM attendance_items i WHERE i.attendance_id=a.id) items
    FROM attendances a JOIN barbers b ON b.id=a.barber_id WHERE client_id = ? AND status='concluido' ORDER BY date DESC, a.id DESC`, u.client_id);
  return (
    <Phone back="/minha-conta" right={<ProfileLink />} nav={<BottomNav active="agendamentos" />} bg="/img/telas/inicio.jpg" dim>
      <div className="dash-top" />
      <h1 className="mt">Meus <em>horários</em></h1>
      <div className="mlist" style={{ marginTop: 18 }}>
        {next.map((a) => (
          <Link key={a.id} href={`/agendamento/${a.token}`} className="panel card-m row between" style={{ marginTop: 0 }}>
            <span><b>{fmtDate(a.date)} • {hhmm(a.start_min)}</b><br />{a.services} com {a.barber_name}</span><span className="row"><StatusBadge status={a.status} /><ChevronRight size={16} /></span>
          </Link>
        ))}
        {!next.length && <p className="panel card-m" style={{ marginTop: 0 }}>Nenhum horário futuro.</p>}
        <section className="panel card-m" id="historico">
          <h2>Histórico de visitas</h2>
          <ul className="list">{hist.map((h) => <li key={h.id}><span className="grow"><b>{fmtDate(h.date)}</b><small>{h.items} • {h.barber}</small></span><span>{brl(h.total_cents)}</span></li>)}</ul>
          {!hist.length && <p className="empty">Sem visitas registradas.</p>}
        </section>
      </div>
      <Cta href="/agendar" icon={<CalendarPlus />}>Agendar novo horário</Cta>
    </Phone>
  );
}
