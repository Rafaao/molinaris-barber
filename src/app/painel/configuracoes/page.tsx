import Link from 'next/link';
import { ChevronRight, Clock, Database, KeyRound, List, Lock, MoreHorizontal, Pencil, Plus, Scissors, Settings, ShieldCheck, Store, Users, CreditCard, SlidersHorizontal, Plug, CheckCircle2, Smartphone, Upload } from '@/components/icons';
import { backupNow, removeDemo, saveBarber, saveBookingRules, saveHours, saveMethod, saveShop, syncSheetNow, toggleActive, togglePermission } from '@/app/actions/admin';
import { ActiveCheck, Form, Menu, Modal, Submit } from '@/components/client';
import { UserForm } from '@/components/painel/user-form';
import { Top } from '@/components/painel/top';
import { Avatar, Badge, Card, Empty, Logo } from '@/components/ui';
import { can, staff } from '@/lib/auth';
import { all, one } from '@/lib/db';
import { fmtPhone, fmtStamp, hhmm, ROLES, WEEKDAYS } from '@/lib/format';
import { ensureRolePerms, PERMISSIONS } from '@/lib/security';
import { listBackups } from '@/lib/services/backup';
import { hasDemo } from '@/lib/services/demo';
import { sheetStatus } from '@/lib/services/sheets';
import { getSetting } from '@/lib/settings';

const BarberForm = ({ b }: { b?: any }) => (
  <Form action={saveBarber} className="stack" reset={!b}><input type="hidden" name="id" value={b?.id ?? ''} />
    <label className="f">Nome<input name="name" defaultValue={b?.name} required /></label><label className="f">Telefone<input name="phone" defaultValue={b ? fmtPhone(b.phone) : ''} /></label>
    <label className="f">Foto<input type="file" name="photo" accept="image/png,image/jpeg,image/webp" /></label>
    {b?.photo && <label className="c"><input type="checkbox" name="removeImage" />Remover a foto atual</label>}
    {b && <ActiveCheck defaultChecked={!!b.active} confirm={`Desativar ${b.name}? Deixa de receber agendamentos; o histórico é mantido.`}>Ativo</ActiveCheck>}<Submit>Salvar profissional</Submit></Form>
);

export default async function Configuracoes({ searchParams }: { searchParams: Promise<{ prof?: string }> }) {
  const u = await staff('settings.manage', 'backup.manage');
  const admin = u.role === 'admin', cfg = can(u, 'settings.manage');
  const twoStep = !!one('SELECT totp_secret FROM users WHERE id = ?', u.id)!.totp_secret;
  const shop = getSetting('shop'), booking = getSetting('booking'), rec = getSetting('recovery'), stock = getSetting('stock'), notif = getSetting('notifications'), pub = getSetting('public');
  const prof = Number((await searchParams).prof) || 0;
  const barbers = all('SELECT * FROM barbers ORDER BY sort, id');
  const hours = all('SELECT * FROM hours WHERE barber_id IS ? ORDER BY weekday, start_min', prof || null);
  const users = all("SELECT * FROM users WHERE role <> 'client' ORDER BY id LIMIT 4");
  const services = all('SELECT id, name, active FROM services ORDER BY sort, id LIMIT 5');
  const methods = all('SELECT * FROM payment_methods ORDER BY sort, id');
  ensureRolePerms();
  const perms = new Set(all("SELECT permission FROM role_permissions WHERE role='manager'").map((r) => r.permission as string));
  const sheet = sheetStatus();
  const backups = can(u, 'backup.manage') ? listBackups().slice(0, 4) : [];
  const meta = getSetting('meta');
  const fmtRange = (r?: any) => (r ? `${hhmm(r.start_min)} - ${hhmm(r.end_min)}` : '');
  return (
    <main className="main pg-cfg">
      <Top icon={<Settings />} title="Configurações" sub="Personalize a barbearia do seu jeito." quote={'Disciplina hoje,\nresultado sempre.'} />
      <div className="cfg-grid">
        {cfg ? <Card className="shop-card" icon={<Store />} title={`Dados da ${shop.name}`} sub="Gerencie as informações da sua barbearia.">
          <Form action={saveShop} className="shop-form">
            {([['name', 'Nome', shop.name], ['phone', 'Telefone', shop.phone && fmtPhone(shop.phone)], ['email', 'E-mail', shop.email], ['address', 'Endereço', shop.address]] as const).map(([k, l, v]) => (
              <label key={k} className="line-f">{l}<input name={k} defaultValue={v} /></label>
            ))}
            <div className="logo-row">
              <span>Logo</span>
              <div className="logo-box">{shop.logo ? <img src={shop.logo} alt="Logo" style={{ maxHeight: 76 }} /> : <span style={{ transform: 'scale(.72)' }}><Logo name={shop.name} crown /></span>}</div>
              <div className="logo-act">
                <label className="btn line"><Upload size={15} />Alterar logo<input type="file" name="logo" accept="image/png,image/jpeg,image/webp" className="sr" /></label>
                <small>PNG, JPG ou WEBP<br />(tamanho máx. 2MB)</small>
                <Submit className="btn sm gold">Salvar dados</Submit>
              </div>
            </div>
            <details className="more-opts"><summary>Cidade, Instagram e textos do site</summary><div className="stack" style={{ marginTop: 8 }}>
              <label className="line-f">Cidade<input name="city" defaultValue={shop.city} /></label><label className="line-f">Instagram<input name="instagram" defaultValue={shop.instagram} /></label><label className="line-f">Frase<input name="slogan" defaultValue={shop.slogan} /></label>
              {pub.showcase.map((t, i) => <input key={i} name={`show${i + 1}`} defaultValue={t} aria-label={`Texto do rodapé ${i + 1}`} />)}
              {shop.logo && <label className="c"><input type="checkbox" name="removeLogo" />Voltar ao logo padrão</label>}
            </div></details>
          </Form>
        </Card> : <span />}
        {cfg ? <Card icon={<Clock />} title="Horários de funcionamento" sub="Defina os dias e horários de atendimento."
          action={barbers.length > 0 && <Menu label="Horário de um profissional" trigger={<MoreHorizontal size={16} />}><Link href="?">Horário da barbearia</Link>{barbers.map((x) => <Link key={x.id} href={`?prof=${x.id}`}>Horário de {x.name}</Link>)}<Link href="/painel/agenda">Feriados e bloqueios (Agenda)</Link></Menu>}>
          <Form action={saveHours} key={prof}>
            <input type="hidden" name="barber_id" value={prof || ''} />
            {prof > 0 && <p className="gold-t" style={{ fontSize: 12, marginBottom: 6 }}>Editando: {barbers.find((x) => x.id === prof)?.name}</p>}
            <div className="cfg-hours">{[1, 2, 3, 4, 5, 6, 0].map((d) => { const r = hours.filter((h) => h.weekday === d); return (
              <div key={d} style={{ display: 'contents' }}><span>{WEEKDAYS[d]}</span><input type="checkbox" className="toggle" name={`on${d}`} defaultChecked={r.length > 0} aria-label={`${WEEKDAYS[d]} aberto`} />
                <input type="text" name={`a${d}`} defaultValue={fmtRange(r[0])} placeholder="—" aria-label={`${WEEKDAYS[d]} 1º período`} /><input type="text" name={`b${d}`} defaultValue={fmtRange(r[1])} placeholder="—" aria-label={`${WEEKDAYS[d]} 2º período`} /></div>); })}</div>
            {prof > 0 && <label className="c" style={{ marginTop: 6 }}><input type="checkbox" name="useShop" />Usar o horário da barbearia {!hours.length && '(em uso agora)'}</label>}
            <div className="row end" style={{ marginTop: 8 }}><Submit className="btn sm line">Salvar horários</Submit></div>
          </Form>
        </Card> : <span />}
        {admin ? <Card icon={<Users />} title="Usuários" sub="Gerencie os acessos ao sistema.">
          <ul className="list box users-l">{users.map((x) => <li key={x.id}><Avatar src={x.photo} name={x.name} size={42} /><span className="grow">{x.name}<small>{x.login}</small></span><Badge tone={x.role === 'admin' || x.role === 'barber' ? 'amber' : ''}>{ROLES[x.role]}</Badge><Link href="/painel/usuarios" aria-label={`Gerenciar ${x.name}`} className="icon-btn">⋮</Link></li>)}</ul>
          <div style={{ marginTop: 9 }}><Modal title="Novo usuário" className="btn line wide" trigger={<><Plus size={16} />Novo usuário</>}><UserForm /></Modal></div>
        </Card> : <span />}
        {cfg ? <Card icon={<Scissors />} title="Barbeiros" sub="Cadastre e gerencie sua equipe.">
          <ul className="list box barbers-l">{barbers.map((x) => <li key={x.id}><Avatar src={x.photo} name={x.name} size={50} /><span className="grow">{x.name}<small><span className={x.active ? 'green-t' : 'red-t'}>● {x.active ? 'Ativo' : 'Inativo'}</span>&nbsp;&nbsp;{x.phone && fmtPhone(x.phone)}</small></span><Link className="btn sm" href={`/painel/agenda?b=${x.id}`}>Ver agenda</Link>
            <Modal title={`Editar ${x.name}`} className="icon-btn" label={`Editar ${x.name}`} trigger={<MoreHorizontal size={16} />}><BarberForm b={x} /></Modal></li>)}</ul>
          {!barbers.length && <Empty>Nenhum profissional. Cadastre o primeiro.</Empty>}
          <div style={{ marginTop: 14 }}><Modal title="Novo barbeiro" className="btn line wide" trigger={<><Plus size={16} />Novo barbeiro</>}><BarberForm /></Modal></div>
        </Card> : <span />}
        {admin ? <Card icon={<ShieldCheck />} title="Permissões" sub="Defina o que cada usuário pode acessar.">
          <div className="row" style={{ alignItems: 'stretch', flexWrap: 'nowrap', gap: 20 }}>
            <ul className="grow perms" title="Resumo do perfil Gestor">{([['Agenda', 'agenda.manage'], ['Clientes', 'clients.manage'], ['Financeiro', 'finance.view'], ['Relatórios', 'reports.view'], ['Configurações', 'settings.manage'], ['Exclusão de dados', 'attendance.void'], ['Gerenciar usuários', 'users.manage'], ['Backup', 'backup.manage']] as const).map(([l, k]) => <li key={k}><Form action={togglePermission} quiet><input type="hidden" name="permission" value={k} /><Submit className={`chk ${perms.has(k) ? 'on' : ''}`} title={`Gestor: ${l} (${perms.has(k) ? 'permitido, clique para retirar' : 'bloqueado, clique para permitir'})`} confirm={`${perms.has(k) ? 'Retirar' : 'Conceder'} a permissão “${PERMISSIONS[k]}” do perfil Gestor?`}>{perms.has(k) ? '✓' : ''}</Submit></Form>{l}</li>)}</ul>
            <Link className="box side-box" href="/painel/usuarios"><Lock size={52} className="gold-t" />Mais controle<br />e segurança para<br />o seu negócio.<small className="gold-t">Editar permissões</small></Link>
          </div>
        </Card> : <span />}
        {cfg ? <Card icon={<Settings />} title="Serviços" sub="Configure seus serviços padrão.">
          <ul className="box list svc-l">{services.map((x) => <li key={x.id}><Link className="row between grow" href="/painel/servicos">{x.name}{!x.active && ' (inativo)'}<ChevronRight size={16} /></Link></li>)}<li><Link className="row between grow" href="/painel/servicos">Outros serviços<ChevronRight size={16} /></Link></li></ul>
        </Card> : <span />}
        <div className="cfg-row3">
          {can(u, 'backup.manage') ? <Card icon={<Database />} title="Backup" sub="Proteja seus dados.">
            <div className="row" style={{ alignItems: 'stretch', flexWrap: 'nowrap', gap: 12 }}>
              <div className="grow stack" style={{ gap: 9 }}>
                <div className="box row" style={{ flexWrap: 'nowrap', minHeight: 62 }}><CheckCircle2 className={meta.lastBackup ? 'green-t' : 'muted'} size={30} /><span><b style={{ fontSize: 12.5 }}>{meta.lastBackup ? 'Último backup realizado' : 'Nenhum backup ainda'}</b><br /><small>{meta.lastBackup ? fmtStamp(meta.lastBackup).replace(' - ', ' às ') : 'Faça o primeiro agora.'}</small></span></div>
                <Form action={backupNow as any}><Submit className="btn line wide"><Upload size={15} />Fazer backup agora</Submit></Form>
              </div>
              <div className="box side-box" style={{ width: 183 }}>Seus dados ficam salvos no servidor do sistema.{backups.length > 0 && <Menu className="more" label="Baixar backups" trigger={<span className="gold-t">Baixar cópias</span>}>{backups.map((x) => <a key={x.name} href={`/api/backup/${x.name}`}>{x.name}</a>)}</Menu>}</div>
            </div>
          </Card> : <span />}
          <Card icon={<Lock />} title="Segurança" sub="Gerencie a segurança da sua conta e do sistema.">
            <div className="row" style={{ alignItems: 'stretch', flexWrap: 'nowrap', gap: 14 }}>
              <ul className="list box sec-l grow">
                <li><KeyRound size={18} className="gold-t" /><Link href="/painel/conta" className="row between grow">Alterar senha<ChevronRight size={16} /></Link></li>
                <li><Smartphone size={18} className="gold-t" /><Link href="/painel/conta" className="row between grow">Autenticação em duas etapas (2FA)<Badge tone={twoStep ? 'green' : ''}>{twoStep ? 'Ativada' : 'Desativada'}</Badge></Link></li>
                {admin && <li><List size={18} className="gold-t" /><Link href="/painel/usuarios#log" className="row between grow">Logs de acesso<ChevronRight size={16} /></Link></li>}
              </ul>
              <div className="box side-box" style={{ width: 172 }}><ShieldCheck size={46} className="gold-t" />Seus dados protegidos para você focar no que importa: seus clientes.</div>
            </div>
          </Card>
        </div>
      </div>
      <h2 className="cfg-more">Mais configurações</h2>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(340px,1fr))' }}>
        {cfg && <Card icon={<CreditCard />} title="Formas de pagamento">
          <ul className="list">{methods.map((m) => <li key={m.id}><span className="grow">{m.name}</span><Modal title={`Renomear ${m.name}`} className="icon-btn" label={`Renomear ${m.name}`} trigger={<Pencil size={14} />}><Form action={saveMethod} className="stack"><input type="hidden" name="id" value={m.id} /><label className="f">Nome<input name="name" defaultValue={m.name} required /></label><Submit>Salvar</Submit></Form></Modal><Form action={toggleActive} quiet><input type="hidden" name="table" value="payment_methods" /><input type="hidden" name="id" value={m.id} /><Submit className={`badge ${m.active ? 'green' : 'red'}`} title={m.active ? `Desativar ${m.name}` : `Ativar ${m.name}`} confirm={m.active ? `Desativar a forma de pagamento ${m.name}?` : undefined}>{m.active ? 'Ativa' : 'Inativa'}</Submit></Form></li>)}</ul>
          <Form action={saveMethod} reset className="row"><input name="name" placeholder="Nova forma" aria-label="Nova forma de pagamento" style={{ maxWidth: 200 }} /><Submit className="btn">Adicionar</Submit></Form>
        </Card>}
        {cfg && <Card icon={<SlidersHorizontal />} title="Regras e notificações" sub="Agendamento, recuperação e estoque.">
          <Form action={saveBookingRules} className="stack">
            <div className="form-grid">
              {([['slotStep', 'Intervalo entre horários (min)', booking.slotStep], ['minAdvanceMin', 'Antecedência mínima (min)', booking.minAdvanceMin], ['maxAdvanceDays', 'Agendar até (dias)', booking.maxAdvanceDays], ['maxUpcoming', 'Máx. horários futuros por cliente', booking.maxUpcoming],
                ['cancelLimitHours', 'Cancelar até (horas antes)', booking.cancelLimitHours], ['rescheduleLimitHours', 'Remarcar até (horas antes)', booking.rescheduleLimitHours], ['minVisits', 'Visitas para estimar frequência', rec.minVisits], ['soonDays', '“Próximo do retorno” (dias)', rec.soonDays],
                ['lateDays', 'Tolerância de atraso (dias)', rec.lateDays], ['lostDays', 'Inativo/perdido após (dias)', rec.lostDays], ['defaultMin', 'Estoque mínimo padrão', stock.defaultMin]] as const).map(([k, l, v]) => <label key={k} className="f">{l}<input type="number" name={k} defaultValue={v} /></label>)}
            </div>
            <label className="c"><input type="checkbox" name="nStock" defaultChecked={notif.stock} />Avisar estoque baixo</label><label className="c"><input type="checkbox" name="nBirthdays" defaultChecked={notif.birthdays} />Avisar aniversários</label><label className="c"><input type="checkbox" name="nRecovery" defaultChecked={notif.recovery} />Avisar clientes atrasados</label>
            <Submit>Salvar regras</Submit>
          </Form>
        </Card>}
        {cfg && <Card icon={<Plug />} title="Integrações" sub="Configuradas por variáveis de ambiente no servidor." action={<><Link className="btn sm" href="/painel/ia">Assistente IA</Link><Link className="btn sm" href="/painel/club?aba=regras">Molinari's Club</Link><Link className="btn sm" href="/painel/whatsapp?aba=modelos">Mensagens</Link></>}>
          <ul className="list">
            <li><span className="grow">Assistente de IA (ANTHROPIC_API_KEY)</span><Badge tone={process.env.ANTHROPIC_API_KEY ? 'green' : ''}>{process.env.ANTHROPIC_API_KEY ? 'Configurada' : 'Não configurada'}</Badge></li>
            <li><span className="grow">Planilha Google (cópia dos clientes){sheet.configured && <><br /><small className="muted">{sheet.problem || sheet.error || (sheet.pending ? `${sheet.pending} na fila de envio` : sheet.lastSync ? `Em dia. Último envio: ${fmtStamp(sheet.lastSync)}` : 'Nenhum envio ainda')}</small></>}</span><Badge tone={!sheet.configured ? '' : sheet.problem || sheet.error ? 'red' : 'green'}>{!sheet.configured ? 'Não configurada' : sheet.problem || sheet.error ? 'Com erro' : 'Configurada'}</Badge>{sheet.configured && <Form action={syncSheetNow as any}><Submit className="btn sm">Enviar agora</Submit></Form>}</li>
            <li><span className="grow">WhatsApp</span><Badge>Links com texto preenchido</Badge></li>
            <li><span className="grow">Pagamento online</span><Badge>Não integrado</Badge></li>
          </ul>
          {admin && hasDemo() && <><p className="msg err" style={{ marginTop: 10 }}>O sistema contém <b>dados de demonstração</b>.</p><Form action={removeDemo as any}><p style={{ marginTop: 8 }}><Submit className="btn red wide" confirm="Remover todos os dados de demonstração? Um backup será criado antes.">Remover dados de demonstração</Submit></p></Form></>}
        </Card>}
      </div>
    </main>
  );
}
