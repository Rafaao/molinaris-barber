import Link from 'next/link';
import { BarChart3, CalendarDays, CreditCard, Download, Package, PiggyBank, Plus, Scissors, Target, TrendingUp, Users, Wallet, ReceiptText } from '@/components/icons';
import { cashAction, reverseCashAction, saveGoals } from '@/app/actions/admin';
import { Form, Modal, Select, Submit } from '@/components/client';
import { Bars, Donut, Meters, Spark } from '@/components/charts';
import { period, PeriodPicker, qs } from '@/components/painel/common';
import { Top } from '@/components/painel/top';
import { Badge, Card, Empty, Kpi, More, Tabs, Trend } from '@/components/ui';
import { can, staff } from '@/lib/auth';
import { all } from '@/lib/db';
import { addDays, addMonths, brl, fmtDate, hhmm, MON, moneyInput, monthEnd, monthStart, pct, today, weekStart } from '@/lib/format';
import { byMethod, cashDay, monthly, previous, summary, topItems } from '@/lib/services/stats';
import { getSetting } from '@/lib/settings';

export default async function Financeiro({ searchParams }: { searchParams: Promise<{ aba?: string; periodo?: string; de?: string; ate?: string; ano?: string }> }) {
  const u = await staff('finance.view');
  const q = await searchParams;
  const aba = ['caixa', 'faturamento', 'servicos', 'produtos'].includes(q.aba || '') ? q.aba! : 'visao';
  const p = period(q);
  const t = today(), y = +t.slice(0, 4);
  const cy = Number((q as { ano?: string }).ano) || y;
  const top4 = (l: { name: string; value: number; image: string }[]) => (l.length <= 5 ? l : [...l.slice(0, 4), { name: 'Outros', value: l.slice(4).reduce((n, x) => n + x.value, 0), image: l[4].image }]);
  const range = (a: string, b: string, pa: string, pb: string) => ({ cur: summary(a, b), prev: summary(pa, pb) });
  const day = range(t, t, addDays(t, -1), addDays(t, -1));
  const week = range(weekStart(t), t, addDays(weekStart(t), -7), addDays(t, -7));
  const month = range(monthStart(t), t, addMonths(t, -1), addDays(addMonths(t, -1), +t.slice(8) - 1));
  const year = range(`${y}-01-01`, t, `${y - 1}-01-01`, `${y - 1}${t.slice(4)}`);
  const cur = summary(p.from, p.to), prev = summary(...previous(p.from, p.to));
  const months = monthly(cy);
  const mIdx = +t.slice(5, 7) - 1;
  const methods = byMethod(p.from, p.to);
  const services = topItems('service', p.from, p.to).sort((a, b) => b.value - a.value), products = topItems('product', p.from, p.to).sort((a, b) => b.value - a.value);
  const cash = cashDay(t);
  const entries = all('SELECT e.*, EXISTS (SELECT 1 FROM cash_entries r WHERE r.reversal_of = e.id) reversed FROM cash_entries e WHERE date BETWEEN ? AND ? ORDER BY date DESC, time_min DESC, id DESC LIMIT ?', p.from, p.to, aba === 'caixa' ? 500 : 5);
  const goals = getSetting('finance');
  const m = summary(monthStart(t), monthEnd(t));
  const manage = can(u, 'finance.manage');
  const allMethods = all('SELECT name FROM payment_methods WHERE active=1 ORDER BY sort').map((x) => x.name as string);
  const newEntry = manage && (
    <Modal title="Registrar movimentação" className="btn gold wide" trigger={<><Plus size={16} />Registrar movimentação</>}>
      <Form action={cashAction} className="stack" reset>
        <div className="form-grid">
          <label className="f">Tipo<select name="kind"><option value="entrada">Entrada</option><option value="saida">Saída</option></select></label>
          <label className="f">Data<input type="date" name="date" defaultValue={t} max={t} required /></label>
          <label className="f">Valor (R$)<input name="amount" inputMode="decimal" required /></label>
          <label className="f">Forma<select name="method">{allMethods.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label className="f">Categoria<input name="category" placeholder="Aluguel, fornecedor, troco…" /></label>
          <label className="f">Descrição<input name="description" required /></label>
        </div>
        <p className="muted" style={{ fontSize: 12 }}>Vendas de atendimentos entram no caixa sozinhas; não lance de novo.</p>
        <Submit>Registrar</Submit>
      </Form>
    </Modal>
  );
  const CashTable = (
    <div className="tw"><table><thead><tr><th>{aba === 'caixa' ? 'Data/hora' : 'Horário'}</th><th>Descrição</th>{aba === 'caixa' && <th>Origem</th>}<th>Forma de pagamento</th><th>Valor</th><th>Status</th>{aba === 'caixa' && manage && <th>Ação</th>}</tr></thead>
      <tbody>{entries.map((e) => <tr key={e.id}><td>{e.date === t ? hhmm(e.time_min) : `${fmtDate(e.date)} ${hhmm(e.time_min)}`}</td><td>{e.attendance_id ? <Link href={`/painel/atendimentos/${e.attendance_id}`}>{e.description}</Link> : e.description}</td>{aba === 'caixa' && <td className="muted">{e.origin}</td>}<td>{e.method_name || '—'}</td><td>{brl(e.amount_cents)}</td><td><Badge tone={e.kind === 'entrada' ? 'green' : 'red'}>{e.kind === 'entrada' ? 'Entrada' : 'Saída'}</Badge></td>{aba === 'caixa' && manage && <td>{e.reversed ? <Badge>Estornado</Badge> : e.origin === 'manual' ? <Modal title={`Estornar: ${e.description}`} className="btn sm" trigger="Estornar"><Form action={reverseCashAction} className="stack"><input type="hidden" name="id" value={e.id} /><p className="muted">Cria um lançamento inverso de {brl(e.amount_cents)} com a data de hoje. O original continua no histórico.</p><label className="f">Motivo<input name="reason" required minLength={3} /></label><Submit className="btn red" confirm="Confirmar o estorno deste lançamento?">Estornar lançamento</Submit></Form></Modal> : e.attendance_id ? <Link className="muted" href={`/painel/atendimentos/${e.attendance_id}`}>pelo atendimento</Link> : '—'}</td>}</tr>)}</tbody>
    </table>{!entries.length && <Empty>Sem movimentações no período.</Empty>}</div>
  );
  const goal = (label: string, v: number, g: number, money: boolean) => (
    <li style={{ display: 'grid', gridTemplateColumns: '110px 1fr 40px', gap: 10, alignItems: 'center', padding: '7px 0', fontSize: 12 }}>
      <span>{label}</span><div><span>{money ? brl(v) : v} / {g ? (money ? brl(g) : g) : 'sem meta'}</span><div className="track" style={{ marginTop: 5 }}><div style={{ width: `${Math.min(100, pct(v, g))}%` }} /></div></div><b className="gold-t">{g ? `${pct(v, g)}%` : '—'}</b>
    </li>
  );
  return (
    <main className="main pg-fin">
      <Top icon={<BarChart3 />} title="Financeiro" sub="Controle hoje, cresça sempre." quote={'Disciplina\ngera resultado.'} />
      <div className="row between" style={{ marginBottom: 14 }}>
        <Tabs active={aba} items={[['visao', 'Visão geral'], ['caixa', 'Caixa'], ['faturamento', 'Faturamento'], ['servicos', 'Serviços'], ['produtos', 'Produtos']].map(([key, label]) => ({ key, label, href: qs(q as any, { aba: key }) }))} />
        <PeriodPicker p={p} keep={{ aba }} />
      </div>
      {aba === 'visao' && (
        <div className="stack">
          <div className="grid g4">
            <Kpi icon={<PiggyBank />} label="Faturamento hoje" value={brl(day.cur.revenue)} foot={<Trend cur={day.cur.revenue} prev={day.prev.revenue} label="vs. ontem" />} />
            <Kpi icon={<BarChart3 />} label="Faturamento esta semana" value={brl(week.cur.revenue)} foot={<Trend cur={week.cur.revenue} prev={week.prev.revenue} label="vs. semana anterior" />} />
            <Kpi icon={<CalendarDays />} label="Faturamento este mês" value={brl(month.cur.revenue)} foot={<Trend cur={month.cur.revenue} prev={month.prev.revenue} label="vs. mês anterior" />} />
            <Kpi icon={<TrendingUp />} label="Faturamento no ano" value={brl(year.cur.revenue)} foot={<Trend cur={year.cur.revenue} prev={year.prev.revenue} label={`vs. mesmo período ${y - 1}`} />} />
          </div>
          <div className="grid fin-r1">
            <Card icon={<BarChart3 />} title="Faturamento" action={<span style={{ width: 106 }}><Select param="ano" label="Ano" value={String(cy)} options={[[String(y), 'Este ano'], [String(y - 1), String(y - 1)]]} /></span>}><Bars compact height={112} highlight={cy === y ? mIdx : undefined} data={months.map((x) => ({ label: MON[x.month], value: x.value, tip: `${MON[x.month]}/${cy}` }))} /></Card>
            <Card icon={<CreditCard />} title="Ticket médio"><strong style={{ fontSize: 24 }}>{brl(cur.ticket)}</strong><br /><Trend cur={cur.ticket} prev={prev.ticket} label="vs. anterior" /><Spark values={months.slice(0, mIdx + 1).map((x) => (x.count ? x.value / x.count : 0))} /></Card>
            <Card icon={<Users />} title="Atendimentos"><strong style={{ fontSize: 24 }}>{cur.count}</strong><br /><Trend cur={cur.count} prev={prev.count} label="vs. anterior" /><Spark values={months.slice(0, mIdx + 1).map((x) => x.count)} /></Card>
          </div>
          <div className="grid fin-r2">
            <Card icon={<CreditCard />} title="Formas de pagamento"><Donut size={135} money colors={['#f0b575', '#d9a46c', '#b08a65', '#8b8e96', '#55565c']} data={methods.map((x) => ({ name: x.name, value: x.value }))} center={brl(cur.revenue).replace(/,\d\d$/, '')} sub="no período" /></Card>
            <Card icon={<Scissors />} title="Faturamento por serviços" action={<More href={qs(q as any, { aba: 'servicos' })} />}><Meters money pctFirst rows={top4(services)} /></Card>
            <Card icon={<Package />} title="Faturamento por produtos" action={<More href={qs(q as any, { aba: 'produtos' })} />}><Meters money pctFirst rows={top4(products)} /></Card>
          </div>
          <div className="grid fin-r3">
            <Card icon={<ReceiptText />} title="Últimas movimentações do caixa" action={<More href={qs(q as any, { aba: 'caixa' })}>Ver todas</More>}>{CashTable}</Card>
            <Card icon={<Wallet />} title="Resumo do caixa (hoje)">
              <div className="line-i" style={{ border: 0 }}><span>Saldo inicial</span><span>{brl(cash.opening)}</span></div>
              <div className="line-i" style={{ border: 0 }}><span>Entradas</span><span className="green-t">{brl(cash.inc)}</span></div>
              <div className="line-i" style={{ border: 0 }}><span>Saídas</span><span className="red-t">{brl(cash.out)}</span></div>
              <div className="total" style={{ marginBottom: 12 }}><span>Saldo atual</span><b>{brl(cash.balance)}</b></div>
              {newEntry}
            </Card>
            <Card icon={<Target />} title="Metas" action={manage && <Modal title="Metas mensais" className="btn sm" trigger="Editar"><Form action={saveGoals} className="stack">
              <label className="f">Faturamento (R$)<input name="revenue" defaultValue={moneyInput(goals.goalRevenue)} /></label><label className="f">Atendimentos<input name="attendances" type="number" min={0} defaultValue={goals.goalAttendances} /></label><label className="f">Venda de produtos (R$)<input name="products" defaultValue={moneyInput(goals.goalProducts)} /></label><Submit>Salvar metas</Submit></Form></Modal>}>
              <ul>{goal('Faturamento', m.revenue, goals.goalRevenue, true)}{goal('Atendimentos', m.count, goals.goalAttendances, false)}{goal('Venda de produtos', m.products, goals.goalProducts, true)}</ul>
              <p className="note" style={{ marginTop: 10, justifyContent: 'center' }}>“Disciplina hoje, resultado sempre.”</p>
            </Card>
          </div>
        </div>
      )}
      {aba === 'caixa' && (
        <div className="stack">
          <div className="grid g4"><Kpi icon={<Wallet />} label="Saldo inicial de hoje" value={brl(cash.opening)} /><Kpi icon={<TrendingUp />} label="Entradas hoje" value={brl(cash.inc)} /><Kpi icon={<ReceiptText />} label="Saídas hoje" value={brl(cash.out)} /><Kpi icon={<PiggyBank />} label="Saldo atual" value={brl(cash.balance)} /></div>
          <Card title={`Histórico do caixa • ${p.label}`} action={<><a className="btn" href={`/api/export?tipo=caixa&de=${p.from}&ate=${p.to}`}><Download size={15} />CSV</a>{newEntry}</>}>{CashTable}</Card>
        </div>
      )}
      {aba === 'faturamento' && (
        <div className="stack">
          <div className="grid g4"><Kpi icon={<BarChart3 />} label="Faturamento (vendas)" value={brl(cur.revenue)} foot={`${cur.count} atendimento(s)`} /><Kpi icon={<Scissors />} label="Serviços" value={brl(cur.services)} /><Kpi icon={<Package />} label="Produtos" value={brl(cur.products)} /><Kpi icon={<Wallet />} label="Lançamentos manuais" value={brl(cur.manualIn - cur.manualOut)} foot={`+${brl(cur.manualIn)} / -${brl(cur.manualOut)} (fora do faturamento)`} /></div>
          <Card title="Comparação com o período anterior"><div className="line-i"><span>Faturamento</span><span>{brl(prev.revenue)} → <b>{brl(cur.revenue)}</b></span></div><div className="line-i"><span>Descontos concedidos</span><span>{brl(cur.discounts)}</span></div><div className="line-i"><span>Ticket médio</span><span>{brl(prev.ticket)} → <b>{brl(cur.ticket)}</b></span></div><p style={{ marginTop: 12 }}><a className="btn" href={`/api/export?tipo=faturamento&de=${p.from}&ate=${p.to}`}><Download size={15} />Exportar atendimentos</a></p></Card>
        </div>
      )}
      {(aba === 'servicos' || aba === 'produtos') && (
        <Card title={`Faturamento por ${aba === 'servicos' ? 'serviço' : 'produto'} • ${p.label}`} action={<a className="btn" href={`/api/export?tipo=${aba}&de=${p.from}&ate=${p.to}`}><Download size={15} />CSV</a>}>
          <table><thead><tr><th>Nome</th><th>Quantidade</th><th className="num">Faturamento</th>{aba === 'produtos' && <th className="num">Lucro bruto</th>}</tr></thead>
            <tbody>{(aba === 'servicos' ? services : products).map((r) => <tr key={r.id}><td>{r.name}</td><td>{r.qty}</td><td className="num">{brl(r.value)}</td>{aba === 'produtos' && <td className="num">{brl(r.value - r.cost)}</td>}</tr>)}</tbody></table>
          {!(aba === 'servicos' ? services : products).length && <Empty>Sem vendas no período.</Empty>}
        </Card>
      )}
    </main>
  );
}
