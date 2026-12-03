import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { CalendarDays } from '@/components/icons';
import { ApptForm } from '@/components/painel/appt-form';
import { WaButton } from '@/components/painel/common';
import { Top } from '@/components/painel/top';
import { StatusBadge } from '@/components/ui';
import { can, staff } from '@/lib/auth';
import { all, one } from '@/lib/db';
import { brl, fmtDate, hhmm } from '@/lib/format';
import { activeBarbers, activeServices, appointmentById, serviceIdsOf } from '@/lib/services/booking';

export default async function Detalhe({ params }: { params: Promise<{ id: string }> }) {
  const u = await staff('agenda.view', 'agenda.own');
  const a = appointmentById(Number((await params).id) || 0);
  if (!a) notFound();
  if (!can(u, 'agenda.view') && a.barber_id !== u.barber_id) redirect('/painel/sem-acesso');
  const editable = a.status !== 'concluido' && (can(u, 'agenda.manage') || (can(u, 'agenda.own') && a.barber_id === u.barber_id));
  const ids = serviceIdsOf(a.id);
  const lines = all('SELECT * FROM appointment_services WHERE appointment_id = ?', a.id);
  const services = [...activeServices().map((s) => { const l = lines.find((x) => x.service_id === s.id); return l ? { ...s, price_cents: l.price_cents, duration_min: l.duration_min } : s; }),
    ...lines.filter((l) => !activeServices().some((s) => s.id === l.service_id)).map((l) => ({ id: l.service_id, name: l.name, price_cents: l.price_cents, duration_min: l.duration_min }))];
  const att = one("SELECT id FROM attendances WHERE appointment_id = ? AND status='concluido'", a.id);
  return (
    <main className="main">
      <Top icon={<CalendarDays />} title={a.client_name} sub={`${fmtDate(a.date)} às ${hhmm(a.start_min)} • ${a.services} • ${a.barber_name}`} />
      <div className="card stack" style={{ maxWidth: 820 }}>
        <div className="row">
          <StatusBadge status={a.status} /><span className="muted">{a.origin === 'publico' ? 'Agendado pelo site' : 'Agendado no painel'} • {brl(a.price_cents)}</span>
          <span className="grow" />
          {can(u, 'clients.view') && <Link className="btn" href={`/painel/clientes/${a.client_id}`}>Ficha do cliente</Link>}
          <WaButton id={a.client_id} kind="confirmacao">Confirmar no WhatsApp</WaButton>
          {att ? <Link className="btn" href={`/painel/atendimentos/${att.id}`}>Ver atendimento</Link>
            : editable && !['cancelado', 'falta'].includes(a.status) && can(u, 'attendance.manage', 'attendance.own') && <Link className="btn gold" href={`/painel/atendimentos/novo?agendamento=${a.id}`}>Concluir e receber</Link>}
        </div>
        {editable ? (
          <ApptForm key={a.id} clients={[{ id: a.client_id, name: a.client_name, phone: a.client_phone }]} services={services} canNew={false}
            barbers={activeBarbers().filter((b) => can(u, 'agenda.manage') || b.id === u.barber_id)}
            init={{ id: a.id, client_id: a.client_id, barber_id: a.barber_id, date: a.date, time: hhmm(a.start_min), status: a.status, notes: a.notes, s: ids }} />
        ) : <p className="quote-box">{a.notes || 'Sem observações.'}</p>}
      </div>
    </main>
  );
}
