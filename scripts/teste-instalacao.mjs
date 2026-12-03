// Teste de uma instalação VAZIA em modo de produção: primeiro acesso, cadastros, agenda,
// horários duplicados, acesso sem login, reinício e restauração. Usa uma pasta temporária.
// Uso: npm run build  e depois  node scripts/teste-instalacao.mjs [pasta-do-app-compilado]
// Precisa do Google Chrome e das dependências de desenvolvimento (playwright-core).
import { chromium } from 'playwright-core';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert/strict';

const APP = path.resolve(process.argv[2] || path.join(import.meta.dirname, '..'));
const DATA = mkdtempSync(path.join(os.tmpdir(), 'molinaris-instalacao-'));
const PORT = 3126, BASE = `http://localhost:${PORT}`, PW = 'senhaTeste123';
const env = { ...process.env, NODE_ENV: 'production', DATA_DIR: DATA, COOKIE_SECURE: '1', PROXY_HOPS: '1', BACKUP_HORAS: '24', BACKUP_MANTER: '5', GOOGLE_SHEETS_ID: '', ANTHROPIC_API_KEY: '', RESEND_API_KEY: '' };
let server, log = '';
async function start() {
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], { cwd: APP, env });
  server.stdout.on('data', (d) => (log += d)); server.stderr.on('data', (d) => (log += d));
  for (let i = 0; i < 80; i++) { try { if ((await fetch(BASE + '/api/saude')).ok) return; } catch {} await new Promise((r) => setTimeout(r, 400)); }
  throw new Error('o servidor não respondeu:\n' + log);
}
const stop = () => new Promise((r) => { if (server.exitCode !== null) return r(); server.once('exit', r); server.kill(); });
const script = (name, ...args) => spawnSync(process.execPath, [`scripts/${name}`, ...args], { cwd: APP, env, encoding: 'utf8' });
const q = (sql, ...p) => { const d = new DatabaseSync(path.join(DATA, 'rafao.db')); try { d.exec('PRAGMA busy_timeout=5000'); return Object.values(d.prepare(sql).get(...p) ?? {})[0]; } finally { d.close(); } };

const results = [], errors = [];
async function step(name, fn) {
  try { await fn(); results.push(`ok    ${name}`); } catch (e) { results.push(`FALHA ${name}: ${e.message.split('\n').slice(0, 8).join(' | ')}`); }
}
let browser, admin;
const page = async (ctx) => { const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message.slice(0, 160))); p.on('dialog', (d) => d.accept()); return p; };
const go = (p, u) => p.goto(BASE + u, { waitUntil: 'networkidle' });
const dlg = (p) => p.locator('dialog[open]');
const PNG = { name: 'f.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWMJPQAAAABJRU5ErkJggg==', 'base64') };
// dia útil daqui a uma semana ou mais (o horário padrão não abre aos domingos)
const future = (extra) => { const d = new Date(Date.now() + (7 + extra) * 864e5); while ([0, 1].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
const DAY = future(0);

try {
  await start();
  browser = await chromium.launch({ channel: 'chrome' });
  admin = await browser.newContext({ viewport: { width: 1536, height: 1024 } });
  const p = await page(admin);

  await step('site vazio abre sem erro e sem WhatsApp sem destinatário', async () => {
    for (const u of ['/', '/servicos', '/produtos', '/barbearia', '/agendar', '/recuperar', '/entrar']) {
      const r = await go(p, u);
      assert.ok(r.status() < 400, `${u} ${r.status()}`);
      assert.equal(await p.locator('a[href^="https://wa.me/?"], a[href="https://wa.me/"]').count(), 0, `link sem número em ${u}`);
    }
  });

  await step('primeiro acesso com código do servidor cria o administrador', async () => {
    await go(p, '/configurar');
    await p.locator('input[name=code]').fill(readFileSync(path.join(DATA, 'codigo-instalacao.txt'), 'utf8').trim());
    await p.locator('input[name=name]').fill('Admin Teste');
    await p.locator('input[name=login]').fill('admin@teste.test');
    await p.locator('input[name=password]').fill(PW);
    await p.getByRole('button', { name: 'Criar administrador' }).click();
    await p.waitForURL(/\/painel/);
    const c = (await admin.cookies()).find((x) => x.name === 'rafao_sessao');
    assert.ok(c.secure && c.httpOnly);
    await go(p, '/configurar');
    assert.ok(p.url().includes('/entrar') || p.url().includes('/painel'));
  });

  await step('cadastrar profissional (com foto) e serviço', async () => {
    await go(p, '/painel/configuracoes');
    await p.getByRole('button', { name: 'Novo barbeiro' }).click();
    await dlg(p).locator('input[name=name]').fill('Barbeiro Teste');
    await dlg(p).locator('input[name=photo]').setInputFiles(PNG);
    await dlg(p).getByRole('button', { name: 'Salvar profissional' }).click();
    await dlg(p).getByText('Profissional salvo.').waitFor();
    await go(p, '/painel/servicos');
    const form = p.locator('aside, .stack > section').filter({ has: p.getByRole('heading', { name: 'Novo serviço' }) }).last().locator('form');
    await form.locator('input[name=name]').fill('Corte Teste');
    await form.locator('input[name=price]').fill('40,00');
    await form.getByRole('button', { name: 'Salvar serviço' }).click();
    await p.getByText('Serviço criado.').waitFor();
    assert.equal(q('SELECT COUNT(*) FROM barbers'), 1);
    assert.equal(q('SELECT COUNT(*) FROM services'), 1);
  });

  await step('cadastrar cliente, ler na lista e recusar telefone repetido', async () => {
    for (const [name, ok] of [['Cliente Persistente', true], ['Cliente Repetido', false]]) {
      await go(p, '/painel/clientes/novo');
      await p.locator('input[name=name]').fill(name);
      await p.locator('input[name=phone]').fill('(54) 98111-2233');
      await p.getByRole('button', { name: 'Cadastrar cliente' }).click();
      if (ok) await p.waitForURL(/clientes\/\d+/); else await p.getByText(/Já existe um cliente/).waitFor();
    }
    await go(p, '/painel/clientes');
    assert.match(await p.locator('main').innerText(), /Cliente Persistente/);
    assert.equal(q('SELECT COUNT(*) FROM clients'), 1);
  });

  const create = async (name, tel, time) => {
    await go(p, `/painel/agenda/novo?d=${DAY}`);
    await p.locator('input[name=new_name]').fill(name);
    await p.locator('input[name=new_phone]').fill(tel);
    await p.locator('input[name=s]').first().check();
    await p.locator('input[name=date]').fill(DAY);
    await p.locator('input[name=time]').fill(time);
    await p.getByRole('button', { name: 'Criar agendamento' }).click();
  };
  const apptOf = (name) => q('SELECT a.id FROM appointments a JOIN clients c ON c.id=a.client_id WHERE c.name=?', name);

  await step('agendar no painel e recusar o mesmo horário', async () => {
    await create('Agenda Um', '54966660001', '09:00');
    await p.waitForURL(/\/painel\/agenda\?d=/);
    await create('Agenda Dois', '54966660002', '09:15');
    await p.getByRole('alert').first().waitFor();
    assert.equal(q('SELECT COUNT(*) FROM appointments'), 1);
  });

  await step('editar o agendamento e ler o novo horário', async () => {
    await go(p, `/painel/agenda/${apptOf('Agenda Um')}`);
    await p.locator('input[name=time]').fill('10:00');
    await p.locator('textarea[name=notes]').fill('editado no teste');
    await p.getByRole('button', { name: 'Salvar alterações' }).click();
    await p.getByText('Agendamento atualizado.').waitFor();
    await p.reload({ waitUntil: 'networkidle' });
    assert.equal(await p.locator('input[name=time]').inputValue(), '10:00');
    assert.equal(q('SELECT start_min FROM appointments WHERE id=?', apptOf('Agenda Um')), 600);
  });

  await step('cancelar libera o horário para outro cliente', async () => {
    await go(p, `/painel/agenda?d=${DAY}`);
    await p.locator('li.appt', { hasText: 'Agenda Um' }).locator('summary').click();
    await p.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await p.waitForTimeout(1200);
    assert.equal(q('SELECT status FROM appointments WHERE id=?', apptOf('Agenda Um')), 'cancelado');
    await create('Agenda Tres', '54966660003', '10:00');
    await p.waitForURL(/\/painel\/agenda\?d=/);
  });

  const toConfirm = async (name, tel) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
    const c = await page(ctx);
    await go(c, '/agendar');
    await c.locator('input[name=s]').first().check();
    await c.getByRole('button', { name: /Continuar/ }).click();
    await c.waitForURL(/agendar\/data/);
    // uma data distante, para ainda estar dentro do prazo de cancelamento pelo site
    const url = new URL(c.url());
    url.searchParams.set('d', future(7));
    await c.goto(url.href, { waitUntil: 'networkidle' });
    await c.locator('.slots span').first().click();
    await c.getByRole('button', { name: /Agendar horário/ }).click();
    await c.waitForURL(/agendar\/dados/);
    await c.locator('.mfield input').nth(0).fill(name);
    await c.locator('.mfield input').nth(1).fill(tel);
    await c.locator('input[type=date]').fill('1995-05-05');
    await c.locator('.mfield select').selectOption('Indicação');
    await c.getByRole('button', { name: /Continuar/ }).click();
    await c.getByRole('button', { name: /Confirmar agendamento/ }).waitFor();
    return { ctx, c };
  };

  await step('dois clientes confirmam o mesmo horário ao mesmo tempo: só um consegue', async () => {
    const before = q('SELECT COUNT(*) FROM appointments');
    const a = await toConfirm('Site Um', '54955550001'), b = await toConfirm('Site Dois', '54955550002');
    await Promise.all([a, b].map((x) => x.c.getByRole('button', { name: /Confirmar agendamento/ }).click()));
    await Promise.all([a, b].map((x) => x.c.waitForTimeout(2500)));
    assert.equal(q('SELECT COUNT(*) FROM appointments'), before + 1);
    const won = [a, b].filter((x) => /\/agendamento\//.test(x.c.url()));
    assert.equal(won.length, 1);
    const lost = [a, b].find((x) => !won.includes(x));
    await lost.c.getByRole('alert').first().waitFor();
    // o vencedor cancela pelo próprio link
    await won[0].c.getByRole('button', { name: /Cancelar/ }).click();
    await won[0].c.getByRole('heading', { name: /cancelado/i }).waitFor();
    await a.ctx.close(); await b.ctx.close();
  });

  await step('sem login nada administrativo é entregue', async () => {
    const id = apptOf('Agenda Tres');
    const urls = ['', '/agenda', `/agenda/${id}`, '/agenda/novo', '/clientes', '/clientes/1', '/clientes/novo', '/atendimentos', '/atendimentos/novo', '/servicos', '/produtos', '/financeiro', '/recuperacao', '/aniversariantes', '/club', '/marketing', '/whatsapp', '/whatsapp/abrir?c=1', '/relatorios', '/rankings', '/configuracoes', '/usuarios', '/conta', '/ia', '/busca?q=Cliente']
      .map((u) => '/painel' + u).concat(['/api/export?tipo=clientes', '/api/export?tipo=caixa', '/api/export?tipo=atendimentos', '/api/backup/rafao-2026-01-01-000000.db', '/minha-conta']);
    const leaked = [];
    for (const u of urls) for (const headers of [{}, { RSC: '1' }]) {
      const r = await fetch(BASE + u, { redirect: 'manual', headers });
      const body = await r.text();
      if (/Cliente Persistente|Agenda Tres|98111-?2233|54981112233|admin@teste/.test(body)) leaked.push(u);
      else if (r.status === 200 && !/\/entrar/.test(body)) leaked.push(`${u} (200 sem pedir login)`);
    }
    assert.ok(!leaked.length, leaked.join(' '));
  });

  await step('os dados e a foto continuam depois de reiniciar o servidor', async () => {
    await stop(); await start();
    await go(p, '/painel/clientes');
    assert.match(await p.locator('main').innerText(), /Cliente Persistente/);
    assert.equal(q('SELECT COUNT(*) FROM appointments'), 3);
    const photo = q('SELECT photo FROM barbers LIMIT 1');
    assert.equal((await fetch(BASE + photo)).status, 200);
  });

  await step('backup automático criado; restauração recusada com o app ligado e feita com ele parado', async () => {
    assert.match(log, /Backup automático/);
    const made = script('backup.ts');
    assert.equal(made.status, 0, made.stderr);
    const name = path.basename(made.stdout.trim().split('Backup salvo em ')[1]);
    await go(p, '/painel/clientes/novo');
    await p.locator('input[name=name]').fill('Criado Depois');
    await p.locator('input[name=phone]').fill('(54) 98111-9999');
    await p.getByRole('button', { name: 'Cadastrar cliente' }).click();
    await p.waitForURL(/clientes\/\d+/);
    const busy = script('restaurar.ts', name, '--confirmar');
    assert.notEqual(busy.status, 0);
    await stop();
    const done = script('restaurar.ts', name, '--confirmar');
    assert.equal(done.status, 0, done.stderr);
    await start();
    assert.equal(q("SELECT COUNT(*) FROM clients WHERE name='Criado Depois'"), 0);
    assert.equal(q("SELECT COUNT(*) FROM clients WHERE name='Cliente Persistente'"), 1);
    assert.ok(readdirSync(path.join(DATA, 'backups')).filter((f) => f.endsWith('.db')).length >= 2);
  });
} finally {
  await browser?.close();
  if (server) await stop();
  console.log(results.join('\n'));
  console.log(errors.length ? 'Erros de JavaScript:\n' + errors.join('\n') : 'Sem erros de JavaScript.');
  const bad = log.split('\n').filter((l) => /FALHA|⨯|Error/.test(l));
  if (bad.length) console.log('Registros do servidor:\n' + bad.slice(0, 20).join('\n'));
  rmSync(DATA, { recursive: true, force: true });
  if (results.some((r) => r.startsWith('FALHA'))) process.exitCode = 1;
}
