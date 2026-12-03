import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Crown, MessageSquare, AlignLeft, ArrowLeft, AtSign, Cake, CalendarDays, CircleDollarSign, Clock, ExternalLink, MapPin, MoreHorizontal, Pencil, Phone, Plus, RefreshCw, Scissors, BarChart3, Star, TrendingUp, UserRound, Users, X } from '@/components/icons';
import { accessCode, archiveClient, editTag, markReplied, restoreClient, saveNotes } from '@/app/actions/admin';
import { CopyButton, Form, Menu, Modal, Select, Submit } from '@/components/client';
import { CodeBox } from '@/components/painel/code-box';
import { ClientForm } from '@/components/painel/client-form';
import { WaButton } from '@/components/painel/common';
import { SearchBar } from '@/components/painel/sidebar';
import { UserArea } from '@/components/painel/top';
import { Badge, Card, Empty, Kpi, StatusBadge, WhatsIcon } from '@/components/ui';
import { can, staff } from '@/lib/auth';
import { all, one } from '@/lib/db';
import { addMonths, brl, diffDays, firstName, fmtDate, fmtDM, fmtPhone, fmtStamp, initials, today } from '@/lib/format';
import { clientById } from '@/lib/services/clients';
import { clubStatus } from '@/lib/services/sales';
import { KINDS } from '@/lib/services/messages';
import { getSetting } from '@/lib/settings';

export default async function Ficha({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ todos?: string; meses?: string }> }) {
  const u = await staff('clients.view');
  const c = clientById(Number((await params).id) || 0);
  if (!c) notFound();
  const q = await searchParams;
  const history = all(`SELECT a.id, a.date, a.total_cents, a.status, b.name barber, (SELECT group_concat(name, ' + ') FROM attendance_items i WHERE i.attendance_id=a.id) items,
    (SELECT group_concat(method_name, ', ') FROM payments p WHERE p.attendance_id=a.id) methods FROM attendances a JOIN barbers b ON b.id=a.barber_id WHERE a.client_id=? ORDER BY a.date DESC, a.id DESC`, c.id);
  const shown = q.todos ? history : history.slice(0, 7);
  const months = [3, 6, 12].includes(Number(q.meses)) ? Number(q.meses) : 12;
  const since = addMonths(today(), -(months - 1));
  const inRange = history.filter((h) => h.status === 'concluido' && h.date >= since);
  const referrer = c.referred_by_id ? one('SELECT name FROM clients WHERE id=?', c.referred_by_id)?.name : c.referral_note;
  const contact = one('SELECT created_at FROM contacts WHERE client_id=? ORDER BY created_at DESC LIMIT 1', c.id);
  const tags = c.tags.split(',').map((t) => t.trim()).filter(Boolean);
  const cfg = getSetting('recovery');
  const late = c.daysLeft !== null && c.daysLeft < 0 ? -c.daysLeft : 0;
  const tone = c.status === 'em_risco' || c.status === 'inativo' ? 'bad' : c.status === 'proximo' ? 'warn' : c.frequency ? 'ok' : '';
  const head = !c.frequency ? (c.status === 'inativo' ? 'Inativo' : 'Ainda sem dados de frequência') : tone === 'bad' ? 'Precisa ser recuperado' : tone === 'warn' ? 'Perto do retorno' : 'Dentro da frequência';
  const explain = !c.frequency ? `A frequência é estimada após ${cfg.minVisits} visitas em datas diferentes.` : tone === 'bad' ? `Estimativa: passou da frequência média de ${c.frequency} dias (${late} dias de atraso).` : tone === 'warn' ? `Estimativa: retorno próximo da média de ${c.frequency} dias.` : `Estimativa: está dentro da frequência média de ${c.frequency} dias.`;
  const canEdit = can(u, 'clients.manage');
  const manage = canEdit && !!c.active;
  const club = clubStatus(c.id);
  const contacts = all('SELECT * FROM contacts WHERE client_id = ? ORDER BY created_at DESC, id DESC LIMIT 30', c.id);
  const ledger = all('SELECT * FROM club_ledger WHERE client_id = ? ORDER BY id DESC LIMIT 8', c.id);
  const canMark = can(u, 'messages.manage', 'recovery.view');
  const unit = getSetting('club').unit;
  return (
    <main className="main pg-ficha">
      <div className="topline"><SearchBar /><span className="who"><UserArea full /></span></div>
      <div className="row between" style={{ marginBottom: 14 }}>
        <h1 className="row" style={{ fontSize: 22 }}><Link href="/painel/clientes" aria-label="Voltar"><ArrowLeft /></Link>Clientes</h1>
        {manage && <div className="row">
          <Modal title="Editar cliente" trigger={<><Pencil size={15} />Editar cliente</>}><ClientForm c={c} /></Modal>
          <Menu className="icon-btn boxed" trigger={<MoreHorizontal size={17} />}>
            <Modal title="Acesso do cliente ao site" className="" trigger="Gerar código de acesso">
              <p className="muted" style={{ marginBottom: 12 }}>Envie o código somente para o WhatsApp deste cliente ({fmtPhone(c.phone)}). Vale 48 horas e serve para criar a conta (/ativar) ou trocar a senha esquecida (/recuperar).</p>
              <CodeBox action={accessCode} fields={{ id: c.id }} label="Gerar novo código" phone={c.phone} message={`Oi, ${firstName(c.name)}! Seu código de acesso ao site da ${getSetting('shop').name} é {codigo}. Ele vale por 48 horas.`} />
            </Modal>
            <Link href={`/painel/club?cliente=${c.id}`}>Molinari's Club ({club.balance})</Link>
            <Form action={archiveClient} quiet><input type="hidden" name="id" value={c.id} /><Submit className="" confirm="Arquivar este cliente? O histórico é preservado.">Arquivar cliente</Submit></Form>
          </Menu>
        </div>}
      </div>
      {!c.active && <div className="msg err row between" style={{ marginBottom: 12 }}><span>Cliente arquivado: o histórico está preservado e ele não aparece em listas nem em agendamentos.</span>{canEdit && <Form action={restoreClient}><input type="hidden" name="id" value={c.id} /><Submit>Reativar cliente</Submit></Form>}</div>}
      <div className="grid cols-side" style={{ gridTemplateColumns: undefined }}>
        <div className="stack">
          <section className="card stack">
            <div className="profile">
              {c.photo ? <img className="portrait" src={c.photo} alt={`Foto de ${c.name}`} /> : <div className="portrait">{initials(c.name)}</div>}
              <div className="stack">
                <div className="row between" style={{ alignItems: 'flex-start' }}>
                  <div><h2>{c.name}</h2><p style={{ marginTop: 6, fontSize: 15 }} className="muted">Cliente desde {fmtDate(c.first || c.created_at)}</p></div>
                  <WaButton id={c.id} kind="livre" className="btn solid-green">WHATSAPP</WaButton>
                </div>
                <div className="row">{c.visits >= 5 && <Badge tone="amber"><Star size={12} />Cliente frequente</Badge>}{c.source && <Badge><Users size={12} />{c.source}</Badge>}{club.level && club.earned > 0 && <Badge tone="amber">{club.level.name}</Badge>}</div>
                <div className="grid g3 boxes" style={{ gridTemplateColumns: 'repeat(3,minmax(0,1fr))' }}>
                  <div className="box" style={{ padding: 16 }}><Scissors className="gold-t" style={{ margin: '0 auto 8px' }} /><strong style={{ fontSize: 22 }}>{c.visits}</strong><small>ATENDIMENTOS</small></div>
                  <div className="box" style={{ padding: 16 }}><CircleDollarSign className="gold-t" style={{ margin: '0 auto 8px' }} /><strong style={{ fontSize: 22 }}>{brl(c.spent).replace(',00', '')}</strong><small>TOTAL GASTO</small></div>
                  <div className="box" style={{ padding: 16 }}><BarChart3 className="gold-t" style={{ margin: '0 auto 8px' }} /><strong style={{ fontSize: 22 }}>{c.frequency ? `${c.frequency} DIAS` : '—'}</strong><small>FREQUÊNCIA</small></div>
                </div>
              </div>
            </div>
            <div className="grid g2">
              <Kpi valueFirst={false} icon={<CalendarDays />} label="Último corte" value={fmtDate(c.last)} foot={c.daysSince !== null ? `Há ${c.daysSince} dias` : 'Sem visitas'} />
              <Kpi icon={<CalendarDays />} label="Próximo retorno estimado" value={c.nextReturn ? fmtDate(c.nextReturn) : 'sem dados'} foot={c.daysLeft === null ? 'Histórico insuficiente' : late ? <span className="red-t">Atrasado há {late} dias</span> : `Em ${c.daysLeft} dias`} />
            </div>
            <div className={`status-box ${tone}`}>
              <i />
              <div className="grow"><h3>{head}</h3><p>{explain}</p>{tone === 'bad' && <p>Último contato: <b>{contact ? fmtStamp(contact.created_at) : 'Nunca'}</b></p>}</div>
              {(tone === 'bad' || tone === 'warn') && can(u, 'recovery.view') && <WaButton id={c.id} kind="recuperacao" className="btn gold">CHAMAR NO WHATSAPP</WaButton>}
            </div>
            <div>
              <h3 className="row" style={{ fontSize: 13, marginBottom: 10 }}><AlignLeft size={17} className="gold-t" />Preferências e observações</h3>
              {manage ? <Form action={saveNotes} className="stack notes"><input type="hidden" name="id" value={c.id} /><textarea className="quote-box" name="notes" defaultValue={c.notes} placeholder="Ex.: prefere degradê baixo." aria-label="Observações" style={{ minHeight: 56 }} /><div className="row end"><Submit className="btn sm">Salvar observações</Submit></div></Form> : <p className="quote-box">{c.notes || 'Nenhuma observação.'}</p>}
              <div className="tags" style={{ marginTop: 12 }}>
                {tags.map((t) => <span key={t}>{t}{manage && <Form action={editTag} quiet><input type="hidden" name="id" value={c.id} /><input type="hidden" name="remove" value={t} /><Submit className="" title={`Remover tag ${t}`}><X size={11} /></Submit></Form>}</span>)}
                {manage && <Modal title="Adicionar tag" className="btn sm" trigger={<><Plus size={13} />Adicionar tag</>}><Form action={editTag} reset className="stack"><input type="hidden" name="id" value={c.id} /><input name="tag" required maxLength={30} aria-label="Tag" /><Submit>Adicionar</Submit></Form></Modal>}
              </div>
            </div>
          </section>
          <Card icon={<TrendingUp />} title="Estatísticas do cliente" action={<span style={{ width: 160 }}><Select param="meses" label="Período" value={String(months)} options={[['12', 'Últimos 12 meses'], ['6', 'Últimos 6 meses'], ['3', 'Últimos 3 meses']]} /></span>}>
            <div className="grid g4">
              <div className="box row"><CalendarDays className="gold-t" /><span><small className="muted">Frequência média</small><br /><b>{c.frequency ? `${c.frequency} dias` : 'sem dados'}</b></span></div>
              <div className="box row"><CircleDollarSign className="gold-t" /><span><small className="muted">Ticket médio</small><br /><b>{brl(inRange.length ? Math.round(inRange.reduce((s, h) => s + h.total_cents, 0) / inRange.length) : 0)}</b></span></div>
              <div className="box row"><TrendingUp className="gold-t" /><span><small className="muted">Maior gasto</small><br /><b>{brl(Math.max(0, ...inRange.map((h) => h.total_cents)))}</b></span></div>
              <div className="box row"><RefreshCw className="gold-t" /><span><small className="muted">Visitas no período</small><br /><b>{inRange.length}</b></span></div>
            </div>
          </Card>
        </div>
        <div className="stack">
          <Card icon={<Clock />} title="Histórico de atendimentos" action={history.length > 7 && <Link className="more gold-t" href={q.todos ? '?' : '?todos=1'}>{q.todos ? 'Ver menos' : 'Ver todos →'}</Link>}>
            <div className="tw"><table><thead><tr><th>Data</th><th>Serviço</th><th>Valor</th><th>Barbeiro</th><th /></tr></thead>
              <tbody>{shown.map((h) => <tr key={h.id} title={h.methods}><td>{fmtDate(h.date)}</td><td>{h.items}{h.status === 'estornado' && <> <StatusBadge status="estornado" /></>}</td><td>{brl(h.total_cents)}</td><td>{h.barber}</td><td><Link href={`/painel/atendimentos/${h.id}`} aria-label="Abrir atendimento">⋮</Link></td></tr>)}</tbody></table></div>
            {!history.length && <Empty>Nenhum atendimento registrado.</Empty>}
          </Card>
          <Card icon={<UserRound />} title="Informações do cliente" action={manage && <Modal title="Editar cliente" className="btn sm line" trigger="Editar"><ClientForm c={c} /></Modal>}>
            <dl className="dl">
              <dt><Phone />WhatsApp</dt><dd>{fmtPhone(c.phone)}<CopyButton text={fmtPhone(c.phone)} /></dd>
              <dt><Cake />Aniversário</dt><dd>{c.birthday ? fmtDM(c.birthday) : '—'}</dd>
              <dt><AtSign />Instagram</dt><dd>{c.instagram ? <><span>@{c.instagram}</span><a href={`https://instagram.com/${c.instagram}`} target="_blank" rel="noreferrer" aria-label="Abrir Instagram"><ExternalLink size={14} /></a></> : '—'}</dd>
              <dt><MapPin />Origem</dt><dd>{c.source || '—'}</dd>
              <dt><Users />Indicado por</dt><dd>{referrer || '—'}</dd>
            </dl>
          </Card>
          {!!c.active && <div className="grid g2">
            <Link className="btn gold" style={{ minHeight: 55 }} href={`/painel/agenda/novo?c=${c.id}`}><CalendarDays size={18} />NOVO AGENDAMENTO</Link>
            <Menu className="btn" label="Mais ações" trigger={<span style={{ padding: 10 }}>MAIS AÇÕES ▾</span>}>
              {can(u, 'attendance.manage') && <Link href={`/painel/atendimentos/novo?cliente=${c.id}`}>Novo atendimento</Link>}
              <WaButton id={c.id} kind="pos" className="">Pós-atendimento</WaButton><WaButton id={c.id} kind="aniversario" className="">Parabenizar</WaButton>
              <Link href={`/painel/ia?cliente=${c.id}`}>Sugerir mensagem com IA</Link>
            </Menu>
          </div>}
          <Card icon={<MessageSquare />} title="Histórico de contato" sub="Mensagens abertas pelo sistema. A resposta é marcada pela equipe.">
            <ul className="list contacts-l">{contacts.slice(0, 6).map((k) => <li key={k.id}><span className="grow clip" title={k.body}>{KINDS[k.kind] || k.kind} • {fmtStamp(k.created_at)}<small>{k.body.replace(/\s+/g, ' ')}</small></span>
              {canMark ? <Form action={markReplied} quiet><input type="hidden" name="id" value={k.id} /><Submit className={`badge ${k.replied ? 'green' : ''}`} title="Alternar resposta">{k.replied ? 'Respondida' : 'Sem resposta'}</Submit></Form> : <Badge tone={k.replied ? 'green' : ''}>{k.replied ? 'Respondida' : 'Sem resposta'}</Badge>}</li>)}</ul>
            {!contacts.length && <Empty>Nenhum contato registrado.</Empty>}
            {contacts.length > 6 && <details className="more-opts"><summary>Ver mais {contacts.length - 6}</summary><ul className="list">{contacts.slice(6).map((k) => <li key={k.id}><span className="grow clip" title={k.body}>{KINDS[k.kind] || k.kind} • {fmtStamp(k.created_at)}<small>{k.body.replace(/\s+/g, ' ')}</small></span></li>)}</ul></details>}
          </Card>
          <Card icon={<Crown />} title="Molinari's Club" sub={`Saldo: ${club.balance} ${unit}${club.level ? ` • nível ${club.level.name}` : ''}`} action={can(u, 'club.redeem', 'club.manage') && <Link className="btn sm" href={`/painel/club?cliente=${c.id}`}>Abrir no Club</Link>}>
            <ul className="list">{ledger.map((e) => <li key={e.id}><span className="grow">{e.description || e.kind}<small>{fmtStamp(e.created_at)}</small></span><b className={e.points > 0 ? 'green-t' : 'red-t'}>{e.points > 0 ? '+' : ''}{e.points}</b></li>)}</ul>
            {!ledger.length && <Empty>Sem movimentações no Club.</Empty>}
          </Card>
        </div>
      </div>
    </main>
  );
}
