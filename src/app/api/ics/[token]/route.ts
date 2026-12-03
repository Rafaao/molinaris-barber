import { toUtcCompact } from '@/lib/format';
import { appointmentByToken } from '@/lib/services/booking';
import { getSetting } from '@/lib/settings';

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const a = appointmentByToken((await params).token);
  if (!a || a.status === 'cancelado') return new Response('Não encontrado', { status: 404 });
  const shop = getSetting('shop');
  const esc = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Molinaris Barber//Agenda//PT-BR', 'BEGIN:VEVENT',
    `UID:agendamento-${a.id}@molinarisbarber`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`,
    `DTSTART:${toUtcCompact(a.date, a.start_min)}`, `DTEND:${toUtcCompact(a.date, a.end_min)}`,
    `SUMMARY:${esc(`${a.services} - ${shop.name}`)}`, `DESCRIPTION:${esc(`Com ${a.barber_name}`)}`,
    `LOCATION:${esc([shop.address, shop.city].filter(Boolean).join(' - '))}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  return new Response(ics, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="agendamento.ics"' } });
}
