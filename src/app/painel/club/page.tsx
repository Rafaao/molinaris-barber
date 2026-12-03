import Link from 'next/link';
import { BarChart3, Gem, Gift, History, Pencil, Plus, Search, Star, Users, ChevronRight } from '@/components/icons';
import { adjustPoints, redeemAction, saveClubRules, saveLevel, saveReward } from '@/app/actions/admin';
import { ActiveCheck, Form, Modal, Select, Submit } from '@/components/client';
import { qs } from '@/components/painel/common';
import { Top } from '@/components/painel/top';
import { Avatar, Badge, Card, Crown, Empty, Kpi, More, Tabs } from '@/components/ui';
import { can, staff } from '@/lib/auth';
import { all, one } from '@/lib/db';
import { addDays, brl, fmtDate, moneyInput, pct, today } from '@/lib/format';
import { clientStats } from '@/lib/services/clients';
import { clubStatus } from '@/lib/services/sales';
import { getSetting } from '@/lib/settings';

type L = { id: number; name: string; min_points: number; benefits: string };
type R = { id: number; name: string; description: string; cost_points: number; min_level_points: number; active: number };

const LevelForm = ({ l }: { l?: L }) => (
  <Form action={saveLevel} className="stack"><input type="hidden" name="id" value={l?.id ?? ''} />
    <label className="f">Nome<input name="name" defaultValue={l?.name} required /></label><label className="f">A partir de quantos pontos acumulados<input type="number" min={0} name="min_points" defaultValue={l?.min_points ?? 0} /></label>
    <label className="f">Benefícios (um por linha)<textarea name="benefits" defaultValue={l?.benefits} /></label>
    <div className="row"><Submit>Salvar nível</Submit>{l && <Submit className="btn red" name="delete" value="1" confirm="Excluir este nível?">Excluir</Submit>}</div></Form>
);
const RewardForm = ({ r }: { r?: R }) => (
  <Form action={saveReward} className="stack" reset={!r}><input type="hidden" name="id" value={r?.id ?? ''} />
    <label className="f">Recompensa<input name="name" defaultValue={r?.name} required /></label><label className="f">Descrição<input name="description" defaultValue={r?.description} /></label>
    <label className="f">Custo (pontos)<input type="number" min={1} name="cost_points" defaultValue={r?.cost_points ?? 10} /></label><label className="f">Exige nível (pontos acumulados mínimos)<input type="number" min={0} name="min_level_points" defaultValue={r?.min_level_points ?? 0} /></label>
    <ActiveCheck defaultChecked={r ? !!r.active : true} confirm="Retirar esta recompensa do resgate? O histórico é mantido.">Disponível para resgate</ActiveCheck><Submit>Salvar recompensa</Submit></Form>
);

export default async function Club({ searchParams }: { searchParams: Promise<{ aba?: string; cliente?: string; q?: string; nivel?: string }> }) {
  const u = await staff('club.manage', 'club.redeem');
  const q = await searchParams;
  const aba = ['clientes', 'recompensas', 'historico', 'regras'].includes(q.aba || '') ? q.aba! : 'visao';
  const cfg = getSetting('club');
  const manage = can(u, 'club.manage'), canRedeem = can(u, 'club.redeem');
  const levels = all<L>('SELECT * FROM club_levels ORDER BY min_points');
  const rewards = all<R>('SELECT * FROM club_rewards ORDER BY cost_points');
  const stats = clientStats();
  const member = new Set(all('SELECT DISTINCT client_id FROM club_ledger').map((r) => r.client_id as number));
  const members = stats.filter((c) => member.has(c.id)).map((c) => ({ ...c, club: clubStatus(c.id) })).sort((a, b) => b.club.earned - a.club.earned);
  const from = addDays(today(), -29);
  const redeemed = one("SELECT COUNT(*) n FROM club_ledger WHERE kind='resgate' AND substr(created_at,1,10) >= ?", from)!.n;
  const retention = pct(members.filter((m) => m.visits > 1).length, members.length);
  const others = stats.filter((c) => !member.has(c.id) && c.visits > 0);
  const filtered = members.filter((m) => (!q.q || m.name.toLowerCase().includes(q.q.toLowerCase()) || m.phone.includes(q.q.replace(/\D/g, '') || '§')) && (!q.nivel || m.club.level?.name === q.nivel));
  const sel = members.find((m) => m.id === Number(q.cliente)) ?? (q.cliente ? (() => { const c = stats.find((x) => x.id === Number(q.cliente)); return c && { ...c, club: clubStatus(c.id) }; })() : members[0]);
  const goal = sel?.club.next?.cost_points ?? 0;
  const have = sel ? Math.min(sel.club.balance, goal) : 0;
  const ledger = all('SELECT l.*, c.name, c.photo FROM club_ledger l JOIN clients c ON c.id=l.client_id ORDER BY l.created_at DESC, l.id DESC LIMIT ?', aba === 'historico' ? 200 : 400);
  const redemptions = ledger.filter((l) => l.kind === 'resgate').slice(0, 5);
  const tone = (n?: string) => (n === levels.at(-1)?.name ? 'amber' : n === levels[0]?.name ? 'bronze' : '');
  const MemberTable = ({ rows }: { rows: typeof members }) => (
    <div className="tw"><table><thead><tr><th>Cliente</th><th>Nível</th><th>Progresso</th><th>Último corte</th><th>Ações</th></tr></thead>
      <tbody>{rows.map((m) => <tr key={m.id}><td><span className="person"><Avatar src={m.photo} name={m.name} size={30} />{m.name}</span></td><td><Badge tone={tone(m.club.level?.name)}>{m.club.level?.name ?? '—'}</Badge></td>
        <td><span className="row" style={{ flexWrap: 'nowrap' }}>{m.club.balance}/{m.club.next?.cost_points ?? '—'}<span className="track" style={{ width: 72 }}><div style={{ width: `${Math.min(100, pct(m.club.balance, m.club.next?.cost_points ?? 0))}%` }} /></span></span></td>
        <td>{fmtDate(m.last)}</td><td><span className="row" style={{ flexWrap: 'nowrap', gap: 6 }}><Link className="btn sm" href={qs({}, { cliente: m.id })}>Ver</Link><Link className="btn sm" href={`/painel/clientes/${m.id}`} aria-label={`Ficha de ${m.name}`}>•••</Link></span></td></tr>)}</tbody></table>{!rows.length && <Empty>Nenhum participante ainda. Os pontos entram ao concluir atendimentos.</Empty>}</div>
  );
  return (
    <main className="main chair pg-club">
      <Top icon={<Crown size={52} />} title="Molinari's Club" sub="Mais que um corte, uma experiência." quote={'Clientes fiéis\nconstroem histórias.'} />
      {!cfg.enabled && <p className="msg err">O programa está desativado. Ative em Regras.</p>}
      <div style={{ marginBottom: 14, display: 'flex' }}><Tabs active={aba} items={[['visao', 'Visão geral'], ['clientes', 'Clientes'], ['recompensas', 'Recompensas'], ['historico', 'Histórico'], ...(manage && aba === 'regras' ? [['regras', 'Regras']] : [])].map(([key, label]) => ({ key, label, href: qs({ aba: key }, {}) }))} /></div>
      {aba === 'visao' && (
        <div className="stack">
          <div className="grid club-r1">
            <Kpi valueFirst icon={<Users />} value={members.length} label="Clientes participantes" foot="com movimentação no programa" />
            <Kpi valueFirst icon={<BarChart3 />} value={redeemed} label="Recompensas resgatadas" foot="nos últimos 30 dias" />
            <Kpi valueFirst icon={<Star />} value={members.length ? `${retention}%` : '—'} label="Taxa de retenção" foot="Participantes com 2+ visitas" />
            <div className="promo club-promo" style={{ backgroundImage: 'linear-gradient(90deg,#0d0c0b 48%,transparent),url(/img/club-card.jpg)' }}><small>MOLINARI'S CLUB —</small><h3>CLIENTES ESPECIAIS<br />VIVEM MAIS<br /><span className="gold-t">EXPERIÊNCIAS.</span></h3><p>Mais cortes. Mais benefícios.<br />Mais você por aqui.</p></div>
          </div>
          <div className="grid club-r2">
            <Card icon={<Users />} title="Progresso do cliente" action={<span className="quiet-select"><Select param="cliente" label="Cliente" value={String(sel?.id ?? '')} options={[['', 'Escolher cliente'], ...stats.map((c) => [String(c.id), c.name] as [string, string])]} /></span>}>
              {sel ? <>
                <div className="row" style={{ flexWrap: 'nowrap', gap: 18 }}><Avatar src={sel.photo} name={sel.name} size={80} />
                  <div className="grow"><div className="row"><b>{sel.name}</b>{sel.club.level && <Badge tone="amber">Membro {sel.club.level.name}</Badge>}</div>
                    <p style={{ margin: '8px 0', fontSize: 12.5 }}>{!goal ? 'Cadastre uma recompensa' : sel.club.balance >= goal ? `${sel.club.balance} ${cfg.unit} acumulados: recompensa liberada` : `${sel.club.balance} de ${goal} ${cfg.unit} para a próxima recompensa`}</p>
                    <div className="row" style={{ flexWrap: 'nowrap' }}><span className="track grow"><div style={{ width: `${pct(have, goal)}%` }} /></span>{pct(have, goal)}%</div></div></div>
                {goal > 0 && goal <= 20 && <div className="dots">{Array.from({ length: goal }, (_, i) => <i key={i} className={i < have ? 'on' : ''}>{i + 1}</i>)}</div>}
                {sel.club.next && <div className="note" style={{ marginTop: 10 }}><Gift size={30} /><span className="grow">Próxima recompensa<br /><b>{sel.club.next.name}</b></span><span style={{ textAlign: 'right' }}>{sel.club.balance >= goal ? <b className="green-t">Liberada!</b> : <>Faltam apenas<br /><b>{goal - sel.club.balance} {cfg.unit}</b></>}</span><ChevronRight /></div>}
                <div className="row" style={{ marginTop: 10 }}>
                  {canRedeem && rewards.filter((r) => r.active && sel.club.balance >= r.cost_points && sel.club.earned >= r.min_level_points).map((r) => <Form key={r.id} action={redeemAction}><input type="hidden" name="client_id" value={sel.id} /><input type="hidden" name="reward_id" value={r.id} /><Submit className="btn sm gold" confirm={`Resgatar "${r.name}" para ${sel.name}? Serão descontados ${r.cost_points} pontos.`}>Resgatar {r.name}</Submit></Form>)}
                  {manage && <Modal title={`Ajustar pontos de ${sel.name}`} className="more adjust" trigger="Ajuste manual de pontos"><Form action={adjustPoints} className="stack" reset><input type="hidden" name="client_id" value={sel.id} /><label className="f">Pontos (+ ou -)<input name="points" type="number" required /></label><label className="f">Motivo<input name="reason" required /></label><Submit>Registrar</Submit></Form></Modal>}
                </div>
              </> : <Empty>Escolha um cliente.</Empty>}
            </Card>
            <Card icon={<Gift />} title="Níveis e recompensas" action={manage && <More href="?aba=regras">Editar</More>}>
              <div className="levels">{levels.map((l, i) => <div key={l.id} className="level"><Crown size={44} /><h3>{l.name}</h3><p>{i < levels.length - 1 ? `${l.min_points} - ${levels[i + 1].min_points - 1}` : `${l.min_points}+`} {cfg.unit}</p><ul>{l.benefits.split('\n').filter(Boolean).map((b) => <li key={b}>{b}</li>)}</ul></div>)}</div>
            </Card>
          </div>
          <div className="grid club-r3">
            <Card icon={<Users />} title={`Clientes participantes (${members.length})`} action={<More href="?aba=clientes" />}><div className="row" style={{ flexWrap: 'nowrap', marginBottom: 6 }}><form className="searchbar" style={{ maxWidth: 'none' }}><Search size={15} /><input name="q" placeholder="Buscar cliente (nome ou telefone)…" aria-label="Buscar cliente" /><input type="hidden" name="aba" value="clientes" /></form><span style={{ width: 164 }}><Select param="nivel" label="Nível" value={q.nivel || ''} options={[['', 'Todos os níveis'], ...levels.map((l) => [l.name, l.name] as [string, string])]} /></span></div><MemberTable rows={(q.nivel ? members.filter((m) => m.club.level?.name === q.nivel) : members).slice(0, 5)} /></Card>
            <Card icon={<Gift />} title="Últimas recompensas resgatadas" action={<More href="?aba=historico">Ver todas</More>}>
              <ul className="list">{redemptions.map((l) => <li key={l.id}><Avatar src={l.photo} name={l.name} size={36} /><span style={{ width: 92 }}>{l.name}</span><span className="grow"><Badge>{l.description}</Badge></span><span>{fmtDate(l.created_at)}</span></li>)}</ul>{!redemptions.length && <Empty>Nenhum resgate ainda.</Empty>}
            </Card>
            <Card icon={<Gem />} title="Seus benefícios"><ul className="list">{['Acumule ' + cfg.unit, 'Resgate recompensas', 'Receba benefícios exclusivos', 'Participe de ações especiais', 'Faça parte de algo maior'].map((x) => <li key={x}><span className="chk on" aria-hidden>✓</span>{x}</li>)}</ul><p className="note" style={{ justifyContent: 'center' }}><Crown size={22} />Fidelidade tem recompensa.</p></Card>
          </div>
        </div>
      )}
      {aba === 'clientes' && (
        <Card icon={<Users />} title={`Clientes participantes (${filtered.length})`} action={<><form className="searchbar" style={{ width: 260 }}><Search size={15} /><input name="q" defaultValue={q.q} placeholder="Buscar cliente…" aria-label="Buscar" /><input type="hidden" name="aba" value="clientes" /></form><span style={{ width: 160 }}><Select param="nivel" label="Nível" value={q.nivel || ''} options={[['', 'Todos os níveis'], ...levels.map((l) => [l.name, l.name] as [string, string])]} /></span></>}>
          <MemberTable rows={filtered} />{others.length > 0 && <p className="muted" style={{ marginTop: 10 }}>{others.length} cliente(s) com visitas ainda sem pontos.</p>}
        </Card>
      )}
      {aba === 'recompensas' && (
        <Card icon={<Gift />} title="Recompensas" action={manage && <Modal title="Nova recompensa" className="btn gold" trigger={<><Plus size={15} />Nova</>}><RewardForm /></Modal>}>
          <ul className="list">{rewards.map((r) => <li key={r.id}><Gift className="gold-t" /><span className="grow">{r.name}<small>{r.description}</small></span><Badge tone="amber">{r.cost_points} pontos</Badge><Badge tone={r.active ? 'green' : 'red'}>{r.active ? 'Disponível' : 'Inativa'}</Badge>{manage && <Modal title="Editar recompensa" className="icon-btn boxed" label="Editar" trigger={<Pencil size={14} />}><RewardForm r={r} /></Modal>}</li>)}</ul>
          {!rewards.length && <Empty>Nenhuma recompensa.</Empty>}
        </Card>
      )}
      {aba === 'historico' && (
        <Card icon={<History />} title="Histórico de pontos e resgates"><div className="tw"><table><thead><tr><th>Data</th><th>Cliente</th><th>Tipo</th><th>Descrição</th><th className="num">Pontos</th></tr></thead><tbody>{ledger.map((l) => <tr key={l.id}><td>{fmtDate(l.created_at)}</td><td>{l.name}</td><td>{l.kind}</td><td>{l.description}</td><td className={`num ${l.points > 0 ? 'green-t' : 'red-t'}`}>{l.points}</td></tr>)}</tbody></table></div>{!ledger.length && <Empty>Sem movimentações.</Empty>}</Card>
      )}
      {aba === 'regras' && manage && (
        <div className="grid g2" style={{ alignItems: 'start' }}>
          <Card title="Como os pontos são acumulados">
            <Form action={saveClubRules} className="stack">
              <label className="c"><input type="checkbox" className="toggle" name="enabled" defaultChecked={cfg.enabled} />Programa ativo</label>
              <label className="f">Modo<select name="mode" defaultValue={cfg.mode}><option value="visit">Por visita elegível</option><option value="spend">Por valor gasto</option></select></label>
              <div className="form-grid">
                <label className="f">Pontos por visita<input type="number" min={0} name="pointsPerVisit" defaultValue={cfg.pointsPerVisit} /></label>
                <label className="f">Pontos por R$ 1 (modo valor)<input type="number" min={0} name="pointsPerReal" defaultValue={cfg.pointsPerReal} /></label>
                <label className="f">Valor mínimo para pontuar (R$)<input name="minSpend" defaultValue={moneyInput(cfg.minSpendCents)} /></label>
                <label className="f">Nome da unidade<input name="unit" defaultValue={cfg.unit} /></label>
              </div>
              <label className="c"><input type="checkbox" name="productsCount" defaultChecked={cfg.productsCount} />Produtos também contam</label>
              <p className="muted" style={{ fontSize: 12 }}>Só pontuam serviços marcados como “Conta para o Molinari's Club”. Mínimo atual: {brl(cfg.minSpendCents)}.</p>
              <Submit>Salvar regras</Submit>
            </Form>
          </Card>
          <Card title="Níveis" action={<Modal title="Novo nível" className="btn gold sm" trigger={<><Plus size={14} />Nível</>}><LevelForm /></Modal>}>
            <ul className="list">{levels.map((l) => <li key={l.id}><Crown size={26} className="gold-t" /><span className="grow">{l.name}<small>A partir de {l.min_points} pontos acumulados</small></span><Modal title={`Editar ${l.name}`} className="icon-btn boxed" label="Editar" trigger={<Pencil size={14} />}><LevelForm l={l} /></Modal></li>)}</ul>
          </Card>
        </div>
      )}
    </main>
  );
}
