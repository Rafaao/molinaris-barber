import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Receipt } from '@/components/icons';
import { voidAction } from '@/app/actions/admin';
import { Form, Print, Submit } from '@/components/client';
import { WaButton } from '@/components/painel/common';
import { Top } from '@/components/painel/top';
import { Card, StatusBadge } from '@/components/ui';
import { can, staff } from '@/lib/auth';
import { all, one } from '@/lib/db';
import { brl, fmtDate, hhmm } from '@/lib/format';

export default async function Atendimento({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ novo?: string }> }) {
  const u = await staff('attendance.manage', 'attendance.own');
  const a = one(`SELECT a.*, c.name client, b.name barber FROM attendances a LEFT JOIN clients c ON c.id=a.client_id JOIN barbers b ON b.id=a.barber_id WHERE a.id=?`, Number((await params).id) || 0);
  if (!a) notFound();
  if (!can(u, 'attendance.manage') && a.barber_id !== u.barber_id) redirect('/painel/sem-acesso');
  const { novo } = await searchParams;
  const items = all('SELECT * FROM attendance_items WHERE attendance_id=?', a.id);
  const pays = all('SELECT * FROM payments WHERE attendance_id=?', a.id);
  const points = one('SELECT COALESCE(SUM(points),0) n FROM club_ledger WHERE attendance_id=?', a.id)!.n;
  return (
    <main className="main">
      <Top icon={<Receipt />} title={`Atendimento #${a.id}`} sub={`${fmtDate(a.date)} às ${hhmm(a.time_min)} • ${a.barber}`} />
      <div className="stack" style={{ maxWidth: 720 }}>
        {novo && <p className="msg ok" role="status">{novo === 'ja' ? 'Este atendimento já tinha sido registrado; nada foi duplicado.' : "Atendimento concluído: histórico, caixa, estoque e Molinari's Club atualizados."}</p>}
        <Card title={a.client || 'Cliente avulso'} action={<StatusBadge status={a.status} />}>
          <table><thead><tr><th>Item</th><th>Qtd</th><th className="num">Valor</th><th className="num">Com desconto</th></tr></thead>
            <tbody>{items.map((i) => <tr key={i.id}><td>{i.name}</td><td>{i.qty}</td><td className="num">{brl(i.total_cents)}</td><td className="num">{brl(i.net_cents)}</td></tr>)}</tbody></table>
          <div className="line-i"><span>Subtotal</span><span>{brl(a.subtotal_cents)}</span></div>
          <div className="line-i"><span>Desconto</span><span>{brl(a.discount_cents)}</span></div>
          {pays.map((p) => <div key={p.id} className="line-i"><span>Pagamento • {p.method_name}</span><span>{brl(p.amount_cents)}</span></div>)}
          <div className="total"><span>Total</span><b>{brl(a.total_cents)}</b></div>
          {points !== 0 && <p className="muted" style={{ marginTop: 8 }}>Pontos no Molinari's Club: {points}</p>}
          {a.status === 'estornado' && <p className="msg err">Estornado. Motivo: {a.void_reason}</p>}
        </Card>
        <div className="row">
          <Link className="btn" href="/painel/atendimentos">Voltar</Link><Print />
          {a.client_id && <WaButton id={a.client_id} kind="pos">Pós-atendimento</WaButton>}
        </div>
        {a.status === 'concluido' && can(u, 'attendance.void') && (
          <Card title="Estornar atendimento" sub="Mantém o histórico e lança o inverso no estoque, caixa e pontos.">
            <Form action={voidAction} className="row"><input type="hidden" name="id" value={a.id} /><input name="reason" placeholder="Motivo do estorno" aria-label="Motivo" required style={{ maxWidth: 380 }} /><Submit className="btn red" confirm="Confirmar o estorno deste atendimento?">Estornar</Submit></Form>
          </Card>
        )}
      </div>
    </main>
  );
}
