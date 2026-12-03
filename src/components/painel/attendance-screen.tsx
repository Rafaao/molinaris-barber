import Link from 'next/link';
import { redirect } from 'next/navigation';
import { randomUUID } from 'node:crypto';
import { Download, History, Plus, Scissors } from '@/components/icons';
import { Checkout } from './checkout';
import { Pager, qs } from './common';
import { Top } from './top';
import { Card, Empty, StatusBadge } from '@/components/ui';
import { can, staff } from '@/lib/auth';
import { all } from '@/lib/db';
import { brl, fmtDate, hhmm, isDate, today } from '@/lib/format';
import { activeBarbers, activeServices, appointmentById, serviceIdsOf } from '@/lib/services/booking';
import { attendanceList } from '@/lib/services/stats';
import { clientStats, OWN_CLIENTS } from '@/lib/services/clients';

export type AttQuery = { agendamento?: string; cliente?: string; pagina?: string; busca?: string; de?: string; ate?: string; st?: string };

export async function AttendanceScreen({ q }: { q: AttQuery }) {
  const u = await staff('attendance.manage', 'attendance.own');
  const mine = !can(u, 'attendance.manage');
  const appt = q.agendamento ? appointmentById(Number(q.agendamento) || 0) : undefined;
  if (appt && mine && appt.barber_id !== u.barber_id) redirect('/painel/sem-acesso');
  const barbers = activeBarbers().filter((b) => !mine || b.id === u.barber_id);
  // barbeiro sem acesso à base de clientes só enxerga quem já está na própria agenda
  const clients = (mine && !can(u, 'clients.view') ? clientStats(OWN_CLIENTS, u.barber_id ?? 0, u.barber_id ?? 0) : clientStats())
    .map((c) => ({ id: c.id, name: c.name, phone: c.phone, photo: c.photo, last: c.last, days: c.daysSince, frequency: c.frequency, spent: c.spent, ticket: c.ticket, visits: c.visits, notes: c.notes }));
  const lines = appt ? all('SELECT * FROM appointment_services WHERE appointment_id = ?', appt.id) : [];
  const services = activeServices().map((s) => ({ id: s.id, name: s.name, price: (lines.find((l) => l.service_id === s.id)?.price_cents ?? s.price_cents) as number, duration: s.duration_min, image: s.image }));
  for (const l of lines) if (!services.some((s) => s.id === l.service_id)) services.push({ id: l.service_id, name: l.name, price: l.price_cents, duration: l.duration_min, image: '' });
  const products = all('SELECT * FROM products WHERE active = 1 ORDER BY featured DESC, id').map((p) => ({ id: p.id, name: p.name, price: p.price_cents, image: p.image, qty: p.qty }));
  const methods = all('SELECT id, name FROM payment_methods WHERE active = 1 ORDER BY sort, id') as { id: number; name: string }[];
  const filter = { from: isDate(q.de) ? q.de : '', to: isDate(q.ate) ? q.ate : '', term: (q.busca || '').trim().slice(0, 60), status: ['concluido', 'estornado'].includes(q.st || '') ? q.st! : '' };
  const scope = mine ? u.barber_id ?? 0 : undefined;
  const per = 15, total = attendanceList({ ...filter, barberId: scope }, 0).total;
  const pages = Math.max(1, Math.ceil(total / per)), page = Math.min(pages, Math.max(1, Number(q.pagina) || 1));
  const recent = attendanceList({ ...filter, barberId: scope }, per, (page - 1) * per).rows;
  const keep = { busca: filter.term, de: filter.from, ate: filter.to, st: filter.status, cliente: q.cliente };
  const csvHref = `/api/export${qs({ tipo: 'atendimentos', ...keep, cliente: undefined }, {})}`;
  const done = appt?.status === 'concluido';
  return (
    <main className="main pg-att">
      <Top icon={<Scissors />} title="Atendimento" sub="Registre o atendimento de forma rápida e completa." quote={'Disciplina\ngera resultado.'}
        action={<Link className="btn gold" href="/painel/atendimentos/novo"><Plus size={16} />Novo atendimento</Link>} />
      {done ? <p className="msg ok">Este agendamento já foi concluído. <Link className="link" href="/painel/atendimentos">Voltar</Link></p>
        : !barbers.length ? <Card title="Falta configurar"><p>Cadastre um profissional ativo em Configurações{mine ? ' e vincule ao seu usuário' : ''}.</p></Card>
        : <Checkout key={`${appt?.id}-${q.cliente}`} idemKey={randomUUID()} clients={clients} services={services} products={products} methods={methods} barbers={barbers}
          lockBarber={mine} canNew={can(u, 'clients.manage')} canView={can(u, 'clients.view')} canNegative={can(u, 'stock.override')} today={today()}
          init={{ clientId: appt?.client_id ?? (Number(q.cliente) || 0), barberId: appt?.barber_id ?? barbers[0].id, services: lines.map((l) => l.service_id), appointmentId: appt?.id ?? null, date: today() }} />}
      <div style={{ marginTop: 12 }}>
        <Card icon={<History />} title={`Histórico de atendimentos (${total})`} action={<a className="btn" href={csvHref}><Download size={15} />CSV</a>}>
          <form className="row filters-row" style={{ marginBottom: 10 }}>
            <input name="busca" defaultValue={filter.term} placeholder="Cliente, profissional ou item" aria-label="Buscar no histórico" style={{ maxWidth: 260 }} />
            <label className="c">De<input type="date" name="de" defaultValue={filter.from} /></label>
            <label className="c">Até<input type="date" name="ate" defaultValue={filter.to} /></label>
            <select name="st" defaultValue={filter.status} aria-label="Status" style={{ maxWidth: 170 }}><option value="">Todos os status</option><option value="concluido">Concluídos</option><option value="estornado">Estornados</option></select>
            <button className="btn gold">Filtrar</button>
            {(filter.term || filter.from || filter.to || filter.status) && <Link className="btn" href="?">Limpar</Link>}
          </form>
          <div className="tw"><table><thead><tr><th>Data</th><th>Cliente</th><th>Itens</th><th>Profissional</th><th>Total</th><th>Status</th><th /></tr></thead>
            <tbody>{recent.map((a) => <tr key={a.id}><td>{fmtDate(a.date)} {hhmm(a.time_min)}</td><td>{a.client || 'Avulso'}</td><td>{a.items}</td><td>{a.barber}</td><td>{brl(a.total_cents)}</td><td><StatusBadge status={a.status} /></td><td><Link className="btn sm" href={`/painel/atendimentos/${a.id}`}>Abrir</Link></td></tr>)}</tbody></table></div>
          {!recent.length && <Empty>Nenhum atendimento encontrado.</Empty>}
          {pages > 1 && <Pager page={page} pages={pages} href={(n) => qs(keep, { pagina: n })} />}
        </Card>
      </div>
    </main>
  );
}
