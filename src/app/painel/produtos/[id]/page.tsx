import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Package } from '@/components/icons';
import { Prod, ProductForm, StockForm } from '@/components/painel/product-form';
import { Top } from '@/components/painel/top';
import { Card, Empty } from '@/components/ui';
import { can, staff } from '@/lib/auth';
import { all, one } from '@/lib/db';
import { fmtStamp } from '@/lib/format';

export default async function Produto({ params }: { params: Promise<{ id: string }> }) {
  const u = await staff('products.manage');
  const p = one<Prod>('SELECT * FROM products WHERE id = ?', Number((await params).id) || 0);
  if (!p) notFound();
  const mov = all('SELECT m.*, u.name user FROM stock_movements m LEFT JOIN users u ON u.id=m.user_id WHERE product_id=? ORDER BY m.id DESC LIMIT 100', p.id);
  const cats = all('SELECT DISTINCT category c FROM products WHERE category <> \'\'').map((r) => r.c as string);
  return (
    <main className="main">
      <Top icon={<Package />} title={p.name} sub={`${p.qty} unidade(s) em estoque`} action={<Link className="btn" href="/painel/produtos">Voltar</Link>} />
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <Card title="Dados do produto"><ProductForm p={p} cats={cats} /></Card>
        <div className="stack">
          <Card title="Entrada ou baixa de estoque"><StockForm id={p.id} canNegative={can(u, 'stock.override')} /></Card>
          <Card title="Histórico de estoque">
            <div className="tw"><table><thead><tr><th>Quando</th><th>Tipo</th><th>Qtd</th><th>Saldo</th><th>Por</th><th>Observação</th></tr></thead>
              <tbody>{mov.map((m) => <tr key={m.id}><td>{fmtStamp(m.created_at)}</td><td>{m.kind}</td><td className={m.delta > 0 ? 'green-t' : 'red-t'}>{m.delta > 0 ? '+' : ''}{m.delta}</td><td>{m.qty_after}</td><td>{m.user || '—'}</td><td className="muted">{m.note}</td></tr>)}</tbody></table></div>
            {!mov.length && <Empty>Sem movimentações.</Empty>}
          </Card>
        </div>
      </div>
    </main>
  );
}
