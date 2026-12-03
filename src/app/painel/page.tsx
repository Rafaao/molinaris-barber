import Link from 'next/link';
import { redirect } from 'next/navigation';
import { BarChart3, CalendarDays, ChevronRight, CreditCard, Gift, MoreHorizontal, Package, PiggyBank, RefreshCw, Scissors, ShoppingBag, UserPlus, Users } from '@/components/icons';
import { Menu, Select } from '@/components/client';
import { Bars, Meters } from '@/components/charts';
import { period, WaButton } from '@/components/painel/common';
import { UserArea } from '@/components/painel/top';
import { Avatar, Badge, Card, Empty, Kpi, More, StatusBadge, Trend } from '@/components/ui';
import { can, staff } from '@/lib/auth';
import { all } from '@/lib/db';
import { addDays, brl, dayMonth, firstName, fmtDM, hhmm, longDate, MON, monthEnd, nowLocal, WEEKDAYS, weekday } from '@/lib/format';
import { appointments } from '@/lib/services/booking';
import { birthdays, clientStats } from '@/lib/services/clients';
import { stockState } from '@/lib/services/sales';
import { daily, monthly, previous, summary, topItems } from '@/lib/services/stats';
import { getSetting } from '@/lib/settings';

export default async function Inicio({ searchParams }: { searchParams: Promise<{ periodo?: string; de?: string; ate?: string }> }) {
  const u = await staff();
  if (!can(u, 'dashboard.view')) redirect(can(u, 'agenda.own', 'agenda.view') ? '/painel/agenda' : '/painel/conta');
  const p = period(await searchParams);
  const { date: now, min } = nowLocal();
  const money = can(u, 'finance.view', 'reports.view');
  const cur = summary(p.from, p.to), prev = summary(...previous(p.from, p.to));
  const day = summary(now, now), yest = summary(addDays(now, -1), addDays(now, -1));
  const vs = p.key === 'mes' ? 'vs. mês anterior' : 'vs. período anterior';
  const chart = p.key === 'ano'
    ? monthly(+now.slice(0, 4)).map((m) => ({ label: MON[m.month], value: m.value }))
    : daily(p.key === 'hoje' ? addDays(now, -6) : p.from, p.key === 'hoje' ? now : p.to > addDays(p.from, 62) ? addDays(p.from, 62) : p.to)
      .map((d, i, all) => ({ label: all.length <= 12 || +d.date.slice(8) === 1 || +d.date.slice(8) % 5 === 0 ? fmtDM(d.date) : '', tip: fmtDM(d.date), value: d.value }));
  const agenda = appointments("a.date = ? AND a.status <> 'cancelado'", now);
  const upcoming = agenda.find((a) => a.start_min >= min && ['agendado', 'confirmado'].includes(a.status))?.id;
  const stats = clientStats();
  const toRecover = stats.filter((c) => c.status === 'em_risco' || c.status === 'proximo').sort((a, b) => b.visits - a.visits || (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
  const bdays = birthdays(now, addDays(now, 6));
  const def = getSetting('stock').defaultMin;
  const low = all('SELECT * FROM products WHERE active = 1 ORDER BY qty').filter((x) => stockState(x as any, def) !== 'ok');
  const hour = Math.floor(min / 60);
  const greet = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const visible = agenda.length > 7 ? agenda.slice(Math.max(0, Math.min(agenda.length - 7, agenda.findIndex((a) => a.id === upcoming) - 3))).slice(0, 7) : agenda;
  return (
    <main className="main pg-dash">
      <div className="hello">
        <div><h1>{greet}, <span>{firstName(u.name)}!</span> 👊</h1><p>Disciplina gera resultado.</p></div>
        <div className="tr">
          <div className="row" style={{ gap: 22, fontSize: 13 }}><span className="row"><CalendarDays size={19} />{longDate(now)}</span><UserArea /></div>
          <label className="btn" style={{ gap: 6, minHeight: 44 }}><b>Período:</b>
            <Select param="periodo" label="Período" value={p.key} options={[['hoje', 'Hoje'], ['semana', 'Esta semana'], ['mes', 'Este mês'], ['anterior', 'Mês anterior'], ['30', 'Últimos 30 dias'], ['ano', 'Este ano']]} />
          </label>
        </div>
      </div>
      <div className="grid g5" style={{ marginBottom: 14 }}>
        {money && <Kpi icon={<PiggyBank />} label="Faturamento hoje" value={brl(day.revenue)} foot={<Trend cur={day.revenue} prev={yest.revenue} label="vs. ontem" />} />}
        {money && <Kpi icon={<BarChart3 />} label={`Faturamento ${p.label.toLowerCase()}`} value={brl(cur.revenue)} foot={<Trend cur={cur.revenue} prev={prev.revenue} label={vs} />} />}
        <Kpi icon={<Users />} label="Atendimentos" value={cur.count} foot={<Trend cur={cur.count} prev={prev.count} label={vs} />} />
        {money && <Kpi icon={<CreditCard />} label="Ticket médio" value={brl(cur.ticket)} foot={<Trend cur={cur.ticket} prev={prev.ticket} label={vs} />} />}
        <Kpi icon={<UserPlus />} label="Clientes novos" value={cur.newClients} foot={<><Trend cur={cur.newClients} prev={prev.newClients} label={vs} /><br />{cur.returning} recorrente(s)</>} />
      </div>
      <div className="grid dash">
        <div className="stack">
          {money && <Card icon={<BarChart3 />} title="Faturamento" action={<span className="muted">{p.label}</span>}><Bars data={chart} height={125} /></Card>}
          <Card icon={<CalendarDays />} title="Agenda de hoje" action={<More href="/painel/agenda">Ver agenda completa</More>}>
            <ul className="agenda-rows">
              {visible.map((a) => (
                <li key={a.id} className={a.id === upcoming ? 'now' : ''}>
                  <b>{hhmm(a.start_min)}</b><Avatar src={a.client_photo} name={a.client_name} size={36} /><span>{a.client_name}</span><span className="svc muted">{a.services}</span>
                  {a.id === upcoming ? <Badge tone="amber">Em breve</Badge> : <StatusBadge status={a.status} />}
                  <Link href={`/painel/agenda/${a.id}`} aria-label={`Abrir agendamento de ${a.client_name}`} className="icon-btn"><MoreHorizontal size={18} /></Link>
                </li>
              ))}
            </ul>
            {!agenda.length && <Empty>Nenhum horário marcado para hoje.</Empty>}
          </Card>
          <div className="grid g2">
            <Card icon={<Scissors />} title="Serviços mais vendidos" action={<More href="/painel/relatorios?aba=servicos">Ver relatório</More>}><Meters rows={topItems('service', p.from, p.to).slice(0, 5).map((r) => ({ name: r.name, value: r.qty }))} /></Card>
            <Card icon={<ShoppingBag />} title="Produtos mais vendidos" action={<More href="/painel/relatorios?aba=produtos">Ver relatório</More>}><Meters rows={topItems('product', p.from, p.to).slice(0, 5).map((r) => ({ name: r.name, value: r.qty }))} /></Card>
          </div>
        </div>
        <div className="stack">
          {can(u, 'recovery.view') && (
            <Card icon={<RefreshCw />} title={<>Clientes para recuperar <span className="count" style={{ marginLeft: 16 }}>{toRecover.length}</span></>} action={<More href="/painel/recuperacao" />}>
              <ul className="list">{toRecover.slice(0, 3).map((c) => (
                <li key={c.id}><Avatar src={c.photo} name={c.name} size={42} /><Link href={`/painel/clientes/${c.id}`} className="grow">{c.name}<small>{c.status === 'proximo' ? 'Perto do retorno' : 'Atrasado'} • último corte há {c.daysSince} dias</small></Link><WaButton id={c.id} kind="recuperacao" className="btn line">Chamar</WaButton></li>
              ))}</ul>
              {!toRecover.length && <Empty>Ninguém para recuperar agora.</Empty>}
            </Card>
          )}
          {can(u, 'recovery.view') && (
            <Card icon={<Gift />} title={<>Aniversariantes <span className="count" style={{ marginLeft: 16 }}>{bdays.length}</span></>} action={<More href="/painel/aniversariantes" />}>
              <ul className="list">{bdays.slice(0, 3).map((c) => (
                <li key={c.id}><Avatar src={c.photo} name={c.name} size={42} /><span className="grow">{c.name}<small>{c.next === now ? 'Hoje' : c.next === addDays(now, 1) ? 'Amanhã' : WEEKDAYS[weekday(c.next)]}, {dayMonth(c.next)}</small></span><WaButton id={c.id} kind="aniversario" className="btn line sm">Enviar mensagem</WaButton></li>
              ))}</ul>
              {!bdays.length && <Empty>Nenhum aniversário nos próximos 7 dias.</Empty>}
            </Card>
          )}
          {can(u, 'products.manage', 'finance.view') && (
            <Card icon={<Package />} title={<>Alertas de estoque <span className="count" style={{ marginLeft: 16 }}>{low.length}</span></>} action={<More href="/painel/produtos?aba=baixo" />}>
              <ul className="list">{low.slice(0, 3).map((x) => (
                <li key={x.id}>{x.image ? <img src={x.image} alt="" width={50} height={46} style={{ objectFit: 'cover', borderRadius: 5, height: 46 }} /> : <Package />}<Link href={`/painel/produtos/${x.id}`} className="grow">{x.name}<small className="red-t">{x.qty <= 0 ? 'Sem estoque' : `${x.qty} unidades`}</small></Link><ChevronRight size={18} /></li>
              ))}</ul>
              {!low.length && <Empty>Estoque em ordem.</Empty>}
            </Card>
          )}
        </div>
      </div>
    </main>
  );
}
