'use client';
import { useState } from 'react';
import { ArrowRight, CalendarCheck, CalendarDays, Clock, Lock, Scissors, Tag, UserRound, UsersRound } from 'lucide-react';
import { confirmBooking } from '@/app/actions/public';
import { Form, Submit } from '@/components/client';
import { WhatsIcon } from '@/components/ui';
import { dayMonth, fmtPhone, normalizePhone, SOURCES, today, validPhone, waLink, WEEKDAYS, weekday, hhmm, brl } from '@/lib/format';

type Props = {
  hidden: [string, string][]; summary: { services: string; barber: string; date: string; time: number; price: number };
  shopName: string; shopPhone: string; logged: { name: string; phone: string; birthday: string | null } | null;
  nav: React.ReactNode; sign: React.ReactNode;
};

export function Flow({ hidden, summary, shopName, shopPhone, logged, nav, sign }: Props) {
  const [review, setReview] = useState(!!logged);
  const [v, setV] = useState({ name: logged?.name || '', phone: logged ? fmtPhone(logged.phone) : '', birthday: logged?.birthday || '', source: '', referral: '' });
  const [err, setErr] = useState('');
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });

  if (!review) return (
    <>
      <img className="mbg in" src="/img/telas/dados.jpg" alt="" />
      <div className="dash-top" />
      <h1 className="mt xl" style={{ fontSize: 'calc(var(--u) * 70)' }}>Quase <em>lá</em> 👊</h1>
      <p className="ms">Só mais algumas informações<br />para finalizar seu agendamento.</p>
      <form className="panel mform" onSubmit={(e) => {
        e.preventDefault();
        if (v.name.trim().length < 2) return setErr('Informe seu nome.');
        if (!validPhone(normalizePhone(v.phone))) return setErr('WhatsApp inválido. Use DDD + número.');
        if (!v.birthday || v.birthday > today()) return setErr('Informe uma data de nascimento válida.');
        setErr(''); setReview(true); window.scrollTo(0, 0);
      }}>
        <div className="mfield"><UserRound /><label>Nome<input value={v.name} onChange={set('name')} autoComplete="name" required maxLength={80} /></label></div>
        <div className="mfield"><WhatsIcon /><label>WhatsApp<input value={v.phone} onChange={set('phone')} inputMode="tel" autoComplete="tel" placeholder="(54) 99999-9999" required /></label></div>
        <div className="mfield"><CalendarDays /><label>Data de nascimento<input type="date" value={v.birthday} onChange={set('birthday')} max={today()} min="1900-01-01" required /></label></div>
        <div className="mfield"><UsersRound /><label>Como conheceu a {shopName}?<select value={v.source} onChange={set('source')}><option value="">Prefiro não informar</option>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></label></div>
        {err && <p className="msg err" role="alert" style={{ marginBottom: 20 }}>{err}</p>}
        <button type="submit" className="cta"><span>Continuar</span><ArrowRight /></button>
      </form>
      <p className="lock" style={{ marginTop: 'calc(var(--u) * 70)', marginBottom: 'calc(var(--u) * 150)' }}><Lock />Seus dados estão seguros conosco.</p>
      {nav}
    </>
  );

  const rows = [
    [Scissors, 'Serviço', summary.services], [UserRound, 'Profissional', summary.barber],
    [CalendarDays, 'Data', <>{WEEKDAYS[weekday(summary.date)]}<br />{dayMonth(summary.date)}</>], [Clock, 'Horário', hhmm(summary.time)], [Tag, 'Valor', brl(summary.price)],
  ] as const;
  return (
    <>
      <img className="mbg in" src="/img/telas/revisao.jpg" alt="" />
      <div className="dash-top" />
      <h1 className="mt" style={{ fontSize: 'calc(var(--u) * 54)' }}>Confere <em>aí</em> 👇</h1>
      <p className="ms caps">Veja os detalhes do seu<br />agendamento</p>
      <ul className="panel details review review-w">{rows.map(([Icon, k, val]) => <li key={k}><Icon /><div><small>{k}</small><strong>{val}</strong></div></li>)}</ul>
      <Form action={confirmBooking} className="confirm-w" quiet>
        {hidden.map(([k, val], i) => <input key={i} type="hidden" name={k} value={val} />)}
        {Object.entries(v).map(([k, val]) => <input key={k} type="hidden" name={k} value={val} />)}
        <Submit className="cta"><CalendarCheck /><span>Confirmar agendamento</span><ArrowRight /></Submit>
      </Form>
      <div className="confirm-w"><a className="cta ghost" href={waLink(shopPhone, 'Olá! Tenho uma dúvida sobre meu agendamento.')} target="_blank" rel="noreferrer"><WhatsIcon /><span>Falar no WhatsApp</span></a></div>
      <p className="lock"><Lock />Seus dados estão seguros conosco.</p>
      {!logged && <div className="review-more">
        <button type="button" className="link" onClick={() => setReview(false)}>Corrigir meus dados</button>
        {v.source === 'Indicação' && <details><summary>Quem indicou? (opcional)</summary><input value={v.referral} onChange={set('referral')} maxLength={80} aria-label="Quem indicou" /></details>}
      </div>}
      {sign}
    </>
  );
}
