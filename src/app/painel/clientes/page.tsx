import Link from 'next/link';
import { CalendarDays, ChevronRight, Crown, Filter, Instagram, MapPin, MessageSquare, MoreHorizontal, Pencil, Phone, Plus, Search, Users } from '@/components/icons';
import { restoreClient, saveNotes } from '@/app/actions/admin';
import { Form, Menu, Modal, SelectAll, Submit } from '@/components/client';
import { Bulk } from '@/components/painel/bulk';
import { ClientForm } from '@/components/painel/client-form';
import { Pager, qs, wa, WaButton } from '@/components/painel/common';
import { Top } from '@/components/painel/top';
import { Avatar, Badge, Empty, Tabs, WhatsIcon } from '@/components/ui';
import { can, staff } from '@/lib/auth';
import { templateFor } from '@/lib/services/messages';
import { all } from '@/lib/db';
import { brl, fmtDate, fmtPhone, SOURCES } from '@/lib/format';
import { CLIENT_STATUS, clientList, clientStats, type ClientStats } from '@/lib/services/clients';

type Q = { aba?: string; q?: string; status?: string; origem?: string; freq?: string; tag?: string; ordem?: string; pagina?: string; por?: string; id?: string; hist?: string };
export const freqText = (c: ClientStats) => (c.frequency ? `${c.frequency} dias` : 'sem dados');

export default async function Clientes({ searchParams }: { searchParams: Promise<Q> }) {
  const u = await staff('clients.view');
  const q = await searchParams;
  const aba = q.aba || 'todos';
  const everyone = clientStats();
  const list = clientList(q, everyone);
  const order = q.ordem || 'nome';
  const short = (s: ClientStats['status']) => (s === 'proximo' ? 'ativo' : s);
  const per = [10, 12, 25, 50].includes(Number(q.por)) ? Number(q.por) : 12;
  const pages = Math.max(1, Math.ceil(list.length / per));
  const page = Math.min(pages, Math.max(1, Number(q.pagina) || 1));
  const rows = list.slice((page - 1) * per, page * per);
  const sel = (aba === 'arquivados' ? list : everyone).find((c) => c.id === Number(q.id)) ?? rows[0];
  const base = q as Record<string, string>;
  const hist = q.hist || 'cortes';
  const items = sel ? all(`SELECT a.date, a.total_cents, a.id, b.name barber, i.kind, i.name, i.qty, i.net_cents FROM attendances a JOIN barbers b ON b.id=a.barber_id JOIN attendance_items i ON i.attendance_id=a.id
    WHERE a.client_id = ? AND a.status='concluido' ORDER BY a.date DESC, a.id DESC`, sel.id) : [];
  const pays = sel ? all("SELECT a.date, p.method_name, p.amount_cents FROM payments p JOIN attendances a ON a.id=p.attendance_id WHERE a.client_id=? AND a.status='concluido' ORDER BY a.date DESC LIMIT 5", sel.id) : [];
  const referrer = sel?.referred_by_id ? everyone.find((c) => c.id === sel.referred_by_id)?.name : sel?.referral_note;
  const member = sel && all("SELECT 1 FROM club_ledger WHERE client_id = ? LIMIT 1", sel.id).length > 0;
  return (
    <main className="main pg-crm">
      <Top icon={<Users />} title="Clientes / CRM" sub="Relacionamento que gera resultado." quote={'Disciplina\ngera resultado.'} />
      <div className="row" style={{ marginBottom: 16 }}>
        <Tabs active={aba} items={[['todos', 'Todos os clientes'], ['aniversariantes', 'Aniversariantes'], ['recuperar', 'Para recuperar'], ['novos', 'Novos clientes'], ['arquivados', 'Arquivados']].map(([key, label]) => ({ key, label, href: qs({ aba: key }, {}) }))} />
        <form className="searchbar" role="search" style={{ minWidth: 220 }}><Search size={17} /><input name="q" defaultValue={q.q} placeholder="Buscar cliente (nome, telefone ou @)" aria-label="Buscar cliente" /><input type="hidden" name="aba" value={aba} /></form>
        <Modal title="Filtros" className="btn" trigger={<><Filter size={16} />Filtros</>}>
          <form className="stack">
            <input type="hidden" name="aba" value={aba} /><input type="hidden" name="q" value={q.q || ''} />
            <div className="form-grid">
              <label className="f">Status<select name="status" defaultValue={q.status || ''}><option value="">Todos</option>{Object.entries(CLIENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label className="f">Origem<select name="origem" defaultValue={q.origem || ''}><option value="">Todas</option>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></label>
              <label className="f">Frequência<select name="freq" defaultValue={q.freq || ''}><option value="">Todas</option><option value="15">Até 15 dias</option><option value="30">16 a 30 dias</option><option value="mais">Mais de 30 dias</option><option value="sem">Sem dados suficientes</option></select></label>
              <label className="f">Tag<input name="tag" defaultValue={q.tag} /></label>
              <label className="f">Ordenar por<select name="ordem" defaultValue={order}><option value="nome">Nome</option><option value="gasto">Maior gasto</option><option value="ultimo">Visita mais recente</option><option value="freq">Frequência</option><option value="cadastro">Ordem de cadastro</option></select></label>
            </div>
            <div className="row end"><Link className="btn" href="/painel/clientes">Limpar</Link><button className="btn gold">Aplicar</button></div>
          </form>
        </Modal>
        {can(u, 'clients.manage') && <Modal title="Novo cliente" className="btn gold" trigger={<><Plus size={18} />Novo cliente</>}><ClientForm /></Modal>}
      </div>
      <div className="grid cols-side" style={{ gridTemplateColumns: undefined }}>
        <section className="card">
          <div className="row between" style={{ margin: '2px 8px 12px' }}><h2 style={{ fontSize: 18 }}>{list.length} cliente{list.length === 1 ? '' : 's'}</h2><a className="btn sm" href={`/api/export${qs({ tipo: 'clientes', aba: q.aba, q: q.q, status: q.status, origem: q.origem, freq: q.freq, tag: q.tag, ordem: q.ordem }, {})}`}>Exportar CSV</a><span className="grow" /><span className="bulkbar row"><Bulk kind="livre" body={templateFor('livre')} label="Mensagem aos selecionados" names={Object.fromEntries(rows.map((c) => [c.id, c.name]))} /></span></div>
          <div className="tw"><table>
            <thead><tr><th className="check-col"><SelectAll name="sel" /></th><th><Link href={qs(base, { ordem: 'nome' })}>Nome ⇅</Link></th><th>Telefone</th><th><Link href={qs(base, { ordem: 'ultimo' })}>Último corte</Link></th><th><Link href={qs(base, { ordem: 'freq' })}>Frequência</Link></th><th><Link href={qs(base, { ordem: 'gasto' })}>Gasto total</Link></th><th>Status</th><th /></tr></thead>
            <tbody>{rows.map((c) => (
              <tr key={c.id} className={c.id === sel?.id ? 'sel' : ''}>
                <td className="check-col"><input type="checkbox" name="sel" value={c.id} aria-label={`Selecionar ${c.name}`} /></td>
                <td><Link href={qs(base, { id: c.id })} scroll={false} className="person"><Avatar src={c.photo} name={c.name} size={36} /><b style={{ fontWeight: 500 }}>{c.name}</b></Link></td>
                <td className="muted">{fmtPhone(c.phone)}</td><td>{fmtDate(c.last)}</td><td>{freqText(c)}</td><td>{brl(c.spent)}</td>
                <td>{!c.active ? <Badge>● Arquivado</Badge> : <span title={CLIENT_STATUS[c.status]}><Badge tone={short(c.status)}>● {CLIENT_STATUS[short(c.status)]}</Badge></span>}</td>
                <td><Link href={`/painel/clientes/${c.id}`} aria-label={`Abrir ficha de ${c.name}`} className="icon-btn"><ChevronRight size={17} /></Link></td>
              </tr>
            ))}</tbody>
          </table></div>
          {!rows.length && <Empty>Nenhum cliente encontrado.</Empty>}
          <Pager page={page} pages={pages} per={per} perParam href={(p) => qs(base, { pagina: p, id: undefined })} />
        </section>
        {sel && (
          <aside className="card stack detail" style={{ gap: 9 }}>
            <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap', gap: 16 }}>
              <Avatar src={sel.photo} name={sel.name} size={96} />
              <div className="grow" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12 }}>
                <div className="row" style={{ paddingRight: 112 }}><b style={{ fontSize: 17 }}>{sel.name}</b><Badge tone={short(sel.status)}>● Cliente {CLIENT_STATUS[short(sel.status)].toLowerCase()}</Badge></div>
                <span className="row" style={{ flexWrap: 'nowrap', gap: 7 }}><Phone size={14} />{fmtPhone(sel.phone)}<a href={wa(sel.id, 'livre')} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="green-t"><WhatsIcon size={15} /></a>{sel.instagram && <><Instagram size={15} />@{sel.instagram}</>}</span>
                {sel.city && <span className="row"><MapPin size={14} />{sel.city}</span>}
                {member && <Link href={`/painel/club?cliente=${sel.id}`} className="row gold-t"><Crown size={14} />Membro Molinari's Club</Link>}
              </div>
              <div className="row detail-actions" style={{ flexWrap: 'nowrap', gap: 6 }}>
                {can(u, 'clients.manage') && <Modal title="Editar cliente" className="btn sm" trigger={<><Pencil size={13} />Editar</>}><ClientForm c={sel} /></Modal>}
                <Menu className="icon-btn boxed" trigger={<MoreHorizontal size={16} />}><Link href={`/painel/clientes/${sel.id}`}>Abrir ficha completa</Link></Menu>
              </div>
            </div>
            <div className="grid g4 boxes" style={{ gap: 9, gridTemplateColumns: 'repeat(4,minmax(0,1fr))' }}>
              <div className="box"><strong>{sel.visits}</strong><small>Cortes</small></div><div className="box"><strong>{brl(sel.spent)}</strong><small>Total gasto</small></div>
              <div className="box"><strong>{brl(sel.ticket)}</strong><small>Ticket médio</small></div><div className="box"><strong>{freqText(sel)}</strong><small>Frequência</small></div>
            </div>
            <div className="grid g3" style={{ gap: 6, gridTemplateColumns: 'repeat(3,minmax(0,1fr))' }}>
              <div className="box"><small>Último corte</small><strong>{fmtDate(sel.last)}</strong></div>
              <div className="box"><small>Próximo retorno estimado</small><strong className="gold-t">{sel.nextReturn ? fmtDate(sel.nextReturn) : 'sem dados'}</strong></div>
              <div className="box"><small>Origem</small><strong>{sel.source || '—'}</strong></div>
            </div>
            <div className="box"><small>Indicado por</small><strong>{referrer || '—'}</strong></div>
            <div className="box">
              <div className="row between"><b className="row" style={{ fontSize: 13 }}><MessageSquare size={16} />Observações</b>
                {can(u, 'clients.manage') && <Modal title="Observações" className="btn sm" trigger={sel.notes ? 'Editar' : 'Adicionar'}><Form action={saveNotes} className="stack"><input type="hidden" name="id" value={sel.id} /><textarea name="notes" defaultValue={sel.notes} aria-label="Observações" /><Submit>Salvar</Submit></Form></Modal>}
              </div>
              <p style={{ fontSize: 12, marginTop: 6, whiteSpace: 'pre-wrap' }} className={sel.notes ? '' : 'muted'}>{sel.notes || 'Nenhuma observação.'}</p>
            </div>
            <Tabs active={hist} items={[['cortes', 'Histórico de cortes'], ['produtos', 'Produtos'], ['pagamentos', 'Pagamentos']].map(([key, label]) => ({ key, label, href: qs(base, { hist: key, id: sel.id }) }))} />
            <div className="box tw" style={{ padding: 4 }}><table>
              {hist === 'pagamentos' ? <><thead><tr><th>Data</th><th>Forma</th><th>Valor</th></tr></thead><tbody>{pays.map((p, i) => <tr key={i}><td>{fmtDate(p.date)}</td><td>{p.method_name}</td><td>{brl(p.amount_cents)}</td></tr>)}</tbody></>
                : <><thead><tr><th>Data</th><th>{hist === 'produtos' ? 'Produto' : 'Serviço'}</th><th>Valor</th><th>Barbeiro</th></tr></thead><tbody>{items.filter((i) => i.kind === (hist === 'produtos' ? 'product' : 'service')).slice(0, 5).map((i, n) => <tr key={n}><td>{fmtDate(i.date)}</td><td>{i.name}{i.qty > 1 && ` x${i.qty}`}</td><td>{brl(i.net_cents)}</td><td>{i.barber}</td></tr>)}</tbody></>}
            </table>{!items.length && <Empty>Sem histórico ainda.</Empty>}<p style={{ textAlign: 'center', padding: 9 }}><Link className="gold-t" href={`/painel/clientes/${sel.id}`}>Ver histórico completo →</Link></p></div>
            {!sel.active ? <div className="row"><Badge>Cliente arquivado</Badge>{can(u, 'clients.manage') && <Form action={restoreClient}><input type="hidden" name="id" value={sel.id} /><Submit>Reativar cliente</Submit></Form>}</div> :
            <div className="grid" style={{ gridTemplateColumns: '1.3fr 1fr 1fr', gap: 8 }}>
              <WaButton id={sel.id} kind="livre">Chamar no WhatsApp</WaButton>
              <Link className="btn" href={`/painel/agenda/novo?c=${sel.id}`}><CalendarDays size={15} />Agendar</Link>
              <Menu className="btn" label="Mais ações" trigger={<><MoreHorizontal size={15} />Mais ações</>}>
                <Link href={`/painel/atendimentos/novo?cliente=${sel.id}`}>Novo atendimento</Link><WaButton id={sel.id} kind="recuperacao" className="">Mensagem de recuperação</WaButton>
              </Menu>
            </div>}
          </aside>
        )}
      </div>
    </main>
  );
}
