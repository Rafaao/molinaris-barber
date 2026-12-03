import Link from 'next/link';
import { CircleDollarSign, Clock, Lightbulb, MoreHorizontal, PauseCircle, Pencil, Filter, Plus, Scissors, Search } from '@/components/icons';
import { saveService, toggleActive } from '@/app/actions/admin';
import { ActiveCheck, Form, Menu, Modal, SelectAll, Submit } from '@/components/client';
import { BulkActive } from '@/components/painel/bulk-active';
import { qs } from '@/components/painel/common';
import { Top } from '@/components/painel/top';
import { Avatar, Badge, Card, Empty, Kpi, Tabs } from '@/components/ui';
import { staff } from '@/lib/auth';
import { all } from '@/lib/db';
import { brl, moneyInput, pct } from '@/lib/format';
import type { Service } from '@/lib/services/booking';

function ServiceForm({ s, cats }: { s?: Service; cats: string[] }) {
  return (
    <Form action={saveService} className="stack" reset={!s}>
      <input type="hidden" name="id" value={s?.id ?? ''} />
      <label className="f">Nome do serviço<input name="name" defaultValue={s?.name} placeholder="Ex: Corte" required /></label>
      <label className="f">Categoria<input name="category" defaultValue={s?.category} list="cats-s" placeholder="Corte" /></label>
      <datalist id="cats-s">{cats.map((c) => <option key={c} value={c} />)}</datalist>
      <label className="f">Descrição (opcional)<textarea name="description" defaultValue={s?.description} placeholder="Descrição do serviço…" /></label>
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <label className="f">Preço (R$)<input name="price" defaultValue={s ? moneyInput(s.price_cents) : ''} placeholder="0,00" inputMode="decimal" required /></label>
        <label className="f">Duração (min)<input name="duration" type="number" min={5} max={600} defaultValue={s?.duration_min ?? 30} required /></label>
      </div>
      <div className="f" style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12.5 }}>Status<ActiveCheck className="toggle-f" defaultChecked={s ? !!s.active : true} confirm="Desativar este serviço? Ele deixa de aparecer para novos agendamentos.">Ativo</ActiveCheck></div>
      <details className="more-opts"><summary>Mais opções (foto e Molinari's Club)</summary><div className="stack" style={{ marginTop: 8 }}><label className="f">Foto<input type="file" name="image" accept="image/png,image/jpeg,image/webp" /></label>
      {s?.image && <label className="c"><input type="checkbox" name="removeImage" />Remover a foto atual</label>}
      <label className="c"><input type="checkbox" className="toggle" name="club_eligible" defaultChecked={s ? !!s.club_eligible : true} />Conta para o Molinari's Club</label></div></details>
      <Submit className="btn gold wide">Salvar serviço</Submit>
    </Form>
  );
}

export default async function Servicos({ searchParams }: { searchParams: Promise<{ f?: string; q?: string; cat?: string }> }) {
  await staff('services.manage');
  const q = await searchParams;
  const list = all<Service>('SELECT * FROM services ORDER BY sort, id');
  const cats = [...new Set(list.map((s) => s.category).filter(Boolean))];
  const on = list.filter((s) => s.active);
  const f = q.f || 'todos';
  const shown = list.filter((s) => (f === 'ativos' ? s.active : f === 'inativos' ? !s.active : true) && (!q.q || s.name.toLowerCase().includes(q.q.toLowerCase())) && (!q.cat || s.category === q.cat));
  const avg = (fn: (s: Service) => number) => (on.length ? Math.round(on.reduce((n, s) => n + fn(s), 0) / on.length) : 0);
  return (
    <main className="main pg-serv">
      <Top icon={<Scissors />} title="Serviços" sub="Gerencie os serviços da barbearia." quote={'Disciplina\ngera resultado.'}
        action={<Modal title="Novo serviço" className="btn gold" trigger={<><Plus size={16} />Novo serviço</>}><ServiceForm cats={cats} /></Modal>} />
          <div className="grid g4 serv-kpis">
            <Kpi valueFirst icon={<Scissors />} value={on.length} label="Serviços ativos" foot={<span className="green-t">{pct(on.length, list.length)}%</span>} />
            <Kpi valueFirst icon={<PauseCircle />} tone="gray" value={list.length - on.length} label="Serviços inativos" foot={`${pct(list.length - on.length, list.length)}%`} />
            <Kpi valueFirst icon={<CircleDollarSign />} value={brl(avg((s) => s.price_cents))} label="Preço médio" foot="dos ativos" />
            <Kpi valueFirst icon={<Clock />} tone="red" value={`${avg((s) => s.duration_min)} min`} label="Duração média" foot="dos ativos" />
          </div>
      <div className="grid cols-360">
        <div className="stack">
          <div className="row">
            <Tabs active={f} items={[['todos', `Todos (${list.length})`], ['ativos', `Ativos (${on.length})`], ['inativos', `Inativos (${list.length - on.length})`]].map(([key, label]) => ({ key, label, href: qs(q as any, { f: key }) }))} />
            <span className="grow" />
            <form className="searchbar" style={{ maxWidth: 270 }}><Search size={17} /><input name="q" defaultValue={q.q} placeholder="Buscar serviço…" aria-label="Buscar serviço" /><input type="hidden" name="f" value={f} /></form>
            <Menu className="btn" label="Filtrar por categoria" trigger={<><Filter size={16} />Filtros{q.cat ? `: ${q.cat}` : ''}</>}><Link href={qs(q as any, { cat: '' })}>Todas as categorias</Link>{cats.map((c) => <Link key={c} href={qs(q as any, { cat: c })}>{c}</Link>)}</Menu>
          </div>
          <section className="card serv-table">
            <BulkActive table="services" />
            <div className="tw"><table>
              <thead><tr><th className="check-col"><SelectAll name="sel" /></th><th>Serviço</th><th>Preço</th><th>Duração</th><th>Status</th><th>Ações</th></tr></thead>
              <tbody>{shown.map((s) => (
                <tr key={s.id}>
                  <td className="check-col"><input type="checkbox" name="sel" value={s.id} form="lote-services" aria-label={`Selecionar ${s.name}`} /></td>
                  <td><span className="person">{s.image ? <img src={s.image} alt="" className="serv-thumb" /> : <Avatar name={s.name} size={60} />}<span><b>{s.name}</b><small>{s.description}</small></span></span></td>
                  <td>{brl(s.price_cents)}</td><td><span className="row"><Clock size={17} />{s.duration_min} min</span></td>
                  <td><Badge tone={s.active ? 'green' : 'red'}>● {s.active ? 'Ativo' : 'Inativo'}</Badge></td>
                  <td><span className="row" style={{ flexWrap: 'nowrap' }}>
                    <Modal title={`Editar ${s.name}`} className="icon-btn boxed" label={`Editar ${s.name}`} trigger={<Pencil size={16} />}><ServiceForm s={s} cats={cats} /></Modal>
                    <Menu className="icon-btn boxed" trigger={<MoreHorizontal size={16} />}><Form action={toggleActive} quiet><input type="hidden" name="table" value="services" /><input type="hidden" name="id" value={s.id} /><Submit className="" confirm={s.active ? `Desativar ${s.name}? Ele deixa de aparecer para novos agendamentos; o histórico é mantido.` : undefined}>{s.active ? 'Desativar' : 'Ativar'}</Submit></Form></Menu>
                  </span></td>
                </tr>
              ))}</tbody>
            </table></div>
            {!shown.length && <Empty>Nenhum serviço.</Empty>}
          </section>
          <Card icon={<Lightbulb />} title="Dicas">
            <p className="tip-quote" aria-hidden>“Um bom serviço<br />sempre traz<br />um cliente de volta.”</p>
            <ul className="tips"><li>Mantenha os preços sempre atualizados.</li><li>Defina a duração média para organizar melhor a agenda.</li><li>Você pode ativar ou desativar serviços conforme a demanda.</li><li>Serviços desativados não aparecem na agenda, mas ficam salvos no sistema.</li></ul>
          </Card>
        </div>
        <div className="stack">
          <div className="promo" style={{ backgroundImage: 'linear-gradient(90deg,#0d0c0b 40%,transparent),url(/img/clipper.jpg)', backgroundSize: 'auto 100%' }}><h3>Corte,<br />estilo e<br /><span className="gold-t">atitude.</span></h3><p>Mais que um serviço, é confiança.</p></div>
          <Card icon={<Scissors />} title="Novo serviço"><ServiceForm cats={cats} /></Card>
        </div>
      </div>
    </main>
  );
}
