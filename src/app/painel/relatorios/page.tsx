import { BarChart3, CircleDollarSign, Download, Lightbulb, Megaphone, PieChart, RefreshCw, Scissors, ShoppingBag, UserCheck, UserPlus, Users, UserX, CalendarDays } from '@/components/icons';
import { Print, Select } from '@/components/client';
import { Bars, Donut, Lines, Meters, MiniBars } from '@/components/charts';
import { period, PeriodPicker, qs } from '@/components/painel/common';
import { Top } from '@/components/painel/top';
import { Card, Crown, Empty, Kpi, More, Tabs, Trend } from '@/components/ui';
import { staff } from '@/lib/auth';
import { addDays, addMonths, brl, delta, diffDays, MON, monthEnd, monthStart, pct, today } from '@/lib/format';
import { clientStats, recovered } from '@/lib/services/clients';
import { bySource, daily, monthly, previous, summary, topItems } from '@/lib/services/stats';
import { getSetting } from '@/lib/settings';

export default async function Relatorios({ searchParams }: { searchParams: Promise<{ aba?: string; periodo?: string; de?: string; ate?: string; ano?: string; cde?: string; cate?: string }> }) {
  await staff('reports.view');
  const q = await searchParams;
  const aba = ['faturamento', 'clientes', 'servicos', 'produtos', 'origem'].includes(q.aba || '') ? q.aba! : 'geral';
  const p = period(q);
  const t = today(), y = Number(q.ano) || +t.slice(0, 4), mi = y === +t.slice(0, 4) ? +t.slice(5, 7) : 12;
  const cur = summary(p.from, p.to);
  const cmp: [string, string] = q.cde && q.cate && q.cde <= q.cate ? [q.cde, q.cate] : previous(p.from, p.to);
  const prev = summary(...cmp);
  const vs = p.key === 'mes' ? 'vs. mês anterior' : 'vs. comparação';
  const months = monthly(y), lastYear = monthly(y - 1);
  const src = bySource(p.from, p.to);
  const served = src.reduce((n, s) => n + s.served, 0);
  const services = topItems('service', p.from, p.to), products = topItems('product', p.from, p.to);
  const clients = clientStats();
  const lostDays = getSetting('recovery').lostDays;
  // últimos 9 meses, terminando no mês atual
  const hist = Array.from({ length: 9 }, (_, i) => { const a = addMonths(t, i - 8); const b = i === 8 ? t : monthEnd(a); return { a, b, s: summary(a, b), rec: recovered(a, b).length,
    lost: clients.filter((c) => c.last && addDays(c.last, lostDays) >= a && addDays(c.last, lostDays) <= b).length }; });
  const rec = recovered(p.from, p.to).length, recPrev = recovered(...cmp).length;
  const lost = clients.filter((c) => c.last && addDays(c.last, lostDays) >= p.from && addDays(c.last, lostDays) <= p.to).length;
  const lostPrev = clients.filter((c) => c.last && addDays(c.last, lostDays) >= cmp[0] && addDays(c.last, lostDays) <= cmp[1]).length;
  const insights: string[] = [];
  const d = delta(cur.revenue, prev.revenue);
  if (d !== null) insights.push(`Faturamento ${Math.abs(d)}% ${d >= 0 ? 'maior' : 'menor'} que no período comparado.`);
  const dn = delta(cur.newClients, prev.newClients);
  if (dn !== null) insights.push(`${dn >= 0 ? 'Aumento' : 'Queda'} de ${Math.abs(dn)}% em clientes novos.`);
  if (services[0]) insights.push(`Serviço mais vendido: ${services[0].name} (${pct(services[0].qty, cur.serviceQty)}%).`);
  if (products[0]) insights.push(`Produto mais vendido: ${products[0].name} (${products[0].qty} un.).`);
  const topSrc = [...src].sort((a, b) => b.served - a.served)[0];
  if (topSrc?.served) insights.push(`${topSrc.name} foi a principal origem dos atendidos (${pct(topSrc.served, served)}%).`);
  const type = aba === 'geral' ? 'faturamento' : aba;
  const donut = <Card icon={<PieChart />} title="Origem dos clientes"><Donut size={128} data={src.filter((s) => s.served).sort((a, b) => b.served - a.served).map((s) => ({ name: s.name, value: s.served }))} center={String(served)} sub="clientes" /></Card>;
  const monthlyCard = <Card icon={<CalendarDays />} title="Faturamento mensal" action={<span style={{ width: 105 }}><Select param="ano" label="Ano" value={String(y)} options={[0, 1, 2].map((i) => [String(+t.slice(0, 4) - i), String(+t.slice(0, 4) - i)] as [string, string])} /></span>}><Bars height={137} highlight={mi - 1} data={months.slice(0, mi).map((m) => ({ label: MON[m.month], value: m.value, tip: `${MON[m.month]}/${y}` }))} /></Card>;
  const compare = <Card icon={<Megaphone />} title="Comparação entre meses"><div className="row" style={{ fontSize: 12 }}><span className="gold-t">● {y}</span><span className="muted">● {y - 1}</span></div><Lines height={118} area={false} labels={MON.slice(0, mi)} series={[{ name: String(y), values: months.slice(0, mi).map((m) => m.value), color: '#f0b575' }, { name: String(y - 1), values: lastYear.slice(0, mi).map((m) => m.value), color: '#8b8e96' }]} /></Card>;
  const clientCards = (
    <div className="grid g4">
      {([['Clientes novos', cur.newClients, prev.newClients, UserPlus, '#35a05a', hist.map((h) => h.s.newClients)], ['Clientes recorrentes', cur.returning, prev.returning, RefreshCw, '#b78a5c', hist.map((h) => h.s.returning)],
        ['Clientes recuperados', rec, recPrev, UserCheck, '#35a05a', hist.map((h) => h.rec)], ['Clientes perdidos', lost, lostPrev, UserX, '#e04848', hist.map((h) => h.lost)]] as const).map(([label, v, pv, Icon, color, series]) => (
        <section key={label} className="card"><div className="row" style={{ flexWrap: 'nowrap' }}><Icon size={30} className={color === '#e04848' ? 'red-t' : 'gold-t'} /><div><span style={{ fontSize: 13 }}>{label}</span><br /><strong style={{ fontSize: 24 }}>{v}</strong></div><span style={{ marginLeft: 'auto' }}><Trend cur={v} prev={pv} label={vs} /></span></div><MiniBars values={[...series]} color={color} /></section>
      ))}
    </div>
  );
  const ranked = (title: string, icon: React.ReactNode, rows: typeof services, total: number, key: string) => <Card icon={icon} title={title} action={aba === 'geral' && <More href={qs(q as any, { aba: key })} />}><Meters rows={rows.slice(0, aba === 'geral' ? 5 : 30).map((r) => ({ name: r.name, value: r.qty }))} />{aba !== 'geral' && rows.length > 0 && <table style={{ marginTop: 14 }}><thead><tr><th>Nome</th><th>Qtd</th><th className="num">Faturamento</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td>{r.name}</td><td>{r.qty}</td><td className="num">{brl(r.value)}</td></tr>)}</tbody></table>}</Card>;
  return (
    <main className="main chair pg-rel">
      <Top date={false} user={false} icon={<BarChart3 />} title="Relatórios" sub="Análise completa para você tomar as melhores decisões." quote={'Disciplina hoje,\nresultado sempre.'}
        action={<div className="row"><PeriodPicker p={p} keep={{ aba }} /><a className="btn gold" href={`/api/export?tipo=${type}&de=${p.from}&ate=${p.to}`}><Download size={16} />Exportar</a></div>} />
      <div style={{ display: 'flex', marginBottom: 12 }}><Tabs active={aba} items={[['geral', 'Visão geral'], ['faturamento', 'Faturamento'], ['clientes', 'Clientes'], ['servicos', 'Serviços'], ['produtos', 'Produtos'], ['origem', 'Origem dos clientes']].map(([key, label]) => ({ key, label, href: qs(q as any, { aba: key }) }))} /></div>
      <div className="stack">
        <div className="grid g4">
          <Kpi valueFirst icon={<CircleDollarSign />} value={brl(cur.revenue)} label={p.key === 'mes' ? 'Faturamento no mês' : `Faturamento • ${p.label}`} foot={<Trend cur={cur.revenue} prev={prev.revenue} label={vs} />} />
          <Kpi valueFirst icon={<Users />} value={cur.clients} label="Clientes atendidos" foot={<Trend cur={cur.clients} prev={prev.clients} label={vs} />} />
          <Kpi valueFirst icon={<UserPlus />} value={cur.newClients} label="Clientes novos" foot={<Trend cur={cur.newClients} prev={prev.newClients} label={vs} />} />
          <Kpi valueFirst icon={<RefreshCw />} value={cur.returning} label="Clientes recorrentes" foot={<Trend cur={cur.returning} prev={prev.returning} label={vs} />} />
        </div>
        {aba === 'geral' && <>
          <div className="grid g3">{monthlyCard}{compare}{donut}</div>
          {clientCards}
          <div className="grid g3">
            {ranked('Serviços mais vendidos', <Scissors />, services, cur.serviceQty, 'servicos')}
            {ranked('Produtos mais vendidos', <ShoppingBag />, products, cur.productQty, 'produtos')}
            <Card icon={<Lightbulb />} title={p.key === 'mes' ? 'Insights do mês' : 'Insights do período'}><div className="insights"><ul>{insights.map((x) => <li key={x}><i>✔</i>{x}</li>)}</ul><p className="note"><Crown size={30} />Mais dados,<br />mais crescimento.</p></div>{!insights.length && <Empty>Ainda não há dados suficientes.</Empty>}</Card>
          </div>
        </>}
        {aba === 'faturamento' && <>
          <Card title="Comparar com outro intervalo"><form className="row"><input type="hidden" name="aba" value="faturamento" /><input type="hidden" name="de" value={p.from} /><input type="hidden" name="ate" value={p.to} /><label className="f">De<input type="date" name="cde" defaultValue={cmp[0]} /></label><label className="f">Até<input type="date" name="cate" defaultValue={cmp[1]} /></label><button className="btn gold" style={{ alignSelf: 'flex-end' }}>Comparar</button></form>
            <table style={{ marginTop: 12 }}><thead><tr><th>Indicador</th><th>Período</th><th>Comparação</th><th>Variação</th></tr></thead><tbody>{([['Faturamento', cur.revenue, prev.revenue, true], ['Serviços', cur.services, prev.services, true], ['Produtos', cur.products, prev.products, true], ['Descontos', cur.discounts, prev.discounts, true], ['Atendimentos', cur.count, prev.count, false], ['Ticket médio', cur.ticket, prev.ticket, true]] as const).map(([l, a, b, m]) => <tr key={l}><td>{l}</td><td>{m ? brl(a) : a}</td><td>{m ? brl(b) : b}</td><td>{delta(a, b) === null ? '—' : `${delta(a, b)}%`}</td></tr>)}</tbody></table>
            <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>Lançamentos manuais do caixa não entram no faturamento.</p></Card>
          <Card title="Faturamento por dia"><Bars data={daily(p.from, diffDays(p.to, p.from) > 62 ? addDays(p.from, 62) : p.to).map((x) => ({ label: x.date.slice(8), value: x.value }))} labelEvery={3} /></Card>
          <div className="grid g2">{monthlyCard}{compare}</div>
          <Print />
        </>}
        {aba === 'clientes' && <>{clientCards}<Card title="Maiores clientes (histórico completo)"><table><thead><tr><th>Cliente</th><th>Visitas</th><th>Frequência</th><th className="num">Total</th></tr></thead><tbody>{[...clients].sort((a, b) => b.spent - a.spent).slice(0, 20).map((c) => <tr key={c.id}><td>{c.name}</td><td>{c.visits}</td><td>{c.frequency ? `${c.frequency} dias` : 'sem dados'}</td><td className="num">{brl(c.spent)}</td></tr>)}</tbody></table></Card></>}
        {aba === 'servicos' && ranked('Serviços no período', <Scissors />, services, cur.serviceQty, 'servicos')}
        {aba === 'produtos' && ranked('Produtos no período', <ShoppingBag />, products, cur.productQty, 'produtos')}
        {aba === 'origem' && <div className="grid g2">{donut}<Card title="Origem • novos, atendidos e faturamento"><table><thead><tr><th>Origem</th><th>Novos</th><th>Atendidos</th><th className="num">Faturamento</th></tr></thead><tbody>{src.map((s) => <tr key={s.name}><td>{s.name}</td><td>{s.newClients}</td><td>{s.served}</td><td className="num">{brl(s.revenue)}</td></tr>)}</tbody></table>{!src.length && <Empty>Sem dados.</Empty>}</Card></div>}
        <p className="footline">Dados hoje, uma barbearia maior amanhã.</p>
      </div>
    </main>
  );
}
