import Link from 'next/link';
import { SearchBar } from '@/components/painel/sidebar';
import { UserArea } from '@/components/painel/top';
import { Card, Empty, StatusBadge } from '@/components/ui';
import { can, staff } from '@/lib/auth';
import { all } from '@/lib/db';
import { brl, fmtDate, fmtPhone, hhmm } from '@/lib/format';
import { appointments } from '@/lib/services/booking';

export default async function Busca({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const u = await staff();
  const q = ((await searchParams).q || '').trim().slice(0, 60);
  const like = `%${q.replace(/[%_]/g, '')}%`, digits = q.replace(/\D/g, '');
  const clients = q && can(u, 'clients.view') ? all('SELECT * FROM clients WHERE active=1 AND (name LIKE ? OR (? <> \'\' AND phone LIKE ?)) LIMIT 20', like, digits, `%${digits}%`) : [];
  const appts = q && can(u, 'agenda.view', 'agenda.own') ? appointments(`c.name LIKE ? ${can(u, 'agenda.view') ? '' : 'AND a.barber_id = ' + (Number(u.barber_id) || 0)}`, like).reverse().slice(0, 20) : [];
  const products = q && can(u, 'products.manage') ? all('SELECT * FROM products WHERE name LIKE ? LIMIT 20', like) : [];
  return (
    <main className="main">
      <div className="topline"><SearchBar initial={q} /><span className="who"><UserArea full /></span></div>
      <h1 style={{ fontSize: 22, marginBottom: 14 }}>Resultados para “{q}”</h1>
      <div className="stack">
        {clients.length > 0 && <Card title="Clientes"><ul className="list">{clients.map((c) => <li key={c.id}><Link href={`/painel/clientes/${c.id}`}>{c.name}<small>{fmtPhone(c.phone)}</small></Link></li>)}</ul></Card>}
        {appts.length > 0 && <Card title="Agendamentos"><ul className="list">{appts.map((a) => <li key={a.id}><Link className="grow" href={`/painel/agenda/${a.id}`}>{a.client_name}<small>{fmtDate(a.date)} {hhmm(a.start_min)} • {a.services}</small></Link><StatusBadge status={a.status} /></li>)}</ul></Card>}
        {products.length > 0 && <Card title="Produtos"><ul className="list">{products.map((p) => <li key={p.id}><Link className="grow" href={`/painel/produtos/${p.id}`}>{p.name}<small>{p.qty} em estoque</small></Link>{brl(p.price_cents)}</li>)}</ul></Card>}
        {!clients.length && !appts.length && !products.length && <Empty>{q ? 'Nada encontrado.' : 'Digite para buscar.'}</Empty>}
      </div>
    </main>
  );
}
