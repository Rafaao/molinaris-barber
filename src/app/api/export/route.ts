import { currentUser } from '@/lib/auth';
import { all } from '@/lib/db';
import { addDays, fmtDate, fmtPhone, hhmm, isDate, monthStart, today } from '@/lib/format';
import { CLIENT_STATUS, clientList, clientStats, recovered, recoveryList, recoverySets } from '@/lib/services/clients';
import { attendanceList, bySource, topItems } from '@/lib/services/stats';
import type { Permission } from '@/lib/security';

const money = (c: number) => (c / 100).toFixed(2).replace('.', ',');
function csv(rows: (string | number)[][]) {
  // células iniciadas por = + - @ são neutralizadas para não virarem fórmulas no Excel
  const cell = (v: string | number) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  return '﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n');
}

export async function GET(req: Request) {
  const u = await currentUser();
  const q = new URL(req.url).searchParams;
  const type = q.get('tipo') || 'faturamento';
  const need: Permission[] = type === 'recuperacao' ? ['recovery.view'] : type === 'caixa' ? ['finance.view'] : type === 'clientes' ? ['clients.view', 'reports.view']
    : type === 'atendimentos' ? ['attendance.manage', 'attendance.own'] : ['reports.view'];
  if (!u || !need.some((p) => u.perms.has(p))) return new Response('Acesso negado', { status: 403 });
  const get = (k: string) => q.get(k) || '';
  const from = isDate(q.get('de')) ? q.get('de')! : monthStart(today());
  const to = isDate(q.get('ate')) ? q.get('ate')! : today();
  let rows: (string | number)[][];
  if (type === 'clientes' || type === 'recuperacao') {
    const everyone = clientStats();
    const aba = get('aba');
    if (type === 'recuperacao' && aba === 'recuperados') {
      return reply([['Nome', 'Telefone', 'Recuperado em', 'Voltou após (dias)'], ...recovered(addDays(today(), -29), today()).map((r) => [r.client.name, fmtPhone(r.client.phone), fmtDate(r.date), r.after])]);
    }
    const sets = recoverySets(everyone);
    const list = type === 'recuperacao' ? recoveryList(sets[(aba in sets ? aba : 'proximos') as keyof typeof sets], get('q'))
      : clientList({ aba, q: get('q'), status: get('status'), origem: get('origem'), freq: get('freq'), tag: get('tag'), ordem: get('ordem') }, everyone);
    rows = [['Nome', 'Telefone', 'Origem', 'Visitas', 'Total gasto', 'Última visita', 'Frequência (dias)', 'Próximo retorno', 'Status'],
      ...list.map((c) => [c.name, fmtPhone(c.phone), c.source, c.visits, money(c.spent), fmtDate(c.last), c.frequency ?? 'sem dados', fmtDate(c.nextReturn), c.active ? CLIENT_STATUS[c.status] : 'Arquivado'])];
  } else if (type === 'atendimentos') {
    const { rows: list } = attendanceList({ from: isDate(get('de')) ? get('de') : '', to: isDate(get('ate')) ? get('ate') : '', term: get('busca').trim().slice(0, 60),
      status: ['concluido', 'estornado'].includes(get('st')) ? get('st') : '', barberId: u.perms.has('attendance.manage') ? undefined : u.barber_id ?? 0 });
    rows = [['Data', 'Hora', 'Atendimento', 'Cliente', 'Profissional', 'Itens', 'Pagamento', 'Desconto', 'Total', 'Status'],
      ...list.map((a) => [fmtDate(a.date), hhmm(a.time_min), a.id, a.client || 'Avulso', a.barber, a.items, a.methods, money(a.discount_cents), money(a.total_cents), a.status])];
  } else if (type === 'servicos' || type === 'produtos') {
    rows = [['Nome', 'Quantidade', 'Faturamento', 'Custo'], ...topItems(type === 'servicos' ? 'service' : 'product', from, to).map((r) => [r.name, r.qty, money(r.value), money(r.cost)])];
  } else if (type === 'origem') {
    rows = [['Origem', 'Clientes novos', 'Clientes atendidos', 'Faturamento'], ...bySource(from, to).map((r) => [r.name, r.newClients, r.served, money(r.revenue)])];
  } else if (type === 'caixa') {
    rows = [['Data', 'Hora', 'Tipo', 'Origem', 'Descrição', 'Forma', 'Valor'],
      ...all('SELECT * FROM cash_entries WHERE date BETWEEN ? AND ? ORDER BY date, time_min, id', from, to).map((e) => [fmtDate(e.date), hhmm(e.time_min), e.kind, e.origin, e.description, e.method_name, money(e.amount_cents)])];
  } else {
    rows = [['Data', 'Hora', 'Atendimento', 'Cliente', 'Profissional', 'Itens', 'Subtotal', 'Desconto', 'Total', 'Status'],
      ...all(`SELECT a.*, c.name client, b.name barber, (SELECT group_concat(name || ' x' || qty, ', ') FROM attendance_items i WHERE i.attendance_id=a.id) items
        FROM attendances a LEFT JOIN clients c ON c.id=a.client_id JOIN barbers b ON b.id=a.barber_id WHERE a.date BETWEEN ? AND ? ORDER BY a.date, a.time_min`, from, to)
        .map((a) => [fmtDate(a.date), hhmm(a.time_min), a.id, a.client || 'Avulso', a.barber, a.items, money(a.subtotal_cents), money(a.discount_cents), money(a.total_cents), a.status])];
  }
  return reply(rows);

  function reply(r: (string | number)[][]) {
    const name = type === 'clientes' || type === 'recuperacao' ? `${type}-${today()}` : `${type}-${from}-a-${to}`;
    return new Response(csv(r), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}.csv"` } });
  }
}
