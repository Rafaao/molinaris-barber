// Cópia dos clientes para uma planilha PRIVADA do Google Sheets (opcional, só no servidor).
// O banco do sistema continua sendo a fonte dos dados: o caminho é só sistema -> planilha.
// O telefone identifica a linha, então reenviar nunca cria cadastro repetido.
import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { all, dataDir, one, run } from '../db.ts';
import { fmtDate, fmtPhone, fmtStamp, normalizePhone, phoneVariants, stamp } from '../format.ts';

export const HEADER = ['WhatsApp', 'Nome', 'Nascimento', 'Instagram', 'Cidade', 'Origem', 'Indicação', 'Observações', 'Situação', 'Cadastrado em', 'Atualizado em'];
const LAST = String.fromCharCode(64 + HEADER.length);
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API = 'https://sheets.googleapis.com/v4/spreadsheets/';

type Config = { id: string; tab: string; email: string; key: string };
type Fetch = typeof fetch;

/** null = não configurada; string = configurada de forma errada (mensagem sem segredos). */
export function sheetConfig(env: NodeJS.ProcessEnv = process.env): Config | string | null {
  const id = (env.GOOGLE_SHEETS_ID || '').trim();
  if (!id) return null;
  // ambientes de exemplo nunca escrevem na planilha real, mesmo lendo o mesmo .env.local
  if (['data-demo', 'data-ref'].includes(path.basename(dataDir()))) return null;
  let email = env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '', key = (env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n');
  if (env.GOOGLE_SERVICE_ACCOUNT_FILE) {
    try {
      const j = JSON.parse(readFileSync(env.GOOGLE_SERVICE_ACCOUNT_FILE, 'utf8'));
      email = j.client_email; key = j.private_key;
    } catch {
      return 'Não foi possível ler o arquivo indicado em GOOGLE_SERVICE_ACCOUNT_FILE.';
    }
  }
  if (!email || !key) return 'Falta a credencial: defina GOOGLE_SERVICE_ACCOUNT_FILE.';
  if (!/^[\w-]{20,}$/.test(id)) return 'GOOGLE_SHEETS_ID deve ser só o código que aparece no endereço da planilha, entre /d/ e /edit.';
  return { id, tab: env.GOOGLE_SHEETS_TAB || 'Clientes', email, key };
}

class SheetError extends Error {}
let cached: { for: string; token: string; until: number } | undefined;

async function token(c: Config, f: Fetch) {
  if (cached && cached.for === c.email && cached.until > Date.now()) return cached.token;
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const body = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: c.email, scope: 'https://www.googleapis.com/auth/spreadsheets', aud: TOKEN_URL, iat: now, exp: now + 3600 })}`;
  let signature: string;
  try { signature = createSign('RSA-SHA256').update(body).sign(c.key, 'base64url'); } catch { throw new SheetError('A chave privada da conta de serviço é inválida.'); }
  const r = await f(TOKEN_URL, {
    method: 'POST', signal: AbortSignal.timeout(20000), headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${body}.${signature}` }).toString(),
  });
  if (!r.ok) throw new SheetError(`O Google recusou a credencial (HTTP ${r.status}).`);
  const j = (await r.json()) as { access_token: string; expires_in: number };
  cached = { for: c.email, token: j.access_token, until: Date.now() + (j.expires_in - 60) * 1000 };
  return j.access_token;
}

async function api<T = any>(c: Config, f: Fetch, url: string, method = 'GET', body?: unknown): Promise<T> {
  const r = await f(API + c.id + url, {
    method, signal: AbortSignal.timeout(20000),
    headers: { Authorization: `Bearer ${await token(c, f)}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.ok) return r.json() as Promise<T>;
  if (r.status === 401) cached = undefined;
  throw new SheetError(r.status === 403 ? 'Sem acesso: compartilhe a planilha com o e-mail da conta de serviço como Editor e ative a API do Google Sheets.'
    : r.status === 404 ? 'Planilha não encontrada: confira GOOGLE_SHEETS_ID.'
      : r.status === 429 ? 'Limite de uso do Google atingido; o envio será repetido.' : `O Google Sheets respondeu com erro (HTTP ${r.status}).`);
}

const range = (c: Config, a: string) => encodeURIComponent(`'${c.tab.replace(/'/g, "''")}'!${a}`);

/** Garante a aba e o cabeçalho e devolve as linhas atuais (a primeira é o cabeçalho). */
async function readSheet(c: Config, f: Fetch): Promise<string[][]> {
  const meta = await api(c, f, '?fields=sheets.properties.title');
  if (!meta.sheets?.some((s: any) => s.properties.title === c.tab)) await api(c, f, ':batchUpdate', 'POST', { requests: [{ addSheet: { properties: { title: c.tab } } }] });
  const rows: string[][] = (await api(c, f, `/values/${range(c, `A:${LAST}`)}`)).values || [];
  if (!rows.length || !rows[0].length) {
    await api(c, f, `/values/${range(c, `A1:${LAST}1`)}?valueInputOption=RAW`, 'PUT', { values: [HEADER] });
    return [HEADER, ...rows.slice(1)];
  }
  if (HEADER.some((h, i) => rows[0][i] !== h)) throw new SheetError(`A aba "${c.tab}" já tem outro conteúdo. Use uma aba vazia (GOOGLE_SHEETS_TAB) para não sobrescrever nada.`);
  return rows;
}

type Pending = { client_id: number; version: number; old_phone: string; sent_phone: string; attempts: number };
const BATCH = 200;

function rowOf(id: number): string[] | null {
  const c = one(`SELECT c.*, r.name referrer FROM clients c LEFT JOIN clients r ON r.id = c.referred_by_id WHERE c.id = ? AND c.is_demo = 0`, id);
  if (!c) return null;
  return [fmtPhone(c.phone), c.name, c.birthday ? fmtDate(c.birthday) : '', c.instagram || '', c.city || '', c.source || '',
    c.referrer || c.referral_note || '', c.notes || '', c.active ? 'Ativo' : 'Arquivado', fmtStamp(c.created_at), fmtStamp(stamp())];
}
const setState = (key: string, value: string) => run('INSERT INTO sheet_state (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, value);
const state = (key: string) => (one('SELECT value FROM sheet_state WHERE key = ?', key)?.value as string) || '';

async function push(c: Config, f: Fetch, force: boolean): Promise<number> {
  const pending = all<Pending>('SELECT * FROM sheet_queue WHERE next_try <= ? ORDER BY client_id LIMIT ?', force ? '9999' : stamp(), BATCH);
  if (!pending.length) return 0;
  const done: (Pending & { phone: string })[] = [];
  try {
    const rows = await readSheet(c, f);
    const at = new Map<string, number>(); // telefone -> número da linha
    rows.forEach((r, i) => { const p = normalizePhone(r[0]); if (i && p && !at.has(p)) at.set(p, i + 1); });
    const updates: { range: string; values: string[][] }[] = [], appends: string[][] = [];
    // quem trocou de telefone escolhe a linha primeiro, caso o número antigo já seja de outro cliente
    const moved = (q: Pending) => Number(!!q.old_phone && q.old_phone !== one('SELECT phone FROM clients WHERE id = ?', q.client_id)?.phone);
    const claimed = new Set<number>();
    for (const q of [...pending].sort((a, b) => moved(b) - moved(a))) {
      const values = rowOf(q.client_id);
      if (!values) { run('DELETE FROM sheet_queue WHERE client_id = ?', q.client_id); continue; }
      const phone = normalizePhone(values[0]);
      const line = [phone, q.sent_phone, q.old_phone].filter(Boolean).flatMap(phoneVariants).map((p) => at.get(p)).find((n) => n && !claimed.has(n));
      if (line) claimed.add(line);
      if (line) updates.push({ range: `'${c.tab.replace(/'/g, "''")}'!A${line}:${LAST}${line}`, values: [values] });
      else appends.push(values);
      // anotado antes de enviar: se a resposta se perder, a próxima tentativa acha a linha em vez de repetir
      run('UPDATE sheet_queue SET sent_phone = ? WHERE client_id = ?', phone, q.client_id);
      done.push({ ...q, phone });
    }
    // RAW: o texto é gravado como está, sem virar fórmula
    if (updates.length) await api(c, f, '/values:batchUpdate', 'POST', { valueInputOption: 'RAW', data: updates });
    if (appends.length) await api(c, f, `/values/${range(c, `A:${LAST}`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, 'POST', { values: appends });
  } catch (e) {
    const message = e instanceof SheetError ? e.message : 'Sem conexão com o Google; o envio será repetido.';
    for (const q of pending) run('UPDATE sheet_queue SET attempts = attempts + 1, next_try = ?, error = ? WHERE client_id = ?',
      new Date(Date.now() + Math.min(3600e3, 30e3 * 2 ** q.attempts)).toISOString(), message, q.client_id);
    setState('error', message);
    throw new SheetError(message);
  }
  for (const q of done) {
    // se o cliente mudou durante o envio, continua na fila para a próxima rodada
    if (!run('DELETE FROM sheet_queue WHERE client_id = ? AND version = ?', q.client_id, q.version).changes)
      run("UPDATE sheet_queue SET old_phone = ?, attempts = 0, error = '' WHERE client_id = ?", q.phone, q.client_id);
  }
  setState('error', '');
  setState('lastSync', stamp());
  return done.length;
}

type G = typeof globalThis & { __sheetRun?: Promise<unknown>; __sheetTimer?: NodeJS.Timeout };
/** Envia o que está na fila. Uma execução por vez, para duas rodadas não acrescentarem a mesma linha. */
export function syncSheet(opts: { fetch?: Fetch; force?: boolean; env?: NodeJS.ProcessEnv } = {}): Promise<number> {
  const g = globalThis as G;
  const next = (g.__sheetRun || Promise.resolve()).catch(() => {}).then(async () => {
    const c = sheetConfig(opts.env);
    if (c === null) return 0;
    if (typeof c === 'string') throw new SheetError(c);
    let total = 0, n: number;
    do { n = await push(c, opts.fetch || fetch, !!opts.force && !total); total += n; } while (n === BATCH);
    return total;
  });
  g.__sheetRun = next;
  return next;
}

export function sheetStatus() {
  const c = sheetConfig();
  return {
    configured: c !== null, problem: typeof c === 'string' ? c : '',
    pending: one('SELECT COUNT(*) n FROM sheet_queue q JOIN clients c ON c.id = q.client_id WHERE c.is_demo = 0')!.n as number,
    error: state('error'), lastSync: state('lastSync'),
  };
}

/** Recoloca todos os clientes na fila (por exemplo, depois de trocar de planilha). */
export const queueAll = () => run("INSERT INTO sheet_queue (client_id) SELECT id FROM clients WHERE true ON CONFLICT(client_id) DO UPDATE SET version = version + 1, next_try = ''").changes;

/** Verifica a fila a cada poucos segundos enquanto o servidor está ligado. Sem fila, não chama o Google. */
export function startSheetSync(everyMs = 10_000) {
  const g = globalThis as G;
  if (g.__sheetTimer || !process.env.GOOGLE_SHEETS_ID) return;
  let last = '';
  g.__sheetTimer = setInterval(() => {
    syncSheet().then(() => { last = ''; }, (e: Error) => { if (e.message !== last) console.error('Planilha:', (last = e.message)); });
  }, everyMs);
  g.__sheetTimer.unref();
}
