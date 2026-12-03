import { redirect } from 'next/navigation';
import { ArrowRight, CalendarPlus } from 'lucide-react';
import { DatePicker, pickerData } from '@/components/datepicker';
import { BottomNav, Phone } from '@/components/mobile';
import { activeServices } from '@/lib/services/booking';

export default async function EscolherData({ searchParams }: { searchParams: Promise<{ s?: string | string[]; d?: string; b?: string }> }) {
  const q = await searchParams;
  const active = new Set(activeServices().map((s) => s.id));
  const ids = [q.s || []].flat().map(Number).filter((n) => active.has(n));
  if (!ids.length) redirect('/agendar?erro=1');
  const sq = ids.map((i) => `s=${i}`).join('&');
  const data = pickerData({ serviceIds: ids, d: q.d, b: q.b, base: '' });
  return (
    <Phone className="fx-data" back={`/agendar?${sq}`} progress={3} nav={<BottomNav active="inicio" />} bg="/img/telas/data.jpg">
      <div className="dash-top" />
      <h1 className="mt" style={{ fontSize: 'calc(var(--u) * 46)' }}>Selecione <em>a data</em></h1>
      <p className="ms caps" style={{ letterSpacing: '.1em' }}>Escolha o dia e o horário do seu atendimento</p>
      <form action="/agendar/dados" style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {ids.map((i) => <input key={i} type="hidden" name="s" value={i} />)}
        <DatePicker data={data} base={`/agendar/data?${sq}`} />
        {data.slots.length > 0 && <button type="submit" className="cta" style={{ width: 'calc(var(--u) * 634)' }}><CalendarPlus /><span>Agendar horário</span><ArrowRight /></button>}
      </form>
    </Phone>
  );
}
