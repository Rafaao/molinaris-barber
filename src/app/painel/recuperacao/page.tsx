import Link from 'next/link';
import { CalendarDays, CheckCircle2, Clock, Download, MessageCircle, RefreshCw, History, Search, UserCheck } from '@/components/icons';
import { markReplied } from '@/app/actions/admin';
import { Form, Menu, SelectAll, Submit } from '@/components/client';
import { Bulk, QuickMessage } from '@/components/painel/bulk';
import { Pager, qs, WaButton } from '@/components/painel/common';
import { Top } from '@/components/painel/top';
import { Avatar, Badge, Card, Empty, Kpi, More, Tabs } from '@/components/ui';
import { staff } from '@/lib/auth';
import { all } from '@/lib/db';
import { addDays, fmtDate, fmtPhone, fmtStamp, today } from '@/lib/format';
import { clientStats, recovered, recoveryList, recoverySets } from '@/lib/services/clients';
import { recentContacts, templateFor } from '@/lib/services/messages';
import { getSetting } from '@/lib/settings';

export default async function Recuperacao({ searchParams }: { searchParams: Promise<{ aba?: string; q?: string; pagina?: string }> }) {
  await staff('recovery.view');
  const q = await searchParams;
  const cfg = getSetting('recovery');
  const everyone = clientStats();
  const sets = recoverySets(everyone);
  const soon = sets.proximos;
  const rec = recovered(addDays(today(), -29), today());
  const aba = q.aba && (q.aba in sets || q.aba === 'recuperados') ? q.aba : 'proximos';
  const meta: Record<string, [string, string]> = {
    proximos: ['Próximos do retorno', 'Clientes que estão perto da sua frequência média de retorno.'], passaram: ['Passaram da frequência', 'Estimativa: já passou o intervalo habitual entre visitas.'],
    d15: ['+ 15 dias', 'Mais de 15 dias além da data estimada.'], d30: ['+ 30 dias', 'Mais de 30 dias além da data estimada.'], recuperados: ['Clientes recuperados', `Voltaram nos últimos 30 dias depois de atrasar mais de ${cfg.lateDays} dias.`],
  };
  const list = aba === 'recuperados' ? [] : recoveryList(sets[aba as keyof typeof sets], q.q);
  const pages = Math.max(1, Math.ceil(list.length / 8));
  const page = Math.min(pages, Math.max(1, Number(q.pagina) || 1));
  const rows = list.slice((page - 1) * 8, page * 8);
  const last = new Map(all('SELECT client_id, MAX(created_at) at FROM contacts GROUP BY client_id').map((r) => [r.client_id, r.at as string]));
  const contacts = recentContacts(4);
  const noData = everyone.filter((c) => c.visits > 0 && c.frequency === null).length;
  const href = (k: string) => qs({ aba: k }, {});
  return (
    <main className="main pg-rec">
      <Top icon={<RefreshCw />} title="Recuperação de Clientes" sub="Mantenha seus clientes por perto. Disciplina gera resultado." quote={'Cliente que volta,\nvira história.'} />
      <div className="grid g5" style={{ marginBottom: 20 }}>
        <Kpi valueFirst href={href('proximos')} active={aba === 'proximos'} icon={<CalendarDays />} value={soon.length} label="Próximos do retorno" foot={`Em até ${cfg.soonDays} dias`} />
        <Kpi valueFirst href={href('passaram')} active={aba === 'passaram'} icon={<Clock />} tone="red" value={sets.passaram.length} label="Passaram da frequência" foot="Data estimada vencida" />
        <Kpi valueFirst href={href('d15')} active={aba === 'd15'} icon={<Clock />} value={sets.d15.length} label="+15 dias" foot="Sem retorno" />
        <Kpi valueFirst href={href('d30')} active={aba === 'd30'} icon={<Clock />} tone="red" value={sets.d30.length} label="+30 dias" foot="Sem retorno" />
        <Kpi valueFirst href={href('recuperados')} active={aba === 'recuperados'} icon={<CheckCircle2 />} tone="green" value={rec.length} label="Clientes recuperados" foot="Últimos 30 dias" />
      </div>
      <div className="grid cols-360" style={{ gridTemplateColumns: undefined }}>
        <div className="stack">
          <Tabs active={aba} items={Object.entries(meta).map(([key, [label]]) => ({ key, label, href: href(key) }))} />
          <section className="card">
            <div className="row between" style={{ marginBottom: 12 }}>
              <div title={noData ? `${noData} cliente(s) sem histórico suficiente não entram nas listas.` : undefined}><h2 style={{ fontSize: 18 }}>{meta[aba][0]} <span className="count">({aba === 'recuperados' ? rec.length : list.length})</span></h2><p className="muted" style={{ fontSize: 12.5, marginTop: 6 }}>{meta[aba][1]}</p></div>
              <div className="row">
                {aba !== 'recuperados' && <Menu label="Filtrar a lista" trigger={<Search size={17} />}><form style={{ padding: 6 }}><input type="hidden" name="aba" value={aba} /><input name="q" defaultValue={q.q} placeholder="Nome ou telefone" aria-label="Filtrar" /></form></Menu>}
                <a className="btn" href={`/api/export${qs({ tipo: 'recuperacao', aba, q: q.q }, {})}`}><Download size={15} />Exportar lista</a>
              </div>
            </div>
            {aba === 'recuperados' ? (
              <ul className="list">{rec.map((r) => <li key={r.id + r.date}><Avatar src={r.client.photo} name={r.client.name} /><Link className="grow" href={`/painel/clientes/${r.id}`}>{r.client.name}<small>Recuperado em {fmtDate(r.date)}</small></Link><Badge>Voltou após {r.after} dias</Badge></li>)}</ul>
            ) : (
              <div className="tw"><table>
                <thead><tr><th><SelectAll name="sel" /></th><th>Cliente</th><th>Último corte</th><th>Frequência</th><th>Próximo retorno</th><th>{aba === 'proximos' ? 'Dias restantes' : 'Atraso'}</th><th>Último contato</th><th>Ação</th></tr></thead>
                <tbody>{rows.map((c) => (
                  <tr key={c.id}>
                    <td><input type="checkbox" name="sel" value={c.id} aria-label={`Selecionar ${c.name}`} /></td>
                    <td><Link href={`/painel/clientes/${c.id}`} className="person"><Avatar src={c.photo} name={c.name} size={42} /><span>{c.name}<small>{fmtPhone(c.phone)}</small></span></Link></td>
                    <td>{fmtDate(c.last)}</td><td>{c.frequency} dias</td><td>{fmtDate(c.nextReturn)}</td>
                    <td><b className={c.daysLeft! < 0 ? 'red-t' : c.daysLeft! <= 10 ? 'gold-t' : ''}>{Math.abs(c.daysLeft!)} dia{Math.abs(c.daysLeft!) === 1 ? '' : 's'}</b></td>
                    <td className="muted">{last.has(c.id) ? fmtDate(last.get(c.id)) : '—'}</td>
                    <td><WaButton id={c.id} kind="recuperacao">Chamar</WaButton></td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
            {(aba === 'recuperados' ? !rec.length : !rows.length) && <Empty>Nenhum cliente nesta lista.</Empty>}
            {aba !== 'recuperados' && <div className="row between" style={{ marginTop: 14 }}><label className="c" style={{ marginLeft: 9, gap: 16 }}><SelectAll name="sel" />Selecionar todos</label><span className="bulk-wide"><Bulk kind="recuperacao" body={templateFor('recuperacao')} label="Enviar mensagem em massa" names={Object.fromEntries(rows.map((c) => [c.id, c.name]))} /></span><span className="grow" /><Pager page={page} pages={pages} href={(p) => qs(q as any, { pagina: p })} /></div>}
          </section>
        </div>
        <div className="stack">
          <Card icon={<MessageCircle />} title="Mensagem rápida" action={<More href="/painel/whatsapp?aba=modelos">Ver todas</More>}>
            <QuickMessage clients={everyone.map((c) => ({ id: c.id, name: c.name }))} items={[['recuperacao', 'Recuperação'], ['lembrete', 'Lembrete'], ['pos', 'Pós atendimento']].map(([kind, label]) => ({ kind, label, body: templateFor(kind).replace(/\{barbearia\}/g, getSetting('shop').name) }))} />
          </Card>
          <Card icon={<History />} title="Últimos contatos" action={<More href="/painel/whatsapp?aba=geral&todas=1" />}>
            <ul className="list">{contacts.map((k) => <li key={k.id}><Avatar src={k.photo} name={k.name} size={34} /><span className="grow">{k.name}<small>{fmtStamp(k.created_at)}</small></span>
              <Form action={markReplied} quiet><input type="hidden" name="id" value={k.id} /><Submit className={`badge ${k.replied ? 'green' : 'amber'}`} title="Alternar resposta">{k.replied ? 'Respondido' : 'Sem retorno'}</Submit></Form></li>)}</ul>
            {!contacts.length && <Empty>Nenhum contato registrado ainda.</Empty>}
          </Card>
          <Card icon={<UserCheck />} title="Clientes recuperados" action={<More href={href('recuperados')} />}>
            <ul className="list">{rec.slice(0, 3).map((r) => <li key={r.id + r.date}><Avatar src={r.client.photo} name={r.client.name} size={38} /><span className="grow">{r.client.name}<small>Recuperado em {fmtDate(r.date)}</small></span><Badge>Voltou após {r.after} dias</Badge></li>)}</ul>
            {!rec.length && <Empty>Ainda não há recuperações no período.</Empty>}
          </Card>
        </div>
      </div>
    </main>
  );
}
