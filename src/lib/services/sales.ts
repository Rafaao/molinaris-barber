import { all, one, run, tx, UserError } from '../db.ts';
import { isDate, nowLocal, stamp } from '../format.ts';
import { getSetting } from '../settings.ts';

/* ---------- estoque ---------- */
export function moveStock(productId: number, delta: number, kind: string, note: string, o: { userId?: number; attendanceId?: number; allowNegative?: boolean } = {}) {
  return tx(() => {
    const p = one('SELECT * FROM products WHERE id = ?', productId);
    if (!p) throw new UserError('Produto não encontrado.');
    if (!Number.isInteger(delta) || delta === 0) throw new UserError('Informe uma quantidade válida.');
    const after = p.qty + delta;
    if (after < 0 && delta < 0 && !o.allowNegative) throw new UserError(`Estoque insuficiente de ${p.name}: há ${p.qty} unidade(s).`);
    run('UPDATE products SET qty = ? WHERE id = ?', after, productId);
    run('INSERT INTO stock_movements (product_id, delta, qty_after, kind, note, attendance_id, user_id, created_at) VALUES (?,?,?,?,?,?,?,?)',
      productId, delta, after, kind, note, o.attendanceId ?? null, o.userId ?? null, stamp());
    return after;
  });
}
export const minQty = (p: { min_qty: number | null }, def = getSetting('stock').defaultMin) => p.min_qty ?? def;
export function stockState(p: { qty: number; min_qty: number | null }, def?: number): 'sem' | 'baixo' | 'ok' {
  return p.qty <= 0 ? 'sem' : p.qty <= minQty(p, def) ? 'baixo' : 'ok';
}

/* ---------- Molinari's Club ---------- */
export function pointsFor(serviceNet: number, productNet: number, cfg = getSetting('club')) {
  if (!cfg.enabled) return 0;
  const base = serviceNet + (cfg.productsCount ? productNet : 0);
  if (base <= 0 || base < cfg.minSpendCents) return 0;
  return cfg.mode === 'visit' ? cfg.pointsPerVisit : Math.floor((base / 100) * cfg.pointsPerReal);
}
export type ClubStatus = { balance: number; earned: number; level: { name: string; min_points: number; benefits: string } | null; next: { name: string; cost_points: number } | null };
export function clubStatus(clientId: number): ClubStatus {
  const s = one(`SELECT COALESCE(SUM(points),0) balance, COALESCE(SUM(CASE WHEN kind IN ('ganho','estorno','ajuste') THEN points ELSE 0 END),0) earned
    FROM club_ledger WHERE client_id = ?`, clientId)!;
  const levels = all('SELECT * FROM club_levels ORDER BY min_points');
  const level = [...levels].reverse().find((l) => s.earned >= l.min_points) ?? null;
  const rewards = all('SELECT * FROM club_rewards WHERE active = 1 ORDER BY cost_points');
  const next = rewards.find((r) => r.cost_points > s.balance) ?? rewards.at(-1) ?? null;
  return { balance: s.balance, earned: s.earned, level, next };
}
export function redeem(clientId: number, rewardId: number, userId: number) {
  tx(() => {
    if (!getSetting('club').enabled) throw new UserError("O Molinari's Club está desativado.");
    const r = one('SELECT * FROM club_rewards WHERE id = ? AND active = 1', rewardId);
    if (!r) throw new UserError('Recompensa indisponível.');
    const s = clubStatus(clientId);
    if (s.balance < r.cost_points) throw new UserError(`Saldo insuficiente: faltam ${r.cost_points - s.balance} ponto(s).`);
    if (s.earned < r.min_level_points) throw new UserError('O cliente ainda não atingiu o nível exigido.');
    run("INSERT INTO club_ledger (client_id, points, kind, reward_id, description, user_id, created_at) VALUES (?,?,'resgate',?,?,?,?)",
      clientId, -r.cost_points, r.id, r.name, userId, stamp());
  });
}

/* ---------- atendimento e pagamento ---------- */
export type CheckoutInput = {
  key: string; appointmentId?: number | null; clientId?: number | null; barberId: number; date?: string;
  services: { id: number; qty: number }[]; products: { id: number; qty: number }[];
  discount: { type: 'value' | 'percent'; amount: number }; // value em centavos, percent 0-100
  payments: { methodId: number; amount: number }[]; notes?: string; userId?: number; allowNegativeStock?: boolean;
};

export function computeTotals(lines: { kind: string; qty: number; unit: number }[], discount: CheckoutInput['discount']) {
  const subtotal = lines.reduce((s, l) => s + l.qty * l.unit, 0);
  if (!Number.isFinite(discount.amount) || discount.amount < 0) throw new UserError('Desconto inválido.');
  if (discount.type === 'percent' && discount.amount > 100) throw new UserError('O desconto não pode passar de 100%.');
  const off = discount.type === 'percent' ? Math.round((subtotal * discount.amount) / 100) : Math.round(discount.amount);
  if (off > subtotal) throw new UserError('O desconto é maior que o subtotal.');
  // rateio do desconto entre os itens, sem perder centavos
  let acc = 0, accOff = 0;
  const nets = lines.map((l) => {
    acc += l.qty * l.unit;
    const target = subtotal ? Math.round((off * acc) / subtotal) : 0;
    const net = l.qty * l.unit - (target - accOff);
    accOff = target;
    return net;
  });
  return { subtotal, discount: off, total: subtotal - off, nets };
}

export function checkout(i: CheckoutInput): { id: number; duplicate: boolean } {
  return tx(() => {
    if (!i.key) throw new UserError('Formulário expirado. Recarregue a página.');
    const same = one('SELECT id FROM attendances WHERE idempotency_key = ?', i.key);
    if (same) return { id: same.id, duplicate: true };
    let clientId = i.clientId ?? null;
    let date = i.date || nowLocal().date;
    if (i.appointmentId) {
      const a = one('SELECT * FROM appointments WHERE id = ?', i.appointmentId);
      if (!a) throw new UserError('Agendamento não encontrado.');
      const done = one("SELECT id FROM attendances WHERE appointment_id = ? AND status = 'concluido'", a.id);
      if (done) return { id: done.id, duplicate: true };
      if (['cancelado', 'falta'].includes(a.status)) throw new UserError('Este agendamento está cancelado ou marcado como falta.');
      clientId = a.client_id;
    }
    if (!isDate(date) || date > nowLocal().date) throw new UserError('A data do atendimento não pode ser futura.');
    if (!one('SELECT 1 FROM barbers WHERE id = ?', i.barberId)) throw new UserError('Selecione o profissional.');
    if (clientId && !one('SELECT 1 FROM clients WHERE id = ?', clientId)) throw new UserError('Cliente não encontrado.');
    const agreed = i.appointmentId ? all('SELECT * FROM appointment_services WHERE appointment_id = ?', i.appointmentId) : [];
    const lines: { kind: 'service' | 'product'; id: number; name: string; qty: number; unit: number; cost: number; eligible: boolean }[] = [];
    for (const [kind, list] of [['service', i.services], ['product', i.products]] as const) {
      for (const it of list) {
        if (!Number.isInteger(it.qty) || it.qty < 1 || it.qty > 999) throw new UserError('Quantidade inválida.');
        if (kind === 'service') {
          const s = one('SELECT * FROM services WHERE id = ?', it.id);
          const a = agreed.find((x) => x.service_id === it.id);
          if (!s || (!s.active && !a)) throw new UserError('Serviço indisponível.');
          lines.push({ kind, id: s.id, name: a?.name ?? s.name, qty: it.qty, unit: a?.price_cents ?? s.price_cents, cost: 0, eligible: !!s.club_eligible });
        } else {
          const p = one('SELECT * FROM products WHERE id = ?', it.id);
          if (!p || !p.active) throw new UserError('Produto indisponível.');
          lines.push({ kind, id: p.id, name: p.name, qty: it.qty, unit: p.price_cents, cost: p.cost_cents, eligible: true });
        }
      }
    }
    if (!lines.length) throw new UserError('Adicione pelo menos um serviço ou produto.');
    const t = computeTotals(lines, i.discount);
    const pays = i.payments.filter((p) => p.amount > 0);
    if (pays.reduce((s, p) => s + p.amount, 0) !== t.total) throw new UserError('A soma dos pagamentos precisa ser igual ao total.');
    const methods = pays.map((p) => {
      const m = one('SELECT * FROM payment_methods WHERE id = ? AND active = 1', p.methodId);
      if (!m) throw new UserError('Forma de pagamento indisponível.');
      return { ...p, name: m.name as string };
    });
    const time = nowLocal().min;
    const { id } = run(`INSERT INTO attendances (appointment_id, client_id, barber_id, date, time_min, subtotal_cents, discount_cents, total_cents, idempotency_key, notes, user_id, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, i.appointmentId ?? null, clientId, i.barberId, date, time, t.subtotal, t.discount, t.total, i.key, i.notes || '', i.userId ?? null, stamp());
    lines.forEach((l, n) => {
      run('INSERT INTO attendance_items (attendance_id, kind, ref_id, name, qty, unit_price_cents, unit_cost_cents, total_cents, net_cents) VALUES (?,?,?,?,?,?,?,?,?)',
        id, l.kind, l.id, l.name, l.qty, l.unit, l.cost, l.qty * l.unit, t.nets[n]);
      if (l.kind === 'product') moveStock(l.id, -l.qty, 'venda', `Atendimento #${id}`, { userId: i.userId, attendanceId: id, allowNegative: i.allowNegativeStock });
    });
    const client = clientId ? one('SELECT name FROM clients WHERE id = ?', clientId)!.name : 'Avulso';
    const desc = `${lines.map((l) => l.name).join(' + ')} - ${client.split(' ')[0]}`;
    for (const m of methods) {
      run('INSERT INTO payments (attendance_id, method_id, method_name, amount_cents) VALUES (?,?,?,?)', id, m.methodId, m.name, m.amount);
      run(`INSERT INTO cash_entries (date, time_min, kind, origin, category, description, amount_cents, method_name, attendance_id, user_id, created_at)
        VALUES (?,?,'entrada','atendimento','Atendimento',?,?,?,?,?,?)`, date, time, desc, m.amount, m.name, id, i.userId ?? null, stamp());
    }
    if (clientId) {
      const sum = (k: string) => lines.reduce((s, l, n) => s + (l.kind === k && l.eligible ? t.nets[n] : 0), 0);
      const pts = pointsFor(sum('service'), sum('product'));
      if (pts > 0) run("INSERT INTO club_ledger (client_id, points, kind, attendance_id, description, user_id, created_at) VALUES (?,?,'ganho',?,?,?,?)",
        clientId, pts, id, `Atendimento #${id}`, i.userId ?? null, stamp());
    }
    if (i.appointmentId) run("UPDATE appointments SET status = 'concluido', updated_at = ? WHERE id = ?", stamp(), i.appointmentId);
    return { id, duplicate: false };
  });
}

/** Estorno: mantém o histórico e desfaz estoque, caixa e pontos com lançamentos inversos. */
export function voidAttendance(id: number, reason: string, userId: number) {
  tx(() => {
    const a = one('SELECT * FROM attendances WHERE id = ?', id);
    if (!a || a.status !== 'concluido') throw new UserError('Atendimento não encontrado ou já estornado.');
    if (reason.trim().length < 3) throw new UserError('Informe o motivo do estorno.');
    run("UPDATE attendances SET status='estornado', voided_at=?, void_reason=? WHERE id=?", stamp(), reason.trim(), id);
    for (const it of all("SELECT * FROM attendance_items WHERE attendance_id = ? AND kind = 'product'", id))
      moveStock(it.ref_id, it.qty, 'estorno', `Estorno do atendimento #${id}`, { userId, attendanceId: id });
    const now = nowLocal();
    for (const p of all('SELECT * FROM payments WHERE attendance_id = ?', id))
      run(`INSERT INTO cash_entries (date, time_min, kind, origin, category, description, amount_cents, method_name, attendance_id, user_id, created_at)
        VALUES (?,?,'saida','estorno','Estorno',?,?,?,?,?,?)`, now.date, now.min, `Estorno do atendimento #${id}`, p.amount_cents, p.method_name, id, userId, stamp());
    const pts = one('SELECT COALESCE(SUM(points),0) n FROM club_ledger WHERE attendance_id = ?', id)!.n;
    if (pts) run("INSERT INTO club_ledger (client_id, points, kind, attendance_id, description, user_id, created_at) VALUES (?,?,'estorno',?,?,?,?)",
      a.client_id, -pts, id, `Estorno do atendimento #${id}`, userId, stamp());
    if (a.appointment_id) run("UPDATE appointments SET status='confirmado', updated_at=? WHERE id=?", stamp(), a.appointment_id);
  });
}

export function manualCash(e: { date: string; kind: 'entrada' | 'saida'; category: string; description: string; amount: number; method: string; userId: number }) {
  if (!isDate(e.date) || e.date > nowLocal().date) throw new UserError('Data inválida.');
  if (!['entrada', 'saida'].includes(e.kind)) throw new UserError('Tipo inválido.');
  if (!e.description.trim()) throw new UserError('Descreva a movimentação.');
  if (!(e.amount > 0)) throw new UserError('Informe um valor maior que zero.');
  run(`INSERT INTO cash_entries (date, time_min, kind, origin, category, description, amount_cents, method_name, user_id, created_at)
    VALUES (?,?,?,'manual',?,?,?,?,?,?)`, e.date, nowLocal().min, e.kind, e.category, e.description.trim(), e.amount, e.method, e.userId, stamp());
}

/** Estorna um lançamento manual com um lançamento inverso; o original continua no histórico. */
export function reverseCash(id: number, reason: string, userId: number) {
  tx(() => {
    const e = one('SELECT * FROM cash_entries WHERE id = ?', id);
    if (!e || e.origin !== 'manual') throw new UserError('Só lançamentos manuais podem ser estornados aqui. Vendas são estornadas no atendimento.');
    if (one('SELECT 1 FROM cash_entries WHERE reversal_of = ?', id)) throw new UserError('Este lançamento já foi estornado.');
    if (reason.trim().length < 3) throw new UserError('Informe o motivo do estorno.');
    const now = nowLocal();
    run(`INSERT INTO cash_entries (date, time_min, kind, origin, category, description, amount_cents, method_name, reversal_of, user_id, created_at)
      VALUES (?,?,?,'estorno','Estorno',?,?,?,?,?,?)`, now.date, now.min, e.kind === 'entrada' ? 'saida' : 'entrada', `Estorno: ${e.description} (${reason.trim()})`, e.amount_cents, e.method_name, id, userId, stamp());
  });
}
