import Link from 'next/link';
import { Ban, CalendarCheck, CalendarDays, ChevronLeft, ChevronRight, Clock, MoreHorizontal, Plus, Scissors, UserX, XCircle } from '@/components/icons';
import { changeStatus, deleteBlock, saveBlock } from '@/app/actions/admin';
import { Form, Menu, Modal, Select, Submit } from '@/components/client';
import { qs, WaButton } from '@/components/painel/common';
import { Top } from '@/components/painel/top';
import { Avatar, Card, Empty, More, StatusBadge, Tabs } from '@/components/ui';
import { can, staff } from '@/lib/auth';
import { all } from '@/lib/db';
import { addDays, addMonths, brl, fmtDate, fmtDM, fmtPhone, hhmm, isDate, longDate, monthEnd, monthLabel, monthStart, nowLocal, pct, STATUS, WD, weekday, weekStart } from '@/lib/format';
import { activeBarbers, activeServices, appointments, freeSlots, type Appt } from '@/lib/services/booking';

type Q = { v?: string; d?: string; b?: string; st?: string };

function Row({ a, manage }: { a: Appt; manage: boolean }) {
  const next = [['confirmado', 'Confirmar'], ['em_andamento', 'Iniciar atendimento'], ['agendado', 'Voltar para agendado'], ['falta', 'Marcar falta'], ['cancelado', 'Cancelar']].filter(([s]) => s !== a.status);
  return (
    <li className={`appt st-${a.status}`}>
      <time>{hhmm(a.start_min)}</time><i />
      <Avatar src={a.client_photo} name={a.client_name} size={38} />
      <Link href={`/painel/agenda/${a.id}`} className="person"><span>{a.client_name}<small>{fmtPhone(a.client_phone)} • {a.barber_name}</small></span></Link>
      <span className="svc">{a.services}</span>
      <StatusBadge status={a.status} />
      <Menu trigger={<MoreHorizontal size={18} />}>
        <Link href={`/painel/agenda/${a.id}`}>Ver e editar</Link>
        {a.status !== 'concluido' && manage && <>
          {!['cancelado', 'falta'].includes(a.status) && <Link href={`/painel/atendimentos/novo?agendamento=${a.id}`}>Concluir e receber</Link>}
          {next.map(([s, label]) => <Form key={s} action={changeStatus} quiet><input type="hidden" name="id" value={a.id} /><input type="hidden" name="status" value={s} /><Submit className="" confirm={s === 'cancelado' ? 'Cancelar este agendamento?' : undefined}>{label}</Submit></Form>)}
        </>}
        <WaButton id={a.client_id} kind={a.status === 'agendado' ? 'confirmacao' : 'lembrete'} className="">WhatsApp</WaButton>
      </Menu>
    </li>
  );
}

export default async function Agenda({ searchParams }: { searchParams: Promise<Q> }) {
  const u = await staff('agenda.view', 'agenda.own');
  const q = await searchParams;
  const { date: now, min } = nowLocal();
  const d = isDate(q.d) ? q.d : now;
  const view = ['semana', 'mes'].includes(q.v || '') ? q.v! : 'dia';
  const barbers = activeBarbers();
  const mineOnly = !can(u, 'agenda.view');
  const barber = mineOnly ? u.barber_id || -1 : Number(q.b) || 0;
  const status = STATUS[q.st || ''] ? q.st! : '';
  const base = { v: q.v, d, b: q.b, st: q.st };
  const where = (from: string, to: string) => appointments(`a.date BETWEEN ? AND ? ${barber ? 'AND a.barber_id = ?' : ''}`, from, to, ...(barber ? [barber] : []));
  const mFrom = monthStart(d), mTo = monthEnd(d);
  const gridFrom = addDays(mFrom, -weekday(mFrom));
  const gridDays = Array.from({ length: Math.ceil((weekday(mFrom) + +mTo.slice(8)) / 7) * 7 }, (_, i) => addDays(gridFrom, i));
  const monthList = where(gridDays[0], gridDays.at(-1)!);
  const range = view === 'dia' ? [d, d] : view === 'semana' ? [weekStart(d), addDays(weekStart(d), 6)] : [mFrom, mTo];
  const list = where(range[0], range[1]);
  const shown = list.filter((a) => !status || a.status === status);
  const dayList = where(d, d);
  const count = (s: string) => dayList.filter((a) => a.status === s).length;
  const upcoming = where(now, addDays(now, 7)).filter((a) => (a.date > now || a.start_min >= min) && ['agendado', 'confirmado'].includes(a.status)).slice(0, 4);
  const step = (n: number) => (view === 'mes' ? addMonths(d, n) : addDays(d, n * (view === 'semana' ? 7 : 1)));
  const manage = can(u, 'agenda.manage', 'agenda.own');
  const services = activeServices();
  const minDur = Math.min(...services.map((s) => s.duration_min), 60);
  const blocks = all('SELECT bl.*, b.name barber FROM blocks bl LEFT JOIN barbers b ON b.id=bl.barber_id WHERE date_end >= ? AND (bl.barber_id IS NULL OR ? = 0 OR bl.barber_id = ?) ORDER BY date_start', now, barber, barber);
  const myBarbers = mineOnly ? barbers.filter((b) => b.id === u.barber_id) : barbers;
  const title = view === 'dia' ? longDate(d) : view === 'semana' ? `${fmtDM(range[0])} a ${fmtDate(range[1])}` : monthLabel(d);
  return (
    <main className="main pg-agenda">
      <Top icon={<CalendarDays />} title="Agenda" sub="Organize seus atendimentos e maximize seus resultados." quote={'Disciplina\ngera resultado.'}
        action={manage && <Link className="btn gold" href={`/painel/agenda/novo?d=${d}`} style={{ minWidth: 208, minHeight: 38 }}><Plus size={18} />Novo agendamento</Link>} />
      <div className="grid cols-side">
        <div className="stack">
          <Tabs className="big" active={view} items={[['dia', d === now ? 'Hoje' : 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']].map(([k, label]) => ({ key: k, label, href: qs(base, { v: k }) }))} />
          <section className="card">
            <div className="row" style={{ marginBottom: 12 }}>
              <Link className="btn" href={qs(base, { d: step(-1) })} aria-label="Anterior"><ChevronLeft size={16} /></Link>
              <Link className="btn" href={qs(base, { d: step(1) })} aria-label="Próximo"><ChevronRight size={16} /></Link>
              <b className="row grow" style={{ marginLeft: 12, fontSize: 13 }}><CalendarDays size={17} />{title}</b>
              <Menu className="btn" label="Ver outro dia e filtrar" trigger={<>Ver outro dia{(status || (!mineOnly && barber)) ? " • filtrado" : ""}</>}>
                <div className="stack" style={{ padding: 8, minWidth: 230, gap: 10 }}>
                  <form className="row" style={{ flexWrap: "nowrap" }}><input type="hidden" name="v" value={view} /><input type="date" name="d" defaultValue={d} aria-label="Data" /><button className="btn" style={{ width: "auto" }}>Ir</button></form>
                  {!mineOnly && barbers.length > 1 && <Select param="b" label="Profissional" value={String(q.b || "")} options={[["", "Todos os barbeiros"], ...barbers.map((b) => [String(b.id), b.name] as [string, string])]} />}
                  <Select param="st" label="Status" value={status} options={[["", "Todos os status"], ...Object.entries(STATUS)]} />
                </div>
              </Menu>
            </div>
            {view === 'dia' && (
              <>
                <div className="grid g4" style={{ marginBottom: 12 }}>
                  <Link href={qs(base, { st: 'confirmado' })} className="stat green"><CalendarCheck /><div><b>{count('confirmado')}</b><span>Confirmados</span></div></Link>
                  <Link href={qs(base, { st: 'em_andamento' })} className="stat amber"><Clock /><div><b>{count('em_andamento')}</b><span>Em andamento</span></div></Link>
                  <Link href={qs(base, { st: 'cancelado' })} className="stat red"><XCircle /><div><b>{count('cancelado')}</b><span>Cancelados</span></div></Link>
                  <Link href={qs(base, { st: 'falta' })} className="stat gray"><UserX /><div><b>{count('falta')}</b><span>Faltas</span></div></Link>
                </div>
                <ul>{shown.map((a) => <Row key={a.id} a={a} manage={manage} />)}</ul>
                {!shown.length && <Empty>Nenhum agendamento {status ? 'com esse status' : 'neste dia'}.</Empty>}
              </>
            )}
            {view === 'semana' && (
              <div className="week">{Array.from({ length: 7 }, (_, i) => addDays(range[0], i)).map((x) => (
                <div key={x} className={x === now ? 'on' : ''}>
                  <Link href={qs(base, { v: 'dia', d: x })}><b>{WD[weekday(x)]} {fmtDM(x)}</b></Link>
                  {shown.filter((a) => a.date === x).map((a) => <Link key={a.id} href={`/painel/agenda/${a.id}`} className={`chip st-${a.status}`}>{hhmm(a.start_min)} {a.client_name}<br /><span className="muted">{a.services}</span></Link>)}
                </div>
              ))}</div>
            )}
            {view === 'mes' && (
              <div className="month">{gridDays.map((x) => {
                const items = shown.filter((a) => a.date === x);
                return <Link key={x} href={qs(base, { v: 'dia', d: x })} className={`${x.slice(0, 7) !== d.slice(0, 7) ? 'out' : ''} ${x === now ? 'on' : ''}`}><b>{+x.slice(8)}</b>{items.length > 0 && <span className="chip">{items.length} horário(s)</span>}</Link>;
              })}</div>
            )}
          </section>
          {blocks.length > 0 && (
            <Card icon={<Ban />} title="Bloqueios e folgas futuros">
              <ul className="list">{blocks.map((b) => (
                <li key={b.id}><span className="grow">{fmtDate(b.date_start)}{b.date_end !== b.date_start && ` a ${fmtDate(b.date_end)}`} {b.start_min != null ? `• ${hhmm(b.start_min)}–${hhmm(b.end_min)}` : '• dia todo'}<small>{b.kind} • {b.barber || 'toda a barbearia'} {b.reason && `• ${b.reason}`}</small></span>
                  <Form action={deleteBlock} quiet><input type="hidden" name="id" value={b.id} /><Submit className="btn sm red" confirm="Remover este bloqueio?">Remover</Submit></Form></li>
              ))}</ul>
            </Card>
          )}
        </div>
        <div className="stack">
          <section className="card">
            <div className="row between" style={{ marginBottom: 10 }}>
              <Link href={qs(base, { d: addMonths(d, -1) })} aria-label="Mês anterior" className="icon-btn gold-t"><ChevronLeft /></Link>
              <b>{monthLabel(d)}</b>
              <Link href={qs(base, { d: addMonths(d, 1) })} aria-label="Próximo mês" className="icon-btn gold-t"><ChevronRight /></Link>
            </div>
            <div className="cal">
              {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((x, i) => <span key={i}>{x}</span>)}
              {gridDays.map((x) => <Link key={x} href={qs(base, { v: 'dia', d: x })} className={`${x.slice(0, 7) !== d.slice(0, 7) ? 'out' : ''} ${x === d ? 'on' : ''} ${x !== d && monthList.some((a) => a.date === x && a.status !== 'cancelado') ? 'has' : ''}`}>{+x.slice(8)}</Link>)}
            </div>
            <ul className="dist" style={{ borderTop: '1px solid var(--line)', marginTop: 14, paddingTop: 12 }}>
              {([['confirmado', 'Confirmados', '#35cf7d'], ['em_andamento', 'Em andamento', '#f0b575'], ['agendado', 'Agendados', '#7fb0f5'], ['concluido', 'Concluídos', '#45a06a'], ['cancelado', 'Cancelados', '#ff5a5a'], ['falta', 'Faltas', '#ff5a5a']] as const).filter(([k]) => k !== 'concluido' || count(k) > 0).map(([k, label, color]) => (
                <li key={k}><i className="rank" style={{ background: `${color}33`, color }}>{count(k)}</i><span>{label}</span><b>{pct(count(k), dayList.length)}%</b><div className="track"><div style={{ width: `${pct(count(k), dayList.length)}%`, background: color }} /></div></li>
              ))}
            </ul>
          </section>
          <Card icon={<CalendarDays />} title="Próximos atendimentos" action={<More href={qs(base, { v: 'semana', d: now })} />}>
            <ul className="list">{upcoming.map((a) => <li key={a.id}><span style={{ width: 52 }}>{hhmm(a.start_min)}{a.date !== now && <small>{fmtDM(a.date)}</small>}</span><Avatar src={a.client_photo} name={a.client_name} size={38} /><Link href={`/painel/agenda/${a.id}`} className="grow">{a.client_name}<small>{a.services}</small></Link><StatusBadge status={a.status} /></li>)}</ul>
            {!upcoming.length && <Empty>Sem próximos horários.</Empty>}
          </Card>
          <div className="grid g2">
            {manage && <Link className="quick" href={`/painel/agenda/novo?d=${d}`}><Plus />Novo agendamento</Link>}
            <Modal className="quick" title={`Horários livres em ${fmtDate(d)}`} trigger={<><Clock />Horários disponíveis</>}>
              <p className="muted" style={{ marginBottom: 10 }}>Considerando um serviço de {minDur} minutos.</p>
              {myBarbers.map((b) => { const free = freeSlots(b.id, d, minDur); return <div key={b.id} style={{ marginBottom: 14 }}><b>{b.name}</b><div className="tags" style={{ marginTop: 8 }}>{free.map((m) => <span key={m}><Link href={`/painel/agenda/novo?d=${d}&h=${hhmm(m)}&b=${b.id}`}>{hhmm(m)}</Link></span>)}{!free.length && <span>Sem horários livres</span>}</div></div>; })}
            </Modal>
            {can(u, 'services.manage') && <Link className="quick" href="/painel/servicos"><Scissors />Serviços</Link>}
            {manage && (
              <Modal className="quick" title="Bloquear horário, folga ou feriado" trigger={<><Ban />Bloquear horário</>}>
                <Form action={saveBlock} reset className="stack">
                  <div className="form-grid">
                    <label className="f">Tipo<select name="kind"><option value="bloqueio">Bloqueio</option><option value="folga">Folga</option>{!mineOnly && <option value="feriado">Feriado</option>}</select></label>
                    <label className="f">Profissional<select name="barber_id">{!mineOnly && <option value="">Toda a barbearia</option>}{myBarbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
                    <label className="f">De<input type="date" name="date_start" defaultValue={d} required /></label>
                    <label className="f">Até<input type="date" name="date_end" defaultValue={d} /></label>
                    <label className="f">Das (vazio = dia todo)<input type="time" name="start" /></label>
                    <label className="f">Às<input type="time" name="end" /></label>
                    <label className="f full">Motivo<input name="reason" /></label>
                  </div>
                  <Submit>Bloquear</Submit>
                </Form>
              </Modal>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
