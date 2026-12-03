import Link from 'next/link';
import { CircleDollarSign, Gift, Megaphone, Pencil, Plus, Tag, Trophy, UserPlus, Users, BarChart3, CalendarDays, Trash2 } from '@/components/icons';
import { deleteCampaign, saveCampaign } from '@/app/actions/admin';
import { Form, Modal, Submit } from '@/components/client';
import { Bars, COLORS, Donut, Lines } from '@/components/charts';
import { period, PeriodPicker, qs } from '@/components/painel/common';
import { Top } from '@/components/painel/top';
import { SourceIcon } from '@/components/icons';
import { Card, Empty, Kpi, Tabs, Trend } from '@/components/ui';
import { staff } from '@/lib/auth';
import { all } from '@/lib/db';
import { addMonths, brl, diffDays, fmtDate, MON, moneyInput, monthEnd, pct, SOURCES, today } from '@/lib/format';
import { bySource, previous, summary } from '@/lib/services/stats';

type C = { id: number; name: string; channel: string; start_date: string | null; end_date: string | null; cost_cents: number; reach: number | null; clicks: number | null; notes: string; image: string; clients: number; revenue: number };
const CampaignForm = ({ c }: { c?: C }) => (
  <Form action={saveCampaign} className="stack" reset={!c}><input type="hidden" name="id" value={c?.id ?? ''} />
    <div className="form-grid">
      <label className="f">Nome<input name="name" defaultValue={c?.name} required /></label>
      <label className="f">Canal<input name="channel" defaultValue={c?.channel} list="canais" required /><datalist id="canais">{SOURCES.map((s) => <option key={s} value={s} />)}</datalist></label>
      <label className="f">Início<input type="date" name="start_date" defaultValue={c?.start_date ?? ''} /></label><label className="f">Fim<input type="date" name="end_date" defaultValue={c?.end_date ?? ''} /></label>
      <label className="f">Investimento (R$)<input name="cost" defaultValue={c ? moneyInput(c.cost_cents) : ''} /></label>
      <label className="f">Alcance (lançado por você)<input type="number" min={0} name="reach" defaultValue={c?.reach ?? ''} /></label>
      <label className="f">Cliques (lançado por você)<input type="number" min={0} name="clicks" defaultValue={c?.clicks ?? ''} /></label>
      <label className="f full">Material (imagem PNG, JPG ou WEBP até 2 MB)<input type="file" name="image" accept="image/png,image/jpeg,image/webp" /></label>
      {c?.image && <label className="c full"><input type="checkbox" name="removeImage" />Remover a imagem atual</label>}
      <label className="f full">Observações<textarea name="notes" defaultValue={c?.notes} /></label>
    </div>
    <p className="muted" style={{ fontSize: 12 }}>Não há integração com redes sociais: alcance e cliques são os números que você digitar.</p><Submit>Salvar campanha</Submit></Form>
);

export default async function Marketing({ searchParams }: { searchParams: Promise<{ aba?: string; periodo?: string; de?: string; ate?: string }> }) {
  await staff('marketing.manage');
  const q = await searchParams;
  const aba = ['origem', 'redes', 'campanhas', 'materiais'].includes(q.aba || '') ? q.aba! : 'geral';
  const p = period(q);
  const cur = summary(p.from, p.to), prev = summary(...previous(p.from, p.to));
  const src = bySource(p.from, p.to), psrc = bySource(...previous(p.from, p.to));
  const news = (l: typeof src) => l.reduce((n, s) => n + s.newClients, 0);
  const ref = (l: typeof src) => l.find((s) => s.name === 'Indicação');
  const byNew = src.filter((s) => s.newClients).sort((a, b) => b.newClients - a.newClients);
  const byRev = src.filter((s) => s.revenue).sort((a, b) => b.revenue - a.revenue);
  const perDay = (cur.clients / Math.max(1, diffDays(p.to > today() ? today() : p.to, p.from) + 1)).toFixed(1).replace('.', ',');
  const t = today();
  const hist = Array.from({ length: 9 }, (_, i) => { const a = addMonths(t, i - 8); return { label: MON[+a.slice(5, 7) - 1], n: bySource(a, monthEnd(a)).reduce((s, x) => s + x.newClients, 0) }; });
  const campaigns = all<C>(`SELECT k.*, (SELECT COUNT(*) FROM clients c WHERE c.campaign_id=k.id) clients,
    (SELECT COALESCE(SUM(a.total_cents),0) FROM attendances a JOIN clients c ON c.id=a.client_id WHERE c.campaign_id=k.id AND a.status='concluido') revenue FROM campaigns k ORDER BY k.id DESC`);
  const vs = 'vs. período anterior';
  const newCampaign = <Modal title="Nova campanha" className="btn gold wide" trigger={<><Plus size={16} />Nova campanha</>}><CampaignForm /></Modal>;
  const campaignTable = (
    <div className="tw"><table><thead><tr><th>Campanha</th><th>Canal</th><th>Período</th><th>Investimento</th><th>Alcance / cliques (manual)</th><th>Clientes</th><th>Faturamento</th><th /></tr></thead>
      <tbody>{campaigns.map((c) => <tr key={c.id}><td><span className="row" style={{ flexWrap: 'nowrap' }}>{c.image && <a href={c.image} target="_blank" rel="noreferrer" title="Abrir material"><img src={c.image} alt={`Material de ${c.name}`} width={38} height={38} style={{ objectFit: 'cover', borderRadius: 5 }} /></a>}{c.name}</span></td><td>{c.channel}</td><td>{fmtDate(c.start_date)} – {fmtDate(c.end_date)}</td><td>{brl(c.cost_cents)}</td><td>{c.reach ?? '—'} / {c.clicks ?? '—'}</td><td>{c.clients}</td><td>{brl(c.revenue)}</td><td><span className="row" style={{ flexWrap: 'nowrap' }}><Modal title="Editar campanha" className="icon-btn boxed" label={`Editar ${c.name}`} trigger={<Pencil size={14} />}><CampaignForm c={c} /></Modal><Form action={deleteCampaign} quiet><input type="hidden" name="id" value={c.id} /><Submit className="icon-btn boxed" title={`Excluir ${c.name}`} confirm={`Excluir a campanha ${c.name}? Os clientes continuam cadastrados, sem a associação.`}><Trash2 size={14} /></Submit></Form></span></td></tr>)}</tbody></table>{!campaigns.length && <Empty>Nenhuma campanha cadastrada.</Empty>}</div>
  );
  return (
    <main className="main chair pg-mkt">
      <Top icon={<Megaphone />} title="Marketing" sub="Atraia mais clientes. Fortaleça sua marca." quote={'Visibilidade\ntambém corta\ndistâncias.'} />
      <div className="row between" style={{ marginBottom: 14 }}>
        <Tabs active={aba} items={[['geral', 'Visão geral'], ['origem', 'Origem dos clientes'], ['redes', 'Redes sociais'], ['campanhas', 'Campanhas'], ['materiais', 'Materiais'], ['relatorios', 'Relatórios']].map(([key, label]) => ({ key, label, href: key === 'relatorios' ? '/painel/relatorios?aba=origem' : qs(q as any, { aba: key }) }))} />
        <PeriodPicker p={p} keep={{ aba }} />
      </div>
      {aba === 'geral' && (
        <div className="stack">
          <div className="grid g4">
            <Kpi valueFirst icon={<Users />} value={news(src)} label="Novos clientes" foot={<Trend cur={news(src)} prev={news(psrc)} label={vs} />} />
            <Kpi valueFirst icon={<CircleDollarSign />} value={brl(ref(src)?.revenue ?? 0)} label="Faturamento por indicação" foot={<Trend cur={ref(src)?.revenue ?? 0} prev={ref(psrc)?.revenue ?? 0} label={vs} />} />
            <Kpi valueFirst icon={<BarChart3 />} value={news(src) ? `${pct(ref(src)?.newClients ?? 0, news(src))}%` : '—'} label="Novos vindos de indicação" foot="sobre os cadastros do período" />
            <Kpi valueFirst icon={<UserPlus />} value={perDay} label="Clientes por dia (média)" foot={<Trend cur={cur.clients} prev={prev.clients} label={vs} />} />
          </div>
          <div className="grid g3">
            <Card icon={<Megaphone />} title="Origem dos clientes"><Donut size={178} data={byNew.map((s) => ({ name: s.name, value: s.newClients }))} center={String(news(src))} sub="novos clientes" /></Card>
            <Card icon={<Gift />} title="Novos clientes por origem">{byNew.length ? <Bars money={false} values height={152} data={byNew.slice(0, 5).map((s, i) => ({ label: s.name.split(' ')[0], value: s.newClients, color: COLORS[i] }))} /> : <Empty>Sem novos clientes no período.</Empty>}</Card>
            <Card icon={<Tag />} title="Faturamento por origem"><ul className="src-list">{byRev.slice(0, 5).map((s, i) => <li key={s.name}><SourceIcon name={s.name} /><span>{s.name}</span><div className="track"><div style={{ width: `${(s.revenue / byRev[0].revenue) * 100}%`, background: COLORS[i] }} /></div><b>{brl(s.revenue)}</b></li>)}</ul>{!byRev.length && <Empty>Sem dados.</Empty>}</Card>
          </div>
          <div className="grid g3">
            <Card icon={<CalendarDays />} title="Desempenho por mês" action={<span className="muted">Últimos 9 meses</span>}><Lines height={160} money={false} labels={hist.map((h) => h.label)} series={[{ name: 'Novos clientes', values: hist.map((h) => h.n), color: '#f0b575' }]} /></Card>
            <Card icon={<Trophy />} title="Top canais que mais faturam"><ol className="list">{byRev.slice(0, 5).map((s, i) => <li key={s.name}><i className={`rank r${i + 1}`}>{i + 1}</i><SourceIcon name={s.name} /><span className="grow">{s.name}</span><span>{brl(s.revenue)}</span></li>)}</ol>{!byRev.length && <Empty>Sem dados.</Empty>}</Card>
            <Card icon={<Tag />} title="Materiais de divulgação">
              <ul className="materials">{campaigns.slice(0, 3).map((c) => <li key={c.id}><Link href="?aba=campanhas" title={`${c.clients} cliente(s) associados`}><SourceIcon name={c.channel} /><span className="grow">{c.name}</span><small>Ver resultados ›</small></Link></li>)}</ul>
              {!campaigns.length && <Empty>Nenhuma campanha ainda.</Empty>}{newCampaign}
            </Card>
          </div>
          <p className="footline">“Clientes não aparecem por acaso.<br />Aparecem por estratégia.”</p>
        </div>
      )}
      {aba === 'origem' && <Card title={`Origem dos clientes • ${p.label}`} action={<a className="btn" href={`/api/export?tipo=origem&de=${p.from}&ate=${p.to}`}>Exportar CSV</a>}><table><thead><tr><th>Origem</th><th>Novos</th><th>Atendidos</th><th className="num">Faturamento</th></tr></thead><tbody>{src.map((s) => <tr key={s.name}><td>{s.name}</td><td>{s.newClients}</td><td>{s.served}</td><td className="num">{brl(s.revenue)}</td></tr>)}</tbody></table>{!src.length && <Empty>Sem dados.</Empty>}<p className="muted" style={{ marginTop: 10, fontSize: 12 }}>A origem é registrada no cadastro do cliente ou no agendamento pelo site.</p></Card>}
      {aba === 'redes' && <Card title="Redes sociais" sub="Sem integração: aparecem somente os números que você lançar nas campanhas.">{campaignTable}</Card>}
      {aba === 'materiais' && <Card title="Materiais de divulgação" sub="Imagens anexadas às campanhas. Clique para abrir ou baixar." action={<span style={{ width: 200 }}>{newCampaign}</span>}>
        <div className="gallery">{campaigns.filter((c) => c.image).map((c) => <figure key={c.id}><a href={c.image} target="_blank" rel="noreferrer"><img src={c.image} alt={`Material de ${c.name}`} /></a><figcaption><span className="grow">{c.name}</span><a className="btn sm" href={c.image} download>Baixar</a><Modal title="Editar campanha" className="btn sm" trigger="Editar"><CampaignForm c={c} /></Modal></figcaption></figure>)}</div>
        {!campaigns.some((c) => c.image) && <Empty>Nenhum material anexado. Crie ou edite uma campanha e envie uma imagem.</Empty>}</Card>}
      {aba === 'campanhas' && <Card title="Campanhas" action={<span style={{ width: 200 }}>{newCampaign}</span>}>{campaignTable}<p className="muted" style={{ marginTop: 10, fontSize: 12 }}>Associe clientes a campanhas na ficha do cliente.</p></Card>}
    </main>
  );
}
