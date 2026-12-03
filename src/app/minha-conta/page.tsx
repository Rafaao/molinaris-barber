import Link from 'next/link';
import { BarChart3, CalendarPlus, ChevronRight, Clock, Crown as CrownIcon, Gift, Scissors, Trash2 } from 'lucide-react';
import { cancelByToken } from '@/app/actions/public';
import { Form, Submit } from '@/components/client';
import { BottomNav, Phone, ProfileLink, SiteMenu } from '@/components/mobile';
import { Cta } from '@/components/ui';
import { clientUser } from '@/lib/auth';
import { all } from '@/lib/db';
import { firstName, fmtDM, hhmm, MON, MONTHS, nowLocal, today } from '@/lib/format';
import { appointments, clientCan } from '@/lib/services/booking';
import { clientById } from '@/lib/services/clients';
import { clubStatus } from '@/lib/services/sales';
import { getSetting } from '@/lib/settings';

export default async function MinhaConta() {
  const u = await clientUser();
  const c = clientById(u.client_id);
  const now = nowLocal();
  const next = appointments("a.client_id = ? AND (a.date > ? OR (a.date = ? AND a.end_min > ?)) AND a.status IN ('agendado','confirmado','em_andamento')", u.client_id, now.date, now.date, now.min)[0];
  const hist = all(`SELECT a.date, (SELECT group_concat(name, ' + ') FROM attendance_items i WHERE i.attendance_id=a.id AND kind='service') s
    FROM attendances a WHERE client_id = ? AND status='concluido' ORDER BY date DESC, id DESC LIMIT 3`, u.client_id);
  const club = getSetting('club');
  const cs = clubStatus(u.client_id);
  const bday = c.birthday?.slice(5) === today().slice(5);
  const since = (c.first || c.created_at).slice(0, 10);
  return (
    <Phone className="fx-area" left={<SiteMenu logged />} right={<ProfileLink />} nav={<BottomNav active="inicio" />} bg="/img/telas/area-cliente.jpg">
      <div className="hi"><h1>Olá, <b>{firstName(c.name)}</b> 👊</h1><p>Sempre um prazer te ver por aqui.</p></div>
      {bday && <Link href="/minha-conta/presente" className="panel cc cc-svc"><Gift /><span><b>Hoje é teu dia!</b><small>Tem um presente te esperando</small></span><ChevronRight /></Link>}
      <section className="panel cc">
        {next ? (
          <>
            <div className="cc-h"><CalendarPlus /><div><small>Próximo horário</small><strong>{+next.date.slice(8)} {MON[+next.date.slice(5, 7) - 1].toUpperCase()} • <em>{hhmm(next.start_min)}</em></strong></div></div>
            <hr />
            <Link href={`/agendamento/${next.token}`} className="cc-svc"><Scissors /><span><b>{next.services}</b><small>{next.barber_name}</small></span><ChevronRight /></Link>
            <Form action={cancelByToken} quiet>
              <input type="hidden" name="token" value={next.token} />
              <div className="cc-two">
                {clientCan(next, 'reschedule') ? <Link className="cta" href={`/agendamento/${next.token}/remarcar`}><CalendarPlus />Remarcar</Link> : <span />}
                {clientCan(next, 'cancel') ? <Submit className="cta danger" confirm="Cancelar este agendamento?"><Trash2 />Cancelar</Submit> : <span />}
              </div>
            </Form>
          </>
        ) : <div className="cc-h"><CalendarPlus /><div><small>Próximo horário</small><strong style={{ fontSize: 'max(14px, calc(var(--u) * 30))' }}>Nenhum horário marcado</strong></div></div>}
      </section>
      <section className="panel cc">
        <div className="cc-h"><Clock /><span className="cc-t">Meus cortes</span><Link className="cc-more" href="/minha-conta/agendamentos">Ver todos <ChevronRight size={14} /></Link></div>
        <ul className="cc-list">{hist.map((h, i) => <li key={i}><Link href="/minha-conta/agendamentos#historico" style={{ display: 'contents' }}><span>{fmtDM(h.date)}</span><span>{h.s || 'Compra de produtos'}</span><ChevronRight size={15} /></Link></li>)}</ul>
        {!hist.length && <p className="empty">Seu histórico aparece aqui depois da primeira visita.</p>}
      </section>
      <section className="panel cc">
        <div className="cc-h"><BarChart3 /><span className="cc-t">Minha frequência</span><span /></div>
        <div className="visits">
          <i><b>{c.visits}</b><small>VISITAS</small></i>
          <p>{c.visits ? `Você já veio ${c.visits} ${c.visits === 1 ? 'vez' : 'vezes'}.` : 'Ainda sem visitas registradas.'}
            <span>Cliente desde {MONTHS[+since.slice(5, 7) - 1]} de {since.slice(0, 4)}.{c.frequency ? ` Em média a cada ${c.frequency} dias.` : ''}</span></p>
        </div>
      </section>
      <div className="cc-w"><Cta href="/agendar" icon={<CalendarPlus />}>Agendar novo horário</Cta></div>
      {club.enabled && <Link href="/minha-conta/club" className="panel cc cc-svc after-cta"><CrownIcon /><span><b>Molinari's Club</b><small>{cs.balance} {club.unit}{cs.next ? ` • próxima: ${cs.next.name} (${cs.next.cost_points})` : ''}</small></span><ChevronRight /></Link>}
    </Phone>
  );
}
