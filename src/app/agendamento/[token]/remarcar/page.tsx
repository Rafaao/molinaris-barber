import { notFound, redirect } from 'next/navigation';
import { CalendarPlus } from 'lucide-react';
import { rescheduleByToken } from '@/app/actions/public';
import { Form, Submit } from '@/components/client';
import { DatePicker, pickerData } from '@/components/datepicker';
import { BottomNav, Phone } from '@/components/mobile';
import { fmtDate, hhmm } from '@/lib/format';
import { appointmentByToken, clientCan, serviceIdsOf, servicesByIds } from '@/lib/services/booking';

export default async function Remarcar({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ d?: string; b?: string }> }) {
  const a = appointmentByToken((await params).token);
  if (!a) notFound();
  if (!clientCan(a, 'reschedule')) redirect(`/agendamento/${a.token}`);
  const q = await searchParams;
  const ids = serviceIdsOf(a.id).filter((i) => { try { servicesByIds([i]); return true; } catch { return false; } });
  if (!ids.length) redirect(`/agendamento/${a.token}`);
  const data = pickerData({ serviceIds: ids, d: q.d, b: q.b ?? String(a.barber_id), base: '', ignoreId: a.id });
  return (
    <Phone back={`/agendamento/${a.token}`} nav={<BottomNav active="agendamentos" />} bg="/img/telas/data.jpg">
      <div className="dash-top" />
      <h1 className="mt" style={{ fontSize: 'calc(var(--u) * 46)' }}>Remarcar <em>horário</em></h1>
      <p className="ms">Atual: {fmtDate(a.date)} às {hhmm(a.start_min)}</p>
      <Form action={rescheduleByToken} className="cc-w" quiet>
        <input type="hidden" name="token" value={a.token} />
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <DatePicker data={data} base={`/agendamento/${a.token}/remarcar?x=1`} />
          {data.slots.length > 0 && <Submit className="cta"><CalendarPlus /><span>Confirmar novo horário</span></Submit>}
        </div>
      </Form>
    </Phone>
  );
}
