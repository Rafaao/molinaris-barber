import Link from 'next/link';
import { Cake, CheckCircle2, Clock, FileText, Lightbulb, MessagesSquare, Plus, RefreshCw, Send, Users, Bell, CalendarCheck, Heart, Pencil, Search } from '@/components/icons';
import { deleteTemplate, markReplied, saveTemplate, toggleActive } from '@/app/actions/admin';
import { Form, Modal, Select, Submit } from '@/components/client';
import { qs, WaButton } from '@/components/painel/common';
import { QuickSend } from '@/components/painel/quick-send';
import { Top } from '@/components/painel/top';
import { Avatar, Card, Empty, Kpi, More, Tabs, Trend, WhatsIcon } from '@/components/ui';
import { staff } from '@/lib/auth';
import { all, one } from '@/lib/db';
import { addDays, fmtDate, fmtStamp, fmtDM, hhmm, nowLocal, pct, toUtcCompact, today } from '@/lib/format';
import { appointments } from '@/lib/services/booking';
import { KINDS, recentContacts, templates, VARIABLES, type Template } from '@/lib/services/messages';

const ICON: Record<string, typeof Bell> = { recuperacao: RefreshCw, aniversario: Cake, confirmacao: CalendarCheck, lembrete: Bell, pos: Heart, livre: FileText };
const ORDER = ['recuperacao', 'aniversario', 'confirmacao', 'lembrete', 'pos', 'livre'];
const when = (iso: string) => { const [d, h] = fmtStamp(iso).split(' - '); return d === fmtDate(today()) ? h : d === fmtDate(addDays(today(), -1)) ? 'Ontem' : d.slice(0, 5); };
const TemplateForm = ({ t }: { t?: Template }) => (
  <Form action={saveTemplate} className="stack" reset={!t}><input type="hidden" name="id" value={t?.id ?? ''} />
    <div className="form-grid"><label className="f">Nome<input name="name" defaultValue={t?.name} required /></label><label className="f">Tipo<select name="kind" defaultValue={t?.kind ?? 'livre'}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label></div>
    <label className="f">Texto<textarea name="body" defaultValue={t?.body} required style={{ minHeight: 170 }} /></label>
    <p className="muted" style={{ fontSize: 12 }}>Campos: {VARIABLES.join(' ')}</p><Submit>Salvar modelo</Submit></Form>
);

export default async function WhatsApp({ searchParams }: { searchParams: Promise<{ aba?: string; modelo?: string; q?: string; todas?: string }> }) {
  await staff('messages.manage');
  const q = await searchParams;
  const aba = q.aba && (q.aba in KINDS || q.aba === 'modelos') ? q.aba : 'geral';
  const list = templates();
  const shown = aba === 'geral' || aba === 'modelos' ? list : list.filter((t) => t.kind === aba);
  const since = (d: string) => new Date(`${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}T${d.slice(9, 11)}:${d.slice(11, 13)}:00Z`).toISOString();
  const start = since(toUtcCompact(today(), 0)), ystart = since(toUtcCompact(addDays(today(), -1), 0)), week = since(toUtcCompact(addDays(today(), -6), 0));
  const n = (a: string, b = '9999') => one('SELECT COUNT(*) n, COALESCE(SUM(replied),0) r FROM contacts WHERE created_at >= ? AND created_at < ?', a, b)! as { n: number; r: number };
  const day = n(start), yest = n(ystart, start), wk = n(week);
  const contacts = recentContacts(q.todas ? 1000 : aba === 'geral' ? 8 : 40).filter((k) => (aba === 'geral' || aba === 'modelos' || k.kind === aba) && (!q.q || k.name.toLowerCase().includes(q.q.toLowerCase())));
  const now = nowLocal();
  const pending = appointments("a.date BETWEEN ? AND ? AND a.status IN ('agendado','confirmado')", now.date, addDays(now.date, 1)).filter((a) => a.date > now.date || a.start_min > now.min);
  const clients = all('SELECT id, name FROM clients WHERE active=1 ORDER BY name') as { id: number; name: string }[];
  return (
    <main className="main pg-wa">
      <Top icon={<span style={{ color: 'var(--green)' }}><WhatsIcon size={54} /></span>} title="WhatsApp" sub="Conecte, lembre, recupere e fidelize seus clientes." quote={'Conversa boa\ntambém traz\nclientes de volta.'}
        action={<Modal title="Novo modelo de mensagem" className="btn gold" trigger={<><Plus size={16} />Nova mensagem</>}><TemplateForm /></Modal>} />
      <div style={{ display: 'flex', marginBottom: 14 }}><Tabs active={aba} items={[['geral', 'Visão geral'], ['recuperacao', 'Recuperação'], ['aniversario', 'Aniversário'], ['confirmacao', 'Confirmação'], ['lembrete', 'Lembrete'], ['pos', 'Pós-atendimento'], ['modelos', 'Modelos']].map(([key, label]) => ({ key, label, href: qs({ aba: key }, {}) }))} /></div>
      <div className="grid g4" style={{ marginBottom: 12 }}>
        <Kpi valueFirst icon={<Send />} value={day.n} label="Conversas abertas hoje" foot={<Trend cur={day.n} prev={yest.n} label="vs. ontem" />} />
        <Kpi valueFirst icon={<Users />} value={day.r} label="Respostas marcadas" foot="marcadas pela equipe" />
        <Kpi valueFirst icon={<CheckCircle2 />} tone="green" value={wk.n ? `${pct(wk.r, wk.n)}%` : '—'} label="Taxa de resposta" foot="últimos 7 dias" />
        <Kpi valueFirst icon={<Clock />} value={pending.length} label="Lembretes a fazer" foot="horários de hoje e amanhã" />
      </div>
      <div className="grid wa-cols">
        {aba !== 'modelos' && (
          <Card className="convs" icon={<MessagesSquare />} title={<span title="Mensagens abertas pelo sistema. As respostas ficam no WhatsApp e são marcadas pela equipe.">Conversas recentes</span>} action={q.todas ? <More href="/painel/whatsapp">Ver menos</More> : <More href="/painel/whatsapp?aba=geral&todas=1">Ver todas</More>}>
            <div className="row" style={{ marginBottom: 8, flexWrap: 'nowrap' }}><form className="searchbar" style={{ maxWidth: 'none' }}><Search size={16} /><input type="hidden" name="aba" value={aba} /><input name="q" defaultValue={q.q} placeholder="Buscar cliente…" aria-label="Buscar cliente" /></form><span style={{ width: 150 }}><Select param="aba" label="Tipo" value={aba} options={[['geral', 'Todos os tipos'], ...Object.entries(KINDS)]} /></span></div>
            <ul className="list">{contacts.map((k) => <li key={k.id}><Avatar src={k.photo} name={k.name} size={44} /><Link href={`/painel/clientes/${k.client_id}`} className="grow clip" title={`${KINDS[k.kind] || k.kind} • ${fmtStamp(k.created_at)}`}>{k.name}<small>{k.body.replace(/\s+/g, ' ')}</small></Link><span className="when">{when(k.created_at)}</span>
              <Form action={markReplied} quiet><input type="hidden" name="id" value={k.id} /><Submit className={`badge ${k.replied ? 'green' : ''}`} title="Marcar resposta">{k.replied ? '● Respondida' : '✓✓ Aberta'}</Submit></Form></li>)}</ul>
            {!contacts.length && <Empty>Nenhum contato registrado.</Empty>}
          </Card>
        )}
        <div style={aba === 'modelos' ? { gridColumn: 'span 2', minWidth: 0 } : { minWidth: 0 }}>
          <Card className="tpls" icon={<FileText />} title="Modelos de mensagem" action={<More href="?aba=modelos">Ver todas</More>}>
            <Tabs className="mini" active={aba === 'modelos' ? 'geral' : aba} items={[['geral', 'Todos'], ['recuperacao', 'Recuperação'], ['aniversario', 'Aniversário'], ['confirmacao', 'Confirmação']].map(([key, label]) => ({ key, label, href: qs({ aba: key }, {}) }))} />
            <div className="tpl-grid">{[...shown].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)).map((t) => { const Icon = ICON[t.kind] || FileText; return (
              <article key={t.id} className={`tpl ${t.kind}`} style={t.active ? undefined : { opacity: 0.55 }}><h3 className="row"><Icon size={19} />{t.name}{!t.active && <small className="muted">(inativo)</small>}</h3><pre>{t.body}</pre>
                <div className="row" style={{ flexWrap: 'nowrap' }}><Link className="btn sm line grow" href={qs({ aba, modelo: String(t.id) }, {})} scroll={false}>Usar modelo</Link>
                  <Modal title={`Editar ${t.name}`} className="icon-btn boxed" label={`Editar ${t.name}`} trigger={<Pencil size={13} />}><TemplateForm t={t} /><Form action={toggleActive} quiet><input type="hidden" name="table" value="message_templates" /><input type="hidden" name="id" value={t.id} /><Submit className="btn sm">{t.active ? 'Desativar (não usar automaticamente)' : 'Ativar modelo'}</Submit></Form><Form action={deleteTemplate} quiet><input type="hidden" name="id" value={t.id} /><Submit className="btn red sm" confirm="Excluir este modelo?">Excluir modelo</Submit></Form></Modal></div></article>); })}
              {aba === 'geral' && <article className="tpl livre"><h3 className="row"><FileText size={19} />Modelo livre</h3><pre className="muted">Crie sua própria mensagem personalizada.</pre><Modal title="Novo modelo de mensagem" className="btn sm line" trigger="Criar modelo"><TemplateForm /></Modal></article>}</div>
            {!shown.length && <Empty>Nenhum modelo deste tipo.</Empty>}
          </Card>
        </div>
        <div className="stack">
          <Card icon={<Send />} title="Envio rápido"><QuickSend key={q.modelo || ''} clients={clients} templates={list} initial={Number(q.modelo) || undefined} /></Card>
          <Card className="pend" icon={<Clock />} title="Mensagens agendadas" sub="Lembretes a fazer (envio manual)" action={<More href="/painel/agenda?v=semana">Ver todas</More>}>
            <ul className="list">{pending.slice(0, 4).map((a) => <li key={a.id}><Avatar src={a.client_photo} name={a.client_name} size={36} /><span className="grow">{a.client_name}<small>{a.status === 'agendado' ? 'Confirmação de horário' : 'Lembrete de horário'}</small></span><span className="when"><Clock size={14} />{a.date === now.date ? 'Hoje' : fmtDM(a.date)}, {hhmm(a.start_min)}</span><WaButton id={a.client_id} kind={a.status === 'agendado' ? 'confirmacao' : 'lembrete'} className="icon-btn green-t"><span className="sr">Abrir no WhatsApp</span></WaButton></li>)}</ul>
            {!pending.length && <Empty>Nada pendente.</Empty>}
          </Card>
          <p className="note"><Lightbulb size={24} /><span><b className="gold-t">Dica</b><br />Personalize as mensagens com o nome do cliente. Nada é enviado automaticamente.</span></p>
        </div>
      </div>
    </main>
  );
}
