import Link from 'next/link';
import { Box, Boxes, CircleAlert, Coins, Filter, MoreHorizontal, Package, Plus, Search, ShoppingBag } from '@/components/icons';
import { toggleActive } from '@/app/actions/admin';
import { Form, Menu, Modal, Select, SelectAll, Submit } from '@/components/client';
import { BulkActive } from '@/components/painel/bulk-active';
import { Donut } from '@/components/charts';
import { Pager, qs } from '@/components/painel/common';
import { Prod, ProductForm, StockForm } from '@/components/painel/product-form';
import { Top } from '@/components/painel/top';
import { Badge, Card, Empty, More, Tabs } from '@/components/ui';
import { can, staff } from '@/lib/auth';
import { all } from '@/lib/db';
import { brl } from '@/lib/format';
import { minQty, stockState } from '@/lib/services/sales';
import { getSetting } from '@/lib/settings';

const Thumb = ({ src, s = 40 }: { src: string; s?: number }) => (src ? <img src={src} alt="" width={s} height={s} style={{ width: s, height: s, objectFit: 'cover', borderRadius: 5 }} /> : <span className="avatar ini" style={{ width: s, height: s, borderRadius: 5 }}><Package size={s / 2} /></span>);

export default async function Produtos({ searchParams }: { searchParams: Promise<{ aba?: string; q?: string; cat?: string; st?: string; pagina?: string; por?: string }> }) {
  const u = await staff('products.manage');
  const q = await searchParams;
  const def = getSetting('stock').defaultMin;
  const list = all<Prod & { sold: number }>(`SELECT p.*, COALESCE((SELECT SUM(i.qty) FROM attendance_items i JOIN attendances a ON a.id=i.attendance_id WHERE i.kind='product' AND i.ref_id=p.id AND a.status='concluido'),0) sold FROM products p ORDER BY p.featured DESC, p.id`);
  const cats = [...new Set(list.map((p) => p.category).filter(Boolean))];
  const aba = q.aba || 'todos';
  const low = list.filter((p) => p.active && stockState(p, def) === 'baixo'), none = list.filter((p) => p.active && p.qty <= 0);
  let shown = list.filter((p) => (!q.q || `${p.name} ${p.category}`.toLowerCase().includes(q.q.toLowerCase())) && (!q.cat || p.category === q.cat)
    && (!q.st || (q.st === 'ativo' ? p.active : q.st === 'inativo' ? !p.active : stockState(p, def) === q.st)) && (aba !== 'baixo' || (p.active && stockState(p, def) !== 'ok')));
  if (aba === 'vendidos') shown = [...shown].sort((a, b) => b.sold - a.sold);
  if (aba === 'estoque') shown = [...shown].sort((a, b) => a.qty - b.qty);
  if (aba === 'categorias') shown = [...shown].sort((a, b) => a.category.localeCompare(b.category));
  const per = [10, 12, 25, 50].includes(Number(q.por)) ? Number(q.por) : 10;
  const pages = Math.max(1, Math.ceil(shown.length / per)), page = Math.min(pages, Math.max(1, Number(q.pagina) || 1));
  const rows = shown.slice((page - 1) * per, page * per);
  const top = [...list].filter((p) => p.sold).sort((a, b) => b.sold - a.sold).slice(0, 5);
  const value = list.reduce((n, p) => n + Math.max(0, p.qty) * p.cost_cents, 0);
  const movements = aba === 'estoque' ? all('SELECT m.*, p.name FROM stock_movements m JOIN products p ON p.id=m.product_id ORDER BY m.id DESC LIMIT 20') : [];
  return (
    <main className="main pg-prod">
      <Top icon={<ShoppingBag />} title="Produtos" sub="Controle seu estoque e aumente sua lucratividade." quote={'Qualidade\ntambém faz parte\nda experiência.'}
        action={<Modal title="Novo produto" className="btn gold" trigger={<><Plus size={16} />Novo produto</>}><ProductForm cats={cats} /></Modal>} />
      <div className="grid cols-360" style={{ gridTemplateColumns: undefined }}>
        <div className="stack">
          <Tabs active={aba} items={[['todos', 'Todos os produtos'], ['categorias', 'Categorias'], ['estoque', 'Estoque'], ['baixo', `❗ Estoque baixo (${low.length + none.length})`], ['vendidos', 'Mais vendidos'], ['relatorios', 'Relatórios']].map(([key, label]) => ({ key, label, href: key === 'relatorios' ? '/painel/relatorios?aba=produtos' : qs({ aba: key }, {}) }))} />
          <div className="card row" style={{ padding: 7 }}>
            <form className="searchbar" style={{ maxWidth: 'none' }}><Search size={17} /><input name="q" defaultValue={q.q} placeholder="Buscar produto (nome ou categoria)" aria-label="Buscar produto" /><input type="hidden" name="aba" value={aba} /></form>
            <span style={{ width: 180 }}><Select param="cat" label="Categoria" value={q.cat || ''} options={[['', 'Todas as categorias'], ...cats.map((c) => [c, c] as [string, string])]} /></span>
            <span style={{ width: 164 }}><Select param="st" label="Status" value={q.st || ''} options={[['', 'Todos os status'], ['ativo', 'Ativos'], ['inativo', 'Inativos'], ['baixo', 'Estoque baixo'], ['sem', 'Sem estoque']]} /></span>
            <Menu className="btn filters" label="Ordenar e limpar filtros" trigger={<><Filter size={16} />Filtros</>}><Link href="?aba=estoque">Menor estoque primeiro</Link><Link href="?aba=vendidos">Mais vendidos primeiro</Link><Link href="?aba=categorias">Agrupar por categoria</Link><Link href="/painel/produtos">Limpar filtros</Link></Menu>
          </div>
          <section className="card">
            <div className="row between" style={{ margin: '2px 8px 8px' }}><h2 style={{ fontSize: 16 }}>{shown.length} produtos cadastrados</h2><BulkActive table="products" /></div>
            <div className="tw"><table>
              <thead><tr><th className="check-col"><SelectAll name="sel" /></th><th>Produto</th><th /><th>Categoria</th><th>Estoque</th><th>Custo</th><th>Preço</th><th>Margem</th><th>Vendas</th><th>Status</th><th>Ação</th></tr></thead>
              <tbody>{rows.map((p) => {
                const s = stockState(p, def);
                return (
                  <tr key={p.id}>
                    <td className="check-col"><input type="checkbox" name="sel" value={p.id} form="lote-products" aria-label={`Selecionar ${p.name}`} /></td>
                    <td style={{ width: 52 }}><Thumb src={p.image} /></td>
                    <td><Link href={`/painel/produtos/${p.id}`}>{p.name}</Link></td><td className="muted">{p.category || '—'}</td>
                    <td><b className={s === 'ok' ? 'green-t' : s === 'baixo' && p.qty > minQty(p, def) / 2 ? 'gold-t' : 'red-t'} style={{ fontWeight: 500, fontSize: 14 }}>{p.qty}</b></td>
                    <td>{brl(p.cost_cents)}</td><td>{brl(p.price_cents)}</td><td>{p.cost_cents ? `${Math.round(((p.price_cents - p.cost_cents) / p.cost_cents) * 100)}%` : '—'}</td><td>{p.sold}</td>
                    <td>{!p.active ? <Badge>● Inativo</Badge> : s === 'sem' ? <Badge tone="sem">● Sem estoque</Badge> : s === 'baixo' ? <Badge tone="baixo">● Estoque baixo</Badge> : <Badge tone="green">● Ativo</Badge>}</td>
                    <td><Menu trigger={<MoreHorizontal size={16} />}>
                      <Modal title={`Editar ${p.name}`} className="" trigger="Editar"><ProductForm p={p} cats={cats} /></Modal>
                      <Modal title={`Estoque de ${p.name} (${p.qty})`} className="" trigger="Entrada / baixa"><StockForm id={p.id} canNegative={can(u, 'stock.override')} /></Modal>
                      <Link href={`/painel/produtos/${p.id}`}>Histórico</Link>
                      <Form action={toggleActive} quiet><input type="hidden" name="table" value="products" /><input type="hidden" name="id" value={p.id} /><Submit className="" confirm={p.active ? `Desativar ${p.name}? Ele sai da venda e da vitrine; o histórico é mantido.` : undefined}>{p.active ? 'Desativar' : 'Ativar'}</Submit></Form>
                    </Menu></td>
                  </tr>
                );
              })}</tbody>
            </table></div>
            {!rows.length && <Empty>Nenhum produto encontrado.</Empty>}
            <Pager first page={page} pages={pages} per={per} perParam href={(p) => qs(q as any, { pagina: p })} />
          </section>
          {aba === 'estoque' && <Card icon={<Boxes />} title="Últimas movimentações"><table><thead><tr><th>Produto</th><th>Tipo</th><th>Qtd</th><th>Saldo</th><th>Observação</th></tr></thead><tbody>{movements.map((m) => <tr key={m.id}><td>{m.name}</td><td>{m.kind}</td><td className={m.delta > 0 ? 'green-t' : 'red-t'}>{m.delta > 0 ? '+' : ''}{m.delta}</td><td>{m.qty_after}</td><td className="muted">{m.note}</td></tr>)}</tbody></table></Card>}
        </div>
        <div className="stack">
          <Card title="Visão geral do estoque">
            <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="box row"><Box className="gold-t" /><span><b>{list.length}</b><br /><small className="muted">Produtos cadastrados</small></span></div>
              <div className="box row"><Box className="red-t" /><span><b>{low.length}</b><br /><small className="muted">Estoque baixo</small></span></div>
              <div className="box row"><CircleAlert className="red-t" /><span><b>{none.length}</b><br /><small className="muted">Sem estoque</small></span></div>
              <div className="box row"><Coins className="gold-t" /><span><b>{brl(value)}</b><br /><small className="muted">Estoque a custo</small></span></div>
            </div>
          </Card>
          <Card icon={<Boxes />} title="Categorias"><Donut size={135} colors={['#f0b575', '#d9a46c', '#9cbcf0', '#4d84d5', '#a9adb5', '#6f8f78']} data={cats.map((c) => ({ name: c, value: list.filter((p) => p.category === c).length }))} center={String(list.length)} sub="produtos" /></Card>
          <Card icon={<ShoppingBag />} title="Produtos mais vendidos" action={<More href="?aba=vendidos" />}>
            <ul className="list">{top.map((p, i) => <li key={p.id} style={{ padding: '4px 0' }}><i className={`rank r${i + 1}`}>{i + 1}</i><Thumb src={p.image} s={28} /><span className="grow">{p.name}</span><span className="muted">{p.sold} vendas</span></li>)}</ul>
            {!top.length && <Empty>Sem vendas ainda.</Empty>}
          </Card>
          <Card icon={<Package />} title={<>Estoque baixo <span className="red-t">({low.length + none.length})</span></>} action={<More href="?aba=baixo" />}>
            <ul className="list">{[...none, ...low].slice(0, 4).map((p) => <li key={p.id} style={{ padding: '5px 0' }}><Thumb src={p.image} s={34} /><span className="grow">{p.name}</span><span>{p.qty} un.</span><Modal title={`Repor ${p.name}`} className="btn sm line" trigger="Repor"><StockForm id={p.id} canNegative={false} /></Modal></li>)}</ul>
            {!low.length && !none.length && <Empty>Estoque em ordem.</Empty>}
          </Card>
        </div>
      </div>
    </main>
  );
}
