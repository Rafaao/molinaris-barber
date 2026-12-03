'use server';
// Todas as ações do painel conferem a permissão no servidor antes de fazer qualquer coisa.
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { can, logAccess, staff, type User } from '@/lib/auth';
import { all, one, run, tx, UserError } from '@/lib/db';
import { bool, guard, int, ints, str, type State } from '@/lib/form';
import { addDays, isDate, normalizePhone, parseMoney, parseTime, SOURCES, stamp, today, validPhone } from '@/lib/format';
import { checkNewPassword, ensureRolePerms, hashPassword, PERMISSIONS, type Permission } from '@/lib/security';
import { clientCode, staffCode } from '@/lib/services/accounts';
import { makeBackup } from '@/lib/services/backup';
import { appointmentById, createAppointment, setStatus, updateAppointment } from '@/lib/services/booking';
import { isOwnClient, saveClient } from '@/lib/services/clients';
import { clearDemo } from '@/lib/services/demo';
import { syncSheet } from '@/lib/services/sheets';
import { checkout, manualCash, moveStock, redeem, reverseCash, voidAttendance, type CheckoutInput } from '@/lib/services/sales';
import { getSetting, setSetting } from '@/lib/settings';
import { saveImage } from '@/lib/upload';

async function act(perm: Permission[], fn: (u: User) => Promise<State | void> | State | void): Promise<State> {
  const u = await staff(...perm);
  const s = await guard(() => fn(u));
  if (!s.error) revalidatePath('/', 'layout');
  return s;
}
const money = (f: FormData, k: string, label: string) => {
  const v = parseMoney(str(f, k) || '0');
  if (Number.isNaN(v)) throw new UserError(`${label}: valor inválido.`);
  return v;
};
const num = (f: FormData, k: string, label: string, min = 0, max = 1_000_000) => {
  const v = Number(str(f, k).replace(',', '.'));
  if (str(f, k) === '' || !Number.isFinite(v) || v < min || v > max) throw new UserError(`${label}: informe um número entre ${min} e ${max}.`);
  return Math.round(v);
};
const required = (f: FormData, k: string, label: string, max = 200) => {
  const v = str(f, k, max);
  if (!v) throw new UserError(`Informe ${label}.`);
  return v;
};

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
function noDuplicate(table: 'services' | 'products' | 'barbers' | 'payment_methods', name: string, id: number, message: string) {
  if (all(`SELECT id, name FROM ${table}`).some((r) => r.id !== id && fold(r.name) === fold(name))) throw new UserError(message);
}
function optionalPhone(raw: string) {
  const p = normalizePhone(raw);
  if (raw && !validPhone(p)) throw new UserError('Telefone inválido. Use DDD + número.');
  return p;
}
function noFutureAppointments(barberId: number) {
  const n = one("SELECT COUNT(*) n FROM appointments WHERE barber_id = ? AND date >= ? AND status IN ('agendado','confirmado','em_andamento')", barberId, today())!.n;
  if (n) throw new UserError(`Há ${n} agendamento(s) futuro(s) com este profissional. Remarque ou cancele antes de desativar.`);
}

/* ---------- agenda ---------- */
function ownOnly(u: User, barberId: number) {
  if (can(u, 'agenda.manage')) return;
  if (!can(u, 'agenda.own') || u.barber_id !== barberId) throw new UserError('Você só pode alterar a própria agenda.');
}
export async function saveAppointment(_: State, f: FormData) {
  return act(['agenda.manage', 'agenda.own'], (u) => {
    const id = int(f, 'id'), barberId = int(f, 'barber_id'), date = str(f, 'date'), start = parseTime(str(f, 'time'));
    if (Number.isNaN(start)) throw new UserError('Informe o horário.');
    ownOnly(u, barberId);
    const status = str(f, 'status') || 'agendado';
    if (!['agendado', 'confirmado', 'em_andamento', 'cancelado', 'falta'].includes(status)) throw new UserError('Para concluir, registre o atendimento.');
    if (id) {
      const cur = appointmentById(id);
      if (!cur) throw new UserError('Agendamento não encontrado.');
      ownOnly(u, cur.barber_id);
      updateAppointment(id, { barberId, date, start, serviceIds: ints(f, 's'), notes: str(f, 'notes'), status, force: bool(f, 'force') });
      return { ok: 'Agendamento atualizado.' };
    }
    tx(() => {
      let clientId = int(f, 'client_id');
      if (clientId && !can(u, 'clients.view', 'agenda.manage') && !isOwnClient(clientId, u.barber_id ?? 0)) throw new UserError('Cliente não disponível para o seu perfil.');
      if (!clientId) {
        if (!can(u, 'clients.manage')) throw new UserError('Selecione um cliente.');
        const name = str(f, 'new_name', 80), phone = str(f, 'new_phone', 30);
        if (!name && !phone) throw new UserError('Selecione um cliente ou preencha nome e telefone do novo.');
        clientId = saveClient({ name, phone });
      }
      const c = one('SELECT name FROM clients WHERE id = ?', clientId);
      if (!c) throw new UserError('Cliente não encontrado.');
      createAppointment({ clientId, guestName: c.name, barberId, date, start, serviceIds: ints(f, 's'), notes: str(f, 'notes'), status, force: bool(f, 'force') });
    });
    redirect(`/painel/agenda?d=${date}`);
  });
}
export async function changeStatus(_: State, f: FormData) {
  return act(['agenda.manage', 'agenda.own'], (u) => {
    const a = appointmentById(int(f, 'id'));
    if (!a) throw new UserError('Agendamento não encontrado.');
    ownOnly(u, a.barber_id);
    setStatus(a.id, str(f, 'status'));
    return { ok: 'Status atualizado.' };
  });
}
export async function saveBlock(_: State, f: FormData) {
  return act(['settings.manage', 'agenda.manage', 'agenda.own'], (u) => {
    let barber = int(f, 'barber_id') || null;
    if (!can(u, 'settings.manage', 'agenda.manage')) { barber = u.barber_id; if (!barber) throw new UserError('Usuário sem profissional vinculado.'); }
    const a = str(f, 'date_start'), b = str(f, 'date_end') || a;
    if (!isDate(a) || !isDate(b) || b < a) throw new UserError('Período inválido.');
    const s = str(f, 'start'), e = str(f, 'end');
    let sm: number | null = null, em: number | null = null;
    if (s || e) {
      sm = parseTime(s); em = parseTime(e);
      if (Number.isNaN(sm) || Number.isNaN(em) || em <= sm) throw new UserError('Intervalo de horário inválido.');
    }
    const conflicts = one(`SELECT COUNT(*) n FROM appointments WHERE date BETWEEN ? AND ? AND (? IS NULL OR barber_id = ?) AND status IN ('agendado','confirmado') AND start_min < ? AND end_min > ?`,
      a, b, barber, barber, em ?? 1440, sm ?? 0)!.n as number;
    run('INSERT INTO blocks (barber_id, date_start, date_end, start_min, end_min, kind, reason) VALUES (?,?,?,?,?,?,?)', barber, a, b, sm, em, str(f, 'kind') || 'bloqueio', str(f, 'reason', 120));
    return { ok: conflicts ? `Bloqueio criado. Atenção: ${conflicts} agendamento(s) já marcado(s) nesse período continuam na agenda.` : 'Bloqueio criado.' };
  });
}
export async function deleteBlock(_: State, f: FormData) {
  return act(['settings.manage', 'agenda.manage', 'agenda.own'], (u) => {
    const b = one('SELECT * FROM blocks WHERE id = ?', int(f, 'id'));
    if (b && !can(u, 'settings.manage', 'agenda.manage') && b.barber_id !== u.barber_id) throw new UserError('Sem permissão para este bloqueio.');
    run('DELETE FROM blocks WHERE id = ?', int(f, 'id'));
    return { ok: 'Bloqueio removido.' };
  });
}

/* ---------- clientes ---------- */
export async function saveClientAction(_: State, f: FormData) {
  return act(['clients.manage'], async () => {
    const id = int(f, 'id') || undefined;
    const photo = await saveImage(f.get('photo'));
    const source = str(f, 'source');
    const saved = saveClient({
      name: str(f, 'name', 80), phone: str(f, 'phone', 30), birthday: str(f, 'birthday') || null, instagram: str(f, 'instagram', 60), city: str(f, 'city', 80),
      source: SOURCES.includes(source) ? source : '', referred_by_id: int(f, 'referred_by_id') || null, referral_note: str(f, 'referral_note', 80),
      campaign_id: int(f, 'campaign_id') || null, notes: str(f, 'notes'), tags: str(f, 'tags', 300),
    }, id);
    if (photo || bool(f, 'removeImage')) run('UPDATE clients SET photo = ? WHERE id = ?', photo || '', saved);
    if (!id) redirect(str(f, 'volta') === 'atendimento' ? `/painel/atendimentos/novo?cliente=${saved}` : `/painel/clientes/${saved}`);
    return { ok: 'Cliente atualizado.' };
  });
}
export async function saveNotes(_: State, f: FormData) {
  return act(['clients.manage'], () => { run('UPDATE clients SET notes = ? WHERE id = ?', str(f, 'notes'), int(f, 'id')); return { ok: 'Observações salvas.' }; });
}
export async function editTag(_: State, f: FormData) {
  return act(['clients.manage'], () => {
    const id = int(f, 'id');
    const c = one('SELECT tags FROM clients WHERE id = ?', id);
    if (!c) throw new UserError('Cliente não encontrado.');
    let tags = (c.tags as string).split(',').map((t) => t.trim()).filter(Boolean);
    const remove = str(f, 'remove');
    if (remove) tags = tags.filter((t) => t !== remove);
    else { const t = required(f, 'tag', 'a tag', 30).replace(/,/g, ' '); if (!tags.includes(t)) tags.push(t); }
    run('UPDATE clients SET tags = ? WHERE id = ?', tags.join(', '), id);
    return { ok: 'Tags atualizadas.' };
  });
}
export async function archiveClient(_: State, f: FormData) {
  return act(['clients.manage'], () => {
    const id = int(f, 'id');
    if (one("SELECT 1 FROM appointments WHERE client_id = ? AND date >= ? AND status IN ('agendado','confirmado')", id, today())) throw new UserError('Cancele os agendamentos futuros antes de arquivar.');
    tx(() => { run('UPDATE clients SET active = 0 WHERE id = ?', id); run('UPDATE users SET active = 0 WHERE client_id = ?', id); });
    redirect('/painel/clientes');
  });
}
export async function accessCode(_: State, f: FormData) {
  return act(['clients.manage'], async (u) => {
    const id = int(f, 'id');
    const code = clientCode(id);
    await logAccess(`codigo_cliente #${id}`, u.id, u.login);
    return { ok: 'Código gerado. Ele só aparece agora.', data: { code } };
  });
}
export async function restoreClient(_: State, f: FormData) {
  return act(['clients.manage'], () => {
    run('UPDATE clients SET active = 1 WHERE id = ?', int(f, 'id'));
    return { ok: 'Cliente reativado. O acesso ao site volta com um novo código ou em Usuários.' };
  });
}
/** Administrador: ações sobre o acesso de um usuário (código de redefinição, 2FA, contas de clientes). */
export async function userAccess(_: State, f: FormData) {
  return act(['users.manage'], async (me) => {
    const id = int(f, 'id'), op = str(f, 'op');
    if (op === 'code') {
      const code = staffCode(id);
      await logAccess(`codigo_redefinicao #${id}`, me.id, me.login);
      return { ok: 'Código gerado (vale 2 horas). Ele só aparece agora.', data: { code } };
    }
    if (op === '2fa') {
      run('UPDATE users SET totp_secret = NULL, totp_pending = NULL, totp_last = NULL WHERE id = ?', id);
      await logAccess(`duas_etapas_removida #${id}`, me.id, me.login);
      return { ok: 'Verificação em duas etapas removida.' };
    }
    const c = one("SELECT active FROM users WHERE id = ? AND role = 'client'", id);
    if (op !== 'client' || !c) throw new UserError('Usuário não encontrado.');
    tx(() => { run('UPDATE users SET active = 1 - active WHERE id = ?', id); run('DELETE FROM sessions WHERE user_id = ?', id); });
    await logAccess(`conta_cliente_${c.active ? 'desativada' : 'ativada'} #${id}`, me.id, me.login);
    return { ok: 'Conta atualizada.' };
  });
}

/* ---------- serviços, barbeiros, produtos ---------- */
export async function saveService(_: State, f: FormData) {
  return act(['services.manage'], async () => {
    const id = int(f, 'id');
    const v = [required(f, 'name', 'o nome do serviço', 80), str(f, 'description', 300), str(f, 'category', 40), money(f, 'price', 'Preço'), num(f, 'duration', 'Duração (min)', 5, 600),
      bool(f, 'active') ? 1 : 0, bool(f, 'club_eligible') ? 1 : 0];
    noDuplicate('services', v[0] as string, id, 'Já existe um serviço com este nome.');
    const image = await saveImage(f.get('image'));
    const saved = id
      ? (run('UPDATE services SET name=?, description=?, category=?, price_cents=?, duration_min=?, active=?, club_eligible=? WHERE id=?', ...v, id), id)
      : run('INSERT INTO services (name, description, category, price_cents, duration_min, active, club_eligible) VALUES (?,?,?,?,?,?,?)', ...v).id;
    if (image || bool(f, 'removeImage')) run('UPDATE services SET image=? WHERE id=?', image || '', saved);
    return { ok: id ? 'Serviço atualizado. Atendimentos antigos mantêm o preço cobrado.' : 'Serviço criado.' };
  });
}
export async function toggleActive(_: State, f: FormData) {
  const table = str(f, 'table');
  const perm: Permission = table === 'services' ? 'services.manage' : table === 'products' ? 'products.manage' : table === 'message_templates' ? 'messages.manage' : table === 'club_rewards' ? 'club.manage' : 'settings.manage';
  return act([perm], () => {
    if (!['services', 'products', 'barbers', 'payment_methods', 'club_rewards', 'message_templates'].includes(table)) throw new UserError('Ação inválida.');
    if (table === 'barbers' && one('SELECT 1 FROM barbers WHERE id = ? AND active = 1', int(f, 'id'))) noFutureAppointments(int(f, 'id'));
    run(`UPDATE ${table} SET active = 1 - active WHERE id = ?`, int(f, 'id'));
    return { ok: 'Status alterado.' };
  });
}
export async function saveProduct(_: State, f: FormData) {
  return act(['products.manage'], async (u) => {
    const id = int(f, 'id');
    const v = [required(f, 'name', 'o nome do produto', 80), str(f, 'description', 400), str(f, 'category', 40), money(f, 'cost', 'Custo'), money(f, 'price', 'Preço'),
      str(f, 'min_qty') === '' ? null : num(f, 'min_qty', 'Estoque mínimo'), str(f, 'features', 200), bool(f, 'active') ? 1 : 0, bool(f, 'show_public') ? 1 : 0, bool(f, 'featured') ? 1 : 0];
    noDuplicate('products', v[0] as string, id, 'Já existe um produto com este nome.');
    const image = await saveImage(f.get('image'));
    const saved = tx(() => {
      if (id) { run('UPDATE products SET name=?, description=?, category=?, cost_cents=?, price_cents=?, min_qty=?, features=?, active=?, show_public=?, featured=? WHERE id=?', ...v, id); return id; }
      const nid = run('INSERT INTO products (name, description, category, cost_cents, price_cents, min_qty, features, active, show_public, featured, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)', ...v, stamp()).id;
      const q = str(f, 'qty') ? num(f, 'qty', 'Quantidade') : 0;
      if (q) moveStock(nid, q, 'entrada', 'Estoque inicial', { userId: u.id });
      return nid;
    });
    if (image || bool(f, 'removeImage')) run('UPDATE products SET image=? WHERE id=?', image || '', saved);
    return { ok: id ? 'Produto atualizado.' : 'Produto criado.' };
  });
}
export async function stockAction(_: State, f: FormData) {
  return act(['products.manage'], (u) => {
    const kind = str(f, 'kind') === 'saida' ? 'saida' : 'entrada';
    const q = num(f, 'qty', 'Quantidade', 1, 100000);
    const negative = bool(f, 'allow_negative');
    if (negative && !can(u, 'stock.override')) throw new UserError('Você não tem permissão para deixar o estoque negativo.');
    moveStock(int(f, 'id'), kind === 'saida' ? -q : q, kind, str(f, 'note', 150), { userId: u.id, allowNegative: negative });
    return { ok: 'Estoque atualizado.' };
  });
}
export async function saveBarber(_: State, f: FormData) {
  return act(['settings.manage'], async () => {
    const id = int(f, 'id');
    const name = required(f, 'name', 'o nome do profissional', 60), phone = optionalPhone(str(f, 'phone', 30));
    noDuplicate('barbers', name, id, 'Já existe um profissional com este nome.');
    if (id && !bool(f, 'active') && one('SELECT 1 FROM barbers WHERE id = ? AND active = 1', id)) noFutureAppointments(id);
    const photo = await saveImage(f.get('photo'));
    const saved = id ? (run('UPDATE barbers SET name=?, phone=?, active=? WHERE id=?', name, phone, bool(f, 'active') ? 1 : 0, id), id)
      : run('INSERT INTO barbers (name, phone) VALUES (?,?)', name, phone).id;
    if (photo || bool(f, 'removeImage')) run('UPDATE barbers SET photo=? WHERE id=?', photo || '', saved);
    return { ok: 'Profissional salvo.' };
  });
}

/* ---------- atendimento e caixa ---------- */
export async function finishAttendance(_: State, f: FormData) {
  return act(['attendance.manage', 'attendance.own'], (u) => {
    let input: CheckoutInput;
    try { input = JSON.parse(str(f, 'payload', 20000)); } catch { throw new UserError('Dados inválidos.'); }
    if (!can(u, 'attendance.manage')) {
      if (!u.barber_id) throw new UserError('Usuário sem profissional vinculado.');
      if (input.barberId !== u.barber_id) throw new UserError('Você só pode registrar os próprios atendimentos.');
      if (input.appointmentId && appointmentById(input.appointmentId)?.barber_id !== u.barber_id) throw new UserError('Agendamento de outro profissional.');
      input.date = today();
      if (input.clientId && !input.appointmentId && !can(u, 'clients.view') && !isOwnClient(Number(input.clientId), u.barber_id)) throw new UserError('Cliente não disponível para o seu perfil.');
    }
    if (input.allowNegativeStock && !can(u, 'stock.override')) throw new UserError('Sem permissão para estoque negativo.');
    const r = checkout({ ...input, userId: u.id });
    redirect(`/painel/atendimentos/${r.id}?novo=${r.duplicate ? 'ja' : '1'}`);
  });
}
export async function voidAction(_: State, f: FormData) {
  return act(['attendance.void'], async (u) => {
    voidAttendance(int(f, 'id'), str(f, 'reason', 200), u.id);
    await logAccess(`estorno #${int(f, 'id')}`, u.id, u.login);
    return { ok: 'Atendimento estornado: estoque, caixa e pontos foram ajustados.' };
  });
}
export async function cashAction(_: State, f: FormData) {
  return act(['finance.manage'], (u) => {
    manualCash({ date: str(f, 'date'), kind: str(f, 'kind') as 'entrada', category: str(f, 'category', 40), description: str(f, 'description', 150), amount: money(f, 'amount', 'Valor'), method: str(f, 'method', 40), userId: u.id });
    return { ok: 'Movimentação registrada.' };
  });
}
export async function reverseCashAction(_: State, f: FormData) {
  return act(['finance.manage'], async (u) => {
    reverseCash(int(f, 'id'), str(f, 'reason', 150), u.id);
    await logAccess(`estorno_caixa #${int(f, 'id')}`, u.id, u.login);
    return { ok: 'Lançamento estornado.' };
  });
}
export async function saveGoals(_: State, f: FormData) {
  return act(['finance.manage'], () => {
    setSetting('finance', { goalRevenue: money(f, 'revenue', 'Meta de faturamento'), goalAttendances: num(f, 'attendances', 'Meta de atendimentos'), goalProducts: money(f, 'products', 'Meta de produtos') });
    return { ok: 'Metas salvas.' };
  });
}

/* ---------- club ---------- */
export async function redeemAction(_: State, f: FormData) {
  return act(['club.redeem'], (u) => { redeem(int(f, 'client_id'), int(f, 'reward_id'), u.id); return { ok: 'Recompensa resgatada.' }; });
}
export async function adjustPoints(_: State, f: FormData) {
  return act(['club.manage'], (u) => {
    const pts = Number(str(f, 'points'));
    if (!Number.isInteger(pts) || !pts || Math.abs(pts) > 100000) throw new UserError('Informe os pontos (positivo ou negativo).');
    const id = int(f, 'client_id');
    if (!one('SELECT 1 FROM clients WHERE id = ?', id)) throw new UserError('Selecione o cliente.');
    run("INSERT INTO club_ledger (client_id, points, kind, description, user_id, created_at) VALUES (?,?,'ajuste',?,?,?)", id, pts, required(f, 'reason', 'o motivo', 120), u.id, stamp());
    return { ok: 'Ajuste registrado.' };
  });
}
export async function saveClubRules(_: State, f: FormData) {
  return act(['club.manage'], () => {
    setSetting('club', { enabled: bool(f, 'enabled'), mode: str(f, 'mode') === 'spend' ? 'spend' : 'visit', pointsPerVisit: num(f, 'pointsPerVisit', 'Pontos por visita'),
      pointsPerReal: num(f, 'pointsPerReal', 'Pontos por real'), minSpendCents: money(f, 'minSpend', 'Valor mínimo'), productsCount: bool(f, 'productsCount'), unit: required(f, 'unit', 'o nome da unidade', 20) });
    return { ok: 'Regras salvas. Valem para os próximos atendimentos.' };
  });
}
export async function saveLevel(_: State, f: FormData) {
  return act(['club.manage'], () => {
    const id = int(f, 'id');
    if (bool(f, 'delete')) { run('DELETE FROM club_levels WHERE id = ?', id); return { ok: 'Nível removido.' }; }
    const v = [required(f, 'name', 'o nome', 30), num(f, 'min_points', 'Pontos mínimos'), str(f, 'benefits', 500)];
    if (id) run('UPDATE club_levels SET name=?, min_points=?, benefits=? WHERE id=?', ...v, id);
    else run('INSERT INTO club_levels (name, min_points, benefits) VALUES (?,?,?)', ...v);
    return { ok: 'Nível salvo.' };
  });
}
export async function saveReward(_: State, f: FormData) {
  return act(['club.manage'], () => {
    const id = int(f, 'id');
    const v = [required(f, 'name', 'o nome', 60), str(f, 'description', 200), num(f, 'cost_points', 'Custo em pontos', 1), num(f, 'min_level_points', 'Nível mínimo (pontos)'), bool(f, 'active') ? 1 : 0];
    if (id) run('UPDATE club_rewards SET name=?, description=?, cost_points=?, min_level_points=?, active=? WHERE id=?', ...v, id);
    else run('INSERT INTO club_rewards (name, description, cost_points, min_level_points, active) VALUES (?,?,?,?,?)', ...v);
    return { ok: 'Recompensa salva.' };
  });
}

/* ---------- mensagens e marketing ---------- */
export async function saveTemplate(_: State, f: FormData) {
  return act(['messages.manage'], () => {
    const id = int(f, 'id');
    const v = [str(f, 'kind', 20) || 'livre', required(f, 'name', 'o nome do modelo', 50), required(f, 'body', 'o texto', 1500)];
    if (id) run('UPDATE message_templates SET kind=?, name=?, body=? WHERE id=?', ...v, id);
    else run('INSERT INTO message_templates (kind, name, body) VALUES (?,?,?)', ...v);
    return { ok: 'Modelo salvo.' };
  });
}
export async function deleteTemplate(_: State, f: FormData) {
  return act(['messages.manage'], () => { run('DELETE FROM message_templates WHERE id = ?', int(f, 'id')); return { ok: 'Modelo excluído.' }; });
}
export async function markReplied(_: State, f: FormData) {
  return act(['messages.manage', 'recovery.view'], () => { run('UPDATE contacts SET replied = 1 - replied WHERE id = ?', int(f, 'id')); return { ok: 'Atualizado.' }; });
}
export async function saveCampaign(_: State, f: FormData) {
  return act(['marketing.manage'], async () => {
    const id = int(f, 'id');
    const a = str(f, 'start_date') || null, b = str(f, 'end_date') || null;
    if ((a && !isDate(a)) || (b && !isDate(b)) || (a && b && b < a)) throw new UserError('Período inválido.');
    const opt = (k: string, l: string) => (str(f, k) === '' ? null : num(f, k, l, 0, 1e9));
    const v = [required(f, 'name', 'o nome da campanha', 80), required(f, 'channel', 'o canal', 40), a, b, money(f, 'cost', 'Investimento'), opt('reach', 'Alcance'), opt('clicks', 'Cliques'), str(f, 'notes', 500)];
    const image = await saveImage(f.get('image'));
    const saved = id ? (run('UPDATE campaigns SET name=?, channel=?, start_date=?, end_date=?, cost_cents=?, reach=?, clicks=?, notes=? WHERE id=?', ...v, id), id)
      : run('INSERT INTO campaigns (name, channel, start_date, end_date, cost_cents, reach, clicks, notes) VALUES (?,?,?,?,?,?,?,?)', ...v).id;
    if (image || bool(f, 'removeImage')) run('UPDATE campaigns SET image = ? WHERE id = ?', image || '', saved);
    return { ok: 'Campanha salva.' };
  });
}
export async function deleteCampaign(_: State, f: FormData) {
  return act(['marketing.manage'], () => {
    const id = int(f, 'id');
    tx(() => { run('UPDATE clients SET campaign_id = NULL WHERE campaign_id = ?', id); run('DELETE FROM campaigns WHERE id = ?', id); });
    return { ok: 'Campanha excluída. Os clientes continuam cadastrados.' };
  });
}
export async function saveBirthday(_: State, f: FormData) {
  return act(['messages.manage', 'settings.manage'], () => {
    setSetting('birthday', { discount: bool(f, 'discount'), discountText: str(f, 'discountText', 150), gift: bool(f, 'gift'), giftText: str(f, 'giftText', 150),
      service: bool(f, 'service'), serviceText: str(f, 'serviceText', 150), custom: bool(f, 'custom'), customText: str(f, 'customText', 300) });
    return { ok: 'Benefício salvo.' };
  });
}

/* ---------- configurações ---------- */
export async function saveShop(_: State, f: FormData) {
  return act(['settings.manage'], async () => {
    const email = str(f, 'email', 100);
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new UserError('E-mail da barbearia inválido.');
    const phone = optionalPhone(str(f, 'phone', 30));
    const logo = await saveImage(f.get('logo'));
    setSetting('shop', { name: required(f, 'name', 'o nome', 60), phone, email, address: str(f, 'address', 150),
      city: str(f, 'city', 80), instagram: str(f, 'instagram', 60).replace(/^@/, ''), slogan: str(f, 'slogan', 60), ...(logo ? { logo } : bool(f, 'removeLogo') ? { logo: '' } : {}) });
    setSetting('public', { showcase: [str(f, 'show1', 40), str(f, 'show2', 40), str(f, 'show3', 40)] });
    return { ok: 'Dados salvos.' };
  });
}
export async function saveHours(_: State, f: FormData) {
  return act(['settings.manage'], () => {
    const barber = int(f, 'barber_id') || null;
    const rows: [number, number, number][] = [];
    for (let d = 0; d < 7; d++) {
      if (!bool(f, `on${d}`)) continue;
      const day: [number, number][] = [];
      for (const k of ['a', 'b']) {
        const t = str(f, `${k}${d}`);
        if (!t || t === '—') continue;
        const m = /^(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})$/.exec(t);
        const s = m ? parseTime(m[1]) : NaN, e = m ? parseTime(m[2]) : NaN;
        if (Number.isNaN(s) || Number.isNaN(e) || e <= s) throw new UserError(`Horário inválido: "${t}". Use o formato 08:00 - 12:00.`);
        day.push([s, e]);
      }
      if (day.length === 2 && day[1][0] < day[0][1]) throw new UserError('Os dois períodos do dia não podem se sobrepor.');
      day.forEach(([s, e]) => rows.push([d, s, e]));
    }
    tx(() => {
      run('DELETE FROM hours WHERE barber_id IS ?', barber);
      if (!(barber && bool(f, 'useShop'))) for (const r of rows) run('INSERT INTO hours (barber_id, weekday, start_min, end_min) VALUES (?,?,?,?)', barber, ...r);
    });
    return { ok: 'Horários salvos.' };
  });
}
export async function saveBookingRules(_: State, f: FormData) {
  return act(['settings.manage'], () => {
    setSetting('booking', { slotStep: num(f, 'slotStep', 'Intervalo entre horários', 5, 120), minAdvanceMin: num(f, 'minAdvanceMin', 'Antecedência mínima', 0, 10080),
      maxAdvanceDays: num(f, 'maxAdvanceDays', 'Dias à frente', 1, 365), cancelLimitHours: num(f, 'cancelLimitHours', 'Prazo para cancelar', 0, 720),
      rescheduleLimitHours: num(f, 'rescheduleLimitHours', 'Prazo para remarcar', 0, 720), maxUpcoming: num(f, 'maxUpcoming', 'Máximo por cliente', 0, 50) });
    setSetting('recovery', { minVisits: num(f, 'minVisits', 'Mínimo de visitas', 2, 20), soonDays: num(f, 'soonDays', 'Dias para "próximo"', 1, 60),
      lateDays: num(f, 'lateDays', 'Tolerância de atraso', 0, 90), lostDays: num(f, 'lostDays', 'Dias para inativo', 15, 1000) });
    setSetting('stock', { defaultMin: num(f, 'defaultMin', 'Estoque mínimo padrão') });
    setSetting('notifications', { stock: bool(f, 'nStock'), birthdays: bool(f, 'nBirthdays'), recovery: bool(f, 'nRecovery') });
    return { ok: 'Regras salvas.' };
  });
}
export async function saveMethod(_: State, f: FormData) {
  return act(['settings.manage'], () => {
    const id = int(f, 'id'), name = required(f, 'name', 'o nome', 40);
    noDuplicate('payment_methods', name, id, 'Essa forma de pagamento já existe.');
    // pagamentos antigos guardam o nome usado na época
    if (id) run('UPDATE payment_methods SET name = ? WHERE id = ?', name, id);
    else run('INSERT INTO payment_methods (name, sort) VALUES (?, 99)', name);
    return { ok: id ? 'Forma de pagamento renomeada.' : 'Forma de pagamento adicionada.' };
  });
}
export async function backupNow() {
  return act(['backup.manage'], async (u) => { makeBackup(); await logAccess('backup_criado', u.id, u.login); return { ok: 'Backup criado na pasta backups dos dados.' }; });
}
export async function syncSheetNow() {
  return act(['settings.manage'], async () => {
    try {
      const n = await syncSheet({ force: true });
      return { ok: n ? `${n} cliente(s) enviado(s) à planilha.` : 'Nada pendente: a planilha está em dia.' };
    } catch (e) {
      throw new UserError((e as Error).message);
    }
  });
}
export async function removeDemo() {
  return act(['settings.manage'], (u) => {
    if (u.role !== 'admin') throw new UserError('Apenas o administrador.');
    makeBackup();
    const { kept } = clearDemo();
    return { ok: `Dados de demonstração removidos (um backup foi criado antes).${kept ? ` ${kept} cadastro(s) em uso foram desativados.` : ''}` };
  });
}

/* ---------- usuários e permissões (somente administrador) ---------- */
export async function saveUser(_: State, f: FormData) {
  return act(['users.manage'], async (me) => {
    const id = int(f, 'id');
    const name = required(f, 'name', 'o nome', 80), login = required(f, 'login', 'o e-mail', 120).toLowerCase(), role = str(f, 'role'), pw = String(f.get('password') ?? '');
    if (!/^[^@\s]+@[^@\s]+$/.test(login)) throw new UserError('Informe um e-mail válido.');
    if (!['admin', 'manager', 'barber', 'reception'].includes(role)) throw new UserError('Perfil inválido.');
    const barber = int(f, 'barber_id') || null;
    if (role === 'barber' && !barber) throw new UserError('Vincule o usuário barbeiro a um profissional.');
    const active = id ? (bool(f, 'active') ? 1 : 0) : 1;
    if (one('SELECT 1 FROM users WHERE login = ? AND id <> ?', login, id)) throw new UserError('Já existe um usuário com este e-mail.');
    if (id === me.id && (role !== 'admin' || !active)) throw new UserError('Você não pode remover o próprio acesso de administrador.');
    if (pw || !id) checkNewPassword(pw);
    const photo = await saveImage(f.get('photo'));
    const saved = tx(() => {
      if (!id) return run('INSERT INTO users (name, login, password_hash, role, barber_id, created_at) VALUES (?,?,?,?,?,?)', name, login, hashPassword(pw), role, barber, stamp()).id;
      const cur = one("SELECT role FROM users WHERE id = ? AND role <> 'client'", id);
      if (!cur) throw new UserError('Usuário não encontrado.');
      run('UPDATE users SET name=?, login=?, role=?, barber_id=?, active=? WHERE id=?', name, login, role, barber, active, id);
      if (pw) run('UPDATE users SET password_hash=? WHERE id=?', hashPassword(pw), id);
      if (pw || !active) run('DELETE FROM sessions WHERE user_id=?', id);
      return id;
    });
    if (photo || bool(f, 'removeImage')) run('UPDATE users SET photo=? WHERE id=?', photo || '', saved);
    await logAccess(`usuario_${id ? 'alterado' : 'criado'} #${saved}`, me.id, me.login);
    return { ok: 'Usuário salvo.' };
  });
}
/** Liga ou desliga uma permissão do Gestor pelo resumo em Configurações. */
export async function togglePermission(_: State, f: FormData) {
  return act(['users.manage'], async (me) => {
    const p = str(f, 'permission', 60);
    if (!(p in PERMISSIONS)) throw new UserError('Permissão inválida.');
    ensureRolePerms();
    if (one("SELECT 1 FROM role_permissions WHERE role = 'manager' AND permission = ?", p)) run("DELETE FROM role_permissions WHERE role = 'manager' AND permission = ?", p);
    else run("INSERT INTO role_permissions VALUES ('manager', ?)", p);
    await logAccess(`permissao_gestor ${p}`, me.id, me.login);
    return { ok: 'Permissão do Gestor atualizada.' };
  });
}
export async function toggleBirthday(_: State, f: FormData) {
  return act(['messages.manage', 'settings.manage'], () => {
    const k = str(f, 'key'), cur = getSetting('birthday');
    if (k !== 'discount' && k !== 'gift' && k !== 'service' && k !== 'custom') throw new UserError('Opção inválida.');
    setSetting('birthday', { ...cur, [k]: !cur[k] });
    return { ok: 'Benefício atualizado.' };
  });
}
export async function savePermissions(_: State, f: FormData) {
  return act(['users.manage'], async (me) => {
    tx(() => {
      run("DELETE FROM role_permissions WHERE role <> '_'");
      run("INSERT OR IGNORE INTO role_permissions VALUES ('_','init')");
      for (const role of ['manager', 'barber', 'reception'])
        for (const p of Object.keys(PERMISSIONS)) if (f.get(`${role}:${p}`)) run('INSERT INTO role_permissions VALUES (?,?)', role, p);
    });
    await logAccess('permissoes_alteradas', me.id, me.login);
    return { ok: 'Permissões salvas.' };
  });
}

/** Ativar ou desativar vários serviços ou produtos marcados na lista. */
export async function bulkActive(_: State, f: FormData) {
  const table = str(f, 'table') === 'products' ? 'products' : 'services';
  return act([table === 'products' ? 'products.manage' : 'services.manage'], () => {
    const ids = ints(f, 'sel');
    if (!ids.length) throw new UserError('Marque pelo menos um item.');
    const on = str(f, 'value') === '1' ? 1 : 0;
    tx(() => ids.forEach((id) => run(`UPDATE ${table} SET active = ? WHERE id = ?`, on, id)));
    return { ok: `${ids.length} item(ns) ${on ? 'ativado(s)' : 'desativado(s)'}.` };
  });
}
