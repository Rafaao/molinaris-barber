import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, CalendarPlus, Check, Clock, MapPin, Pencil, Scissors, UserRound, X } from 'lucide-react';
import { cancelByToken } from '@/app/actions/public';
import { Form, Submit } from '@/components/client';
import { BottomNav, Phone } from '@/components/mobile';
import { Cta, WhatsIcon } from '@/components/ui';
import { dayMonth, firstName, fmtDM, hhmm, STATUS, today, waLink, weekday, WEEKDAYS } from '@/lib/format';
import { appointmentByToken, clientCan } from '@/lib/services/booking';
import { getSetting } from '@/lib/settings';

export default async function Confirmacao({ params }: { params: Promise<{ token: string }> }) {
  const a = appointmentByToken((await params).token);
  if (!a) notFound();
  const shop = getSetting('shop');
  const cancelled = a.status === 'cancelado' || a.status === 'falta';
  const past = a.date < today() || a.status === 'concluido';
  const canCancel = clientCan(a, 'cancel'), canMove = clientCan(a, 'reschedule');
  const name = firstName(a.guest_name);
  const msg = `Olá! Sobre meu agendamento de ${a.services} em ${fmtDM(a.date)} às ${hhmm(a.start_min)}.`;
  const rows = [
    [CalendarPlus, 'Data', `${WEEKDAYS[weekday(a.date)]}, ${dayMonth(a.date)}`], [Clock, 'Horário', hhmm(a.start_min)],
    [Scissors, 'Serviço', a.services], [UserRound, 'Profissional', `com ${a.barber_name}`],
  ] as const;
  return (
    <Phone className="done" back="/" progress={3} nav={<BottomNav active="agendamentos" />} bg="/img/telas/confirmacao.jpg">
      <span className="check">{cancelled ? <X /> : <Check />}</span>
      <h1 className="mt" style={{ fontSize: 'calc(var(--u) * 50)', marginTop: 'calc(var(--u) * 16)' }}>Agendamento<br /><em>{cancelled ? 'cancelado' : past ? STATUS[a.status] : 'concluído!'}</em></h1>
      <p className="ms" style={{ fontSize: 'max(12px, calc(var(--u) * 25))' }}>{cancelled ? <>{name}, este horário foi liberado.</> : past ? <>Obrigado pela confiança, {name}!</> : <>Seu horário está reservado, {name}!<br />Nos vemos em breve.</>}</p>
      <ul className="panel details">
        {rows.map(([Icon, k, v]) => <li key={k}><Icon /><div><small>{k}</small><strong>{v}</strong></div></li>)}
        <li><MapPin /><div><small>Local</small><strong>{shop.name}</strong><span>{[shop.address, shop.city].filter(Boolean).join(' – ')}</span></div></li>
      </ul>
      {!cancelled && !past && (
        <Form action={cancelByToken} className="round3-wrap narrow" quiet>
          <input type="hidden" name="token" value={a.token} />
          <div className="round3">
            <a href={`/api/ics/${a.token}`}><i><CalendarPlus /></i>Adicionar<br />ao calendário</a>
            {canMove ? <Link href={`/agendamento/${a.token}/remarcar`}><i><Pencil /></i>Editar<br />agendamento</Link> : <span />}
            {canCancel ? <Submit className="" confirm="Cancelar este agendamento?"><i><X /></i>Cancelar<br />agendamento</Submit> : <span />}
          </div>
        </Form>
      )}
      {!cancelled && !past && (!canMove || !canCancel) && <p className="muted" style={{ fontSize: 11, textAlign: 'center', marginTop: 8 }}>O prazo para alterar pelo site já passou. Fale conosco pelo WhatsApp.</p>}
      <div className="narrow-b">
        {shop.phone && <Cta external href={waLink(shop.phone, msg)} icon={<WhatsIcon />}>Falar no WhatsApp</Cta>}
        <Cta ghost href="/agendar" icon={<CalendarPlus />}>Novo agendamento</Cta>
      </div>
      <p className="script" style={{ marginTop: 'calc(var(--u) * 34)' }}>Mais que um corte,<br />um estilo de vida.</p>
      <div className="dash-top" style={{ marginTop: 'calc(var(--u) * 20)' }} />
    </Phone>
  );
}
