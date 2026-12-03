import Link from 'next/link';
import { CalendarPlus, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { addDays, cap, dayMonth, diffDays, hhmm, isDate, MONTHS, today, WD, weekday, weekStart, WEEKDAYS } from '@/lib/format';
import { activeBarbers, availability } from '@/lib/services/booking';
import { getSetting } from '@/lib/settings';

export type Pick = { serviceIds: number[]; d?: string; b?: string; base: string; ignoreId?: number };

/** Calcula a semana e os horários livres (no servidor, a cada acesso). */
export function pickerData({ serviceIds, d, b, ignoreId = 0 }: Pick) {
  const cfg = getSetting('booking');
  const now = today();
  const barberId = Number(b) || null;
  let date = isDate(d) && d >= now && diffDays(d, now) <= cfg.maxAdvanceDays ? d : '';
  if (!date) {
    date = now;
    for (let i = 0; i <= Math.min(cfg.maxAdvanceDays, 30); i++) {
      if (availability(addDays(now, i), serviceIds, barberId, ignoreId).length) { date = addDays(now, i); break; }
    }
  }
  return { date, barberId, now, max: addDays(now, cfg.maxAdvanceDays), slots: availability(date, serviceIds, barberId, ignoreId) };
}

export function DatePicker({ data, base }: { data: ReturnType<typeof pickerData>; base: string }) {
  const { date, barberId, now, max, slots } = data;
  const sunday = weekday(date) === 0;
  const start = weekStart(date);
  const days = Array.from({ length: sunday ? 7 : 6 }, (_, i) => addDays(start, i));
  const url = (d: string, b = barberId) => `${base}&d=${d}${b ? `&b=${b}` : ''}`;
  const prev = addDays(start, -7), next = addDays(start, 7);
  const barbers = activeBarbers();
  const mon = date;
  return (
    <>
      {barbers.length > 1 && (
        <nav className="pros" aria-label="Profissional">
          <Link href={url(date, null)} className={!barberId ? 'on' : ''} replace>Sem preferência</Link>
          {barbers.map((x) => <Link key={x.id} href={url(date, x.id)} className={barberId === x.id ? 'on' : ''} replace>{x.name}</Link>)}
        </nav>
      )}
      <section className="panel week-card">
        <header>
          {addDays(start, -1) >= now ? <Link href={url(prev < now ? now : prev)} aria-label="Semana anterior" replace scroll={false}><ChevronLeft /></Link> : <span><ChevronLeft /></span>}
          <h2>{MONTHS[+mon.slice(5, 7) - 1]} <em>{mon.slice(0, 4)}</em></h2>
          {next <= max ? <Link href={url(next)} aria-label="Próxima semana" replace scroll={false}><ChevronRight /></Link> : <span><ChevronRight /></span>}
        </header>
        <div className="days" style={sunday ? { gridTemplateColumns: 'repeat(7,1fr)' } : undefined}>
          {days.map((d) => {
            const inner = <><small>{WD[weekday(d)]}</small><b>{+d.slice(8)}</b></>;
            return d < now || d > max ? <span key={d}>{inner}</span> : <Link key={d} href={url(d)} className={d === date ? 'on' : ''} replace scroll={false}>{inner}</Link>;
          })}
        </div>
      </section>
      <section className="panel slots-card">
        <h2><CalendarPlus /><span>{WEEKDAYS[weekday(date)].split('-')[0]} • <em>{dayMonth(date)}</em></span></h2>
        <h3><Clock />Horários disponíveis</h3>
        {slots.length ? (
          <div className="slots">{slots.map((s) => <label key={`${date}-${s.min}`}><input type="radio" name="t" value={s.min} required /><span>{hhmm(s.min)}</span></label>)}</div>
        ) : <p className="empty">Sem horários livres neste dia. Escolha outra data.</p>}
      </section>
      <input type="hidden" name="d" value={date} />
      {barberId && <input type="hidden" name="b" value={barberId} />}
    </>
  );
}
