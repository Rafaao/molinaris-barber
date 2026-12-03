// Teste de ponta a ponta no navegador, sobre o ambiente de comparação (data-ref, porta 3124).
// Altera dados desse ambiente: depois apague/renomeie data-ref para recriar o cenário.
import { chromium } from 'playwright-core';
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
import { codeAt } from '../src/lib/totp.ts';

const BASE = 'http://localhost:3124';
const db = new DatabaseSync('data-ref/rafao.db');
db.exec('PRAGMA busy_timeout=5000');
const one = (sql, ...p) => Object.values(db.prepare(sql).get(...p) ?? {})[0];
function cookie(userId) {
  const t = randomBytes(24).toString('base64url');
  db.prepare('INSERT INTO sessions (token_hash,user_id,expires_at,created_at) VALUES (?,?,?,?)').run(createHash('sha256').update(t).digest('hex'), userId, '2099-02-02', '2026-01-01');
  return { name: 'rafao_sessao', value: t, url: BASE };
}
const browser = await chromium.launch({ channel: 'chrome' });
const results = [];
const errors = [];
async function flow(name, who, size, fn) {
  const ctx = await browser.newContext({ viewport: size });
  if (who) await ctx.addCookies([cookie(one('SELECT id FROM users WHERE role=? LIMIT 1', who))]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message.slice(0, 120)}`));
  page.on('dialog', (d) => d.accept());
  try { await fn(page); results.push(`ok    ${name}`); } catch (e) { results.push(`FALHA ${name}: ${e.message.split('\n')[0]}`); }
  await ctx.close();
}
const go = (p, u) => p.goto(BASE + u, { waitUntil: 'networkidle' });
const desk = { width: 1536, height: 1024 }, phone = { width: 390, height: 800 };

await flow('agendamento público completo', null, phone, async (p) => {
  const before = one('SELECT COUNT(*) FROM appointments');
  await go(p, '/agendar');
  await p.locator('input[name=s]').first().check();
  await p.getByRole('button', { name: /Continuar/ }).click();
  await p.waitForURL(/agendar\/data/);
  await p.locator('.slots span').first().click();
  await p.getByRole('button', { name: /Agendar horário/ }).click();
  await p.waitForURL(/agendar\/dados/);
  await p.locator('.mfield input').nth(0).fill('Fluxo Teste');
  await p.locator('.mfield input').nth(1).fill('(54) 98877-6655');
  await p.locator('input[type=date]').fill('1995-05-05');
  await p.locator('.mfield select').selectOption('Indicação');
  await p.getByRole('button', { name: /Continuar/ }).click();
  await p.getByRole('button', { name: /Confirmar agendamento/ }).click();
  await p.waitForURL(/\/agendamento\//);
  assert.equal(one('SELECT COUNT(*) FROM appointments'), before + 1);
});

await flow('atendimento com produto, pagamento e estoque', 'admin', desk, async (p) => {
  const cid = one("SELECT id FROM clients WHERE name='Carlos Eduardo'");
  const stock = one("SELECT qty FROM products WHERE name='Pomada Matte'"), n = one('SELECT COUNT(*) FROM attendances');
  await go(p, `/painel/atendimentos/novo?cliente=${cid}`);
  await p.locator('.pick input[type=checkbox]').first().check();
  await p.locator('button[aria-label="Mais Pomada Matte"]').click();
  await p.getByRole('button', { name: /PIX/ }).click();
  await p.getByRole('button', { name: /Concluir atendimento/ }).dblclick();
  await p.waitForURL(/atendimentos\/\d+/);
  assert.equal(one('SELECT COUNT(*) FROM attendances'), n + 1);
  assert.equal(one("SELECT qty FROM products WHERE name='Pomada Matte'"), stock - 1);
});

await flow('configurações: salvar dados e horários', 'admin', desk, async (p) => {
  await go(p, '/painel/configuracoes');
  await p.locator('input[name=address]').fill('Rua Teste, 10');
  await p.getByRole('button', { name: 'Salvar dados' }).click();
  await p.getByText('Dados salvos.').waitFor();
  assert.match(one("SELECT value FROM settings WHERE key='shop'"), /Rua Teste, 10/);
  await p.getByRole('button', { name: 'Salvar horários' }).click();
  await p.getByText('Horários salvos.').waitFor();
  assert.ok(one('SELECT COUNT(*) FROM hours') >= 10);
});

await flow('serviços: desativar em lote e reativar', 'admin', desk, async (p) => {
  await go(p, '/painel/servicos');
  await p.locator('tbody input[name=sel]').first().check();
  await p.getByRole('button', { name: 'Desativar' }).first().click();
  await p.getByText('item(ns) desativado(s).').waitFor();
  assert.ok(one('SELECT COUNT(*) FROM services WHERE active=0') >= 1);
  await p.locator('tbody input[name=sel]').first().check();
  await p.getByRole('button', { name: 'Ativar' }).first().click();
  await p.getByText('item(ns) ativado(s).').waitFor();
});

await flow('aniversários: editar benefício', 'admin', desk, async (p) => {
  await go(p, '/painel/aniversariantes');
  await p.getByRole('button', { name: 'Editar: Desconto especial' }).click();
  await p.locator('dialog[open] input[name=discountText]').fill('10% de desconto');
  await p.locator('dialog[open]').getByRole('button', { name: 'Salvar benefício' }).click();
  await p.locator('dialog[open]').getByText('Benefício salvo.').waitFor();
});

await flow('cliente: área própria sem acesso ao painel', 'client', phone, async (p) => {
  await go(p, '/minha-conta');
  await p.getByText('Meus cortes').waitFor();
  await go(p, '/painel/financeiro');
  assert.ok(!(await p.content()).includes('Resumo do caixa'));
});

for (const [role, allowed, denied] of [['barber', '/painel/agenda', '/painel/financeiro'], ['reception', '/painel/clientes', '/painel/usuarios']]) {
  await flow(`perfil ${role}: permissões`, role, desk, async (p) => {
    await go(p, allowed);
    await p.waitForURL(new RegExp(allowed));
    await go(p, denied);
    await p.waitForURL(/sem-acesso/);
  });
}

/* ---------- acesso por perfil (login pela tela) ---------- */
const PW = 'senhaTeste123';
const login = async (p, user, pw = PW, otp = '') => {
  await go(p, '/entrar');
  await p.locator('input[name=login]').fill(user);
  await p.locator('input[name=password]').fill(pw);
  if (otp) await p.locator('input[name=otp]').fill(otp);
  await p.locator('main button[type=submit]').click();
};
const dlg = (p) => p.locator('dialog[open]');

await flow('administrador cria usuários de cada perfil', 'admin', desk, async (p) => {
  const barber = one('SELECT id FROM barbers WHERE active=1 ORDER BY id DESC LIMIT 1');
  for (const role of ['manager', 'reception', 'barber', 'admin']) {
    await go(p, '/painel/usuarios');
    await p.getByRole('button', { name: 'Novo usuário' }).click();
    await dlg(p).locator('input[name=name]').fill('Teste ' + role);
    await dlg(p).locator('input[name=login]').fill(role + '@fluxo.test');
    await dlg(p).locator('select[name=role]').selectOption(role);
    if (role === 'barber') await dlg(p).locator('select[name=barber_id]').selectOption(String(barber));
    await dlg(p).locator('input[name=password]').fill(PW);
    await dlg(p).getByRole('button', { name: 'Salvar usuário' }).click();
    await dlg(p).getByText('Usuário salvo.').waitFor();
  }
  assert.equal(one("SELECT COUNT(*) FROM users WHERE login LIKE '%@fluxo.test'"), 4);
});

for (const [role, ok, no] of [['manager', '/painel/financeiro', '/painel/usuarios'], ['reception', '/painel/clientes', '/painel/financeiro'], ['barber', '/painel/agenda', '/painel/clientes']]) {
  await flow(`login ${role}, rota permitida e bloqueada, sair`, null, desk, async (p) => {
    await login(p, role + '@fluxo.test');
    await p.waitForURL(/\/painel/);
    await go(p, ok);
    assert.ok(p.url().includes(ok), p.url());
    await go(p, no);
    await p.waitForURL(/sem-acesso/);
  });
}

await flow('barbeiro: não vê clientes alheios nem exporta o caixa', null, desk, async (p) => {
  await login(p, 'barber@fluxo.test');
  await p.waitForURL(/\/painel/);
  const barber = one("SELECT barber_id FROM users WHERE login='barber@fluxo.test'");
  const own = one('SELECT COUNT(*) FROM clients c WHERE active=1 AND id IN (SELECT client_id FROM appointments WHERE barber_id=? UNION SELECT client_id FROM attendances WHERE barber_id=?)', barber, barber);
  await go(p, '/painel/agenda/novo');
  const n = await p.locator('select[name=client_id] option').evaluateAll((o) => o.filter((x) => Number(x.value) > 0).length);
  assert.equal(n, own);
  assert.equal((await p.request.get(BASE + '/api/export?tipo=caixa')).status(), 403);
  assert.equal((await p.request.get(BASE + '/api/export?tipo=clientes')).status(), 403);
  const csv = await (await p.request.get(BASE + '/api/export?tipo=atendimentos')).text();
  const name = one('SELECT name FROM barbers WHERE id=?', barber);
  assert.ok(csv.split('\r\n').slice(1).every((l) => l.includes(name)));
});

await flow('cliente: código de acesso, ativação, login e recuperação de senha', 'admin', desk, async (p) => {
  const cid = one('SELECT id FROM clients WHERE active=1 AND id NOT IN (SELECT client_id FROM users WHERE client_id IS NOT NULL) ORDER BY id LIMIT 1');
  const tel = one('SELECT phone FROM clients WHERE id=?', cid);
  const generate = async () => {
    await go(p, `/painel/clientes/${cid}`);
    await p.locator('main summary[aria-label="Mais ações"]').first().click();
    await p.getByRole('button', { name: 'Gerar código de acesso' }).click();
    await dlg(p).getByRole('button', { name: 'Gerar novo código' }).click();
    return (await dlg(p).locator('.code-out').innerText()).trim();
  };
  const ctx = await browser.newContext({ viewport: phone });
  const c = await ctx.newPage();
  let code = await generate();
  await go(c, '/ativar');
  await c.locator('input[name=phone]').fill(tel);
  await c.locator('input[name=code]').fill(code);
  await c.locator('input[name=password]').fill(PW);
  await c.locator('input[name=confirm]').fill(PW);
  await c.getByRole('button', { name: 'Ativar acesso' }).click();
  await c.waitForURL(/minha-conta/);
  const other = one('SELECT token FROM appointments WHERE client_id<>? LIMIT 1', cid);
  await go(c, '/painel');
  assert.ok(!/\/painel$/.test(c.url()), 'cliente entrou no painel');
  assert.ok(other);
  await ctx.clearCookies();
  code = await generate();
  await go(c, '/recuperar');
  await c.locator('input[name=login]').fill(tel);
  await c.locator('input[name=code]').fill(code);
  await c.locator('input[name=password]').fill('outraSenha456');
  await c.locator('input[name=confirm]').fill('outraSenha456');
  await c.getByRole('button', { name: 'Redefinir senha' }).click();
  await c.waitForLoadState('networkidle');
  await c.waitForTimeout(1500);
  await ctx.clearCookies();
  await login(c, tel, 'outraSenha456');
  await c.waitForURL(/minha-conta/);
  await ctx.close();
});

await flow('duas etapas: ativar, exigir no login e alterar a senha', null, desk, async (p) => {
  await login(p, 'admin@fluxo.test');
  await p.waitForURL(/\/painel/);
  await go(p, '/painel/conta');
  await p.getByRole('button', { name: 'Ativar' }).click();
  await p.locator('.totp-key').waitFor();
  const secret = (await p.locator('.totp-key').innerText()).replace(/\s/g, '');
  const step = () => Math.floor(Date.now() / 30000);
  await p.locator('input[name=otp]').fill(codeAt(secret, step() - 1));
  await p.getByRole('button', { name: 'Confirmar e ativar' }).click();
  await p.getByText('Ativada').first().waitFor();
  await p.context().clearCookies();
  await login(p, 'admin@fluxo.test');
  await p.getByRole('alert').first().waitFor();
  assert.ok(p.url().includes('/entrar'));
  await p.locator('input[name=otp]').fill(codeAt(secret, step()));
  await p.locator('input[name=password]').fill(PW);
  await p.locator('main button[type=submit]').click();
  await p.waitForURL(/\/painel/);
  await go(p, '/painel/conta');
  await p.locator('input[name=current]').first().fill(PW);
  await p.locator('input[name=password]').fill('novaSenha789');
  await p.locator('input[name=confirm]').fill('novaSenha789');
  await p.getByRole('button', { name: 'Alterar senha' }).click();
  await p.getByRole('status').first().waitFor();
});

/* ---------- cadastros ---------- */
await flow('serviços: criar, recusar duplicado e manter após recarregar', 'admin', desk, async (p) => {
  await go(p, '/painel/servicos');
  const form = p.locator('aside, .stack > section').filter({ has: p.getByRole('heading', { name: 'Novo serviço' }) }).last().locator('form');
  for (const msg of ['Serviço criado.', 'Já existe um serviço com este nome.']) {
    await form.locator('input[name=name]').fill('Serviço Fluxo');
    await form.locator('input[name=price]').fill('33,00');
    await form.getByRole('button', { name: 'Salvar serviço' }).click();
    await p.getByText(msg).waitFor();
  }
  await p.reload();
  await p.getByRole('cell', { name: /Serviço Fluxo/ }).first().waitFor();
  assert.equal(one("SELECT COUNT(*) FROM services WHERE name='Serviço Fluxo'"), 1);
});

await flow('cliente: cadastrar pelo atendimento, editar, arquivar e reativar', 'admin', desk, async (p) => {
  await go(p, '/painel/atendimentos/novo');
  await p.getByRole('link', { name: 'Cadastrar cliente' }).click();
  await p.waitForURL(/clientes\/novo/);
  await p.locator('input[name=name]').fill('Retorno Fluxo');
  await p.locator('input[name=phone]').fill('(54) 97777-1234');
  await p.getByRole('button', { name: 'Cadastrar cliente' }).click();
  await p.waitForURL(/atendimentos\/novo\?cliente=\d+/);
  const id = one("SELECT id FROM clients WHERE name='Retorno Fluxo'");
  await go(p, `/painel/clientes/${id}`);
  await p.locator('main summary[aria-label="Mais ações"]').first().click();
  await p.getByRole('button', { name: 'Arquivar cliente' }).click();
  await p.waitForURL(/\/painel\/clientes$/);
  assert.equal(one('SELECT active FROM clients WHERE id=?', id), 0);
  await go(p, '/painel/clientes?aba=arquivados');
  await p.getByRole('button', { name: 'Reativar cliente' }).click();
  await p.waitForTimeout(1200);
  assert.equal(one('SELECT active FROM clients WHERE id=?', id), 1);
  const csv = await (await p.request.get(BASE + '/api/export?tipo=clientes&q=Retorno')).text();
  assert.equal(csv.trim().split('\r\n').length, 2);
});

await flow('caixa: registrar saída e estornar', 'admin', desk, async (p) => {
  await go(p, '/painel/financeiro?aba=caixa');
  await p.getByRole('button', { name: 'Registrar movimentação' }).click();
  await dlg(p).locator('select[name=kind]').selectOption('saida');
  await dlg(p).locator('input[name=amount]').fill('12,34');
  await dlg(p).locator('input[name=description]').fill('Saída Fluxo');
  await dlg(p).getByRole('button', { name: 'Registrar' }).click();
  await dlg(p).getByText('Movimentação registrada.').waitFor();
  await p.reload({ waitUntil: 'networkidle' });
  await p.locator('tr', { hasText: 'Saída Fluxo' }).getByRole('button', { name: 'Estornar' }).click();
  await dlg(p).locator('input[name=reason]').fill('teste');
  await dlg(p).getByRole('button', { name: 'Estornar lançamento' }).click();
  await p.getByText('Estornado').first().waitFor();
  assert.equal(one("SELECT COUNT(*) FROM cash_entries WHERE description LIKE '%Saída Fluxo%'"), 2);
});

await flow('marketing: campanha com material e exclusão', 'admin', desk, async (p) => {
  await go(p, '/painel/marketing?aba=campanhas');
  await p.getByRole('button', { name: 'Nova campanha' }).click();
  await dlg(p).locator('input[name=name]').fill('Campanha Fluxo');
  await dlg(p).locator('input[name=channel]').fill('Instagram');
  await dlg(p).locator('input[name=image]').setInputFiles({ name: 'm.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWMJPQAAAABJRU5ErkJggg==', 'base64') });
  await dlg(p).getByRole('button', { name: 'Salvar campanha' }).click();
  await dlg(p).getByText('Campanha salva.').waitFor();
  const img = one("SELECT image FROM campaigns WHERE name='Campanha Fluxo'");
  assert.equal((await p.request.get(BASE + img)).status(), 200);
  await p.reload({ waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Excluir Campanha Fluxo' }).click();
  await p.waitForTimeout(1200);
  assert.equal(one("SELECT COUNT(*) FROM campaigns WHERE name='Campanha Fluxo'"), 0);
});

await flow('marcadores clicáveis: permissão do Gestor e benefício de aniversário', 'admin', desk, async (p) => {
  const perm = () => one("SELECT COUNT(*) FROM role_permissions WHERE role='manager' AND permission='backup.manage'");
  await go(p, '/painel/configuracoes');
  const before = perm();
  await p.getByRole('button', { name: /^Gestor: Backup/ }).click();
  await p.waitForTimeout(1200);
  assert.notEqual(perm(), before);
  await go(p, '/painel/aniversariantes');
  const val = () => one("SELECT value FROM settings WHERE key='birthday'");
  const v = val();
  await p.getByRole('button', { name: /(Ativar|Desativar): Brinde/ }).click();
  await p.waitForTimeout(1200);
  assert.notEqual(val(), v);
});

await flow('WhatsApp: mensagem rápida abre com contato e texto editado', 'admin', desk, async (p) => {
  const cid = one('SELECT id FROM clients WHERE active=1 LIMIT 1');
  const n = one('SELECT COUNT(*) FROM contacts');
  const r = await p.request.get(`${BASE}/painel/whatsapp/abrir?c=${cid}&k=livre&texto=${encodeURIComponent('Oi {nome}, teste')}`, { maxRedirects: 0 });
  assert.match(r.headers().location, new RegExp('^https://wa\\.me/55\\d+\\?text='));
  assert.ok(decodeURIComponent(r.headers().location).includes(', teste'));
  assert.equal(one('SELECT COUNT(*) FROM contacts'), n + 1);
  await go(p, '/painel/recuperacao');
  await p.locator('select[aria-label=Cliente]').selectOption(String(cid));
  assert.ok(await p.getByRole('button', { name: 'Enviar pelo WhatsApp' }).isEnabled());
});

await flow('IA sem chave: orientação clara', 'admin', desk, async (p) => {
  await go(p, '/painel/ia');
  assert.match(await p.locator('main').innerText(), /ANTHROPIC_API_KEY/);
});

await flow('todas as telas do painel abrem sem erro', 'admin', desk, async (p) => {
  const bad = [];
  const urls = ['', '/agenda', '/agenda?v=semana', '/agenda?v=mes', '/agenda/novo', '/clientes', '/clientes?aba=arquivados', '/clientes/1', '/atendimentos', '/atendimentos?busca=corte&st=concluido', '/atendimentos/1', '/servicos', '/produtos', '/produtos/1', '/financeiro', '/financeiro?aba=caixa', '/financeiro?aba=faturamento', '/recuperacao', '/aniversariantes', '/club', '/club?aba=clientes', '/club?aba=recompensas', '/club?aba=historico', '/club?aba=regras', '/marketing', '/marketing?aba=materiais', '/whatsapp', '/whatsapp?aba=modelos', '/relatorios', '/relatorios?aba=clientes', '/rankings', '/configuracoes', '/usuarios', '/conta', '/ia', '/busca?q=a'].map((u) => '/painel' + u)
    .concat(['/', '/servicos', '/produtos', '/produtos/1', '/barbearia', '/agendar', '/recuperar', '/ativar']);
  for (const u of urls) {
    const r = await go(p, u);
    if (r.status() >= 400 || /Algo deu errado|Application error/.test(await p.locator('body').innerText())) bad.push(`${u} (${r.status()})`);
  }
  assert.ok(!bad.length, bad.join(' '));
});

/* ---------- agenda ---------- */
await flow('cliente remarca e cancela pelo site', null, phone, async (p) => {
  const a = db.prepare("SELECT a.id, a.token, a.date, a.start_min FROM appointments a JOIN clients c ON c.id=a.client_id WHERE c.name='Fluxo Teste' ORDER BY a.id DESC LIMIT 1").get();
  // dentro do prazo de antecedência o site não deixa remarcar: usa uma data mais distante
  db.prepare("UPDATE appointments SET date='2027-09-30' WHERE id=?").run(a.id);
  a.date = '2027-09-30';
  await go(p, `/agendamento/${a.token}`);
  await p.getByRole('link', { name: /Editar/ }).click();
  await p.waitForURL(/remarcar/);
  await p.locator('.slots span').nth(3).click();
  await p.getByRole('button', { name: /Confirmar novo horário/ }).click();
  await p.waitForURL(new RegExp(a.token + '$'));
  const b = db.prepare('SELECT date, start_min FROM appointments WHERE id=?').get(a.id);
  assert.ok(b.start_min !== a.start_min || b.date !== a.date, 'não remarcou');
  await p.getByRole('button', { name: /Cancelar/ }).click();
  await p.getByRole('heading', { name: /cancelado/i }).waitFor();
  await p.waitForTimeout(800);
  assert.equal(one('SELECT status FROM appointments WHERE id=?', a.id), 'cancelado');
});

await flow('painel: criar, impedir conflito, mudar status e bloquear', 'admin', desk, async (p) => {
  const day = '2027-10-12', svc = one('SELECT id FROM services WHERE active=1 ORDER BY id LIMIT 1');
  const create = async (name, tel, time) => {
    await go(p, `/painel/agenda/novo?d=${day}`);
    await p.locator('input[name=new_name]').fill(name);
    await p.locator('input[name=new_phone]').fill(tel);
    await p.locator(`input[name=s][value="${svc}"]`).check();
    await p.locator('input[name=time]').fill(time);
    await p.getByRole('button', { name: 'Criar agendamento' }).click();
  };
  await create('Agenda Um', '54966660001', '09:00');
  await p.waitForURL(/\/painel\/agenda\?d=/);
  await create('Agenda Dois', '54966660002', '09:00');
  await p.getByRole('alert').first().waitFor();
  assert.equal(one("SELECT COUNT(*) FROM clients WHERE name='Agenda Dois'"), 0);
  const id = one("SELECT a.id FROM appointments a JOIN clients c ON c.id=a.client_id WHERE c.name='Agenda Um'");
  for (const [label, status] of [['Confirmar', 'confirmado'], ['Marcar falta', 'falta']]) {
    await go(p, `/painel/agenda?d=${day}`);
    await p.locator('li.appt', { hasText: 'Agenda Um' }).locator('summary').click();
    await p.getByRole('button', { name: label, exact: true }).click();
    await p.waitForTimeout(1200);
    assert.equal(one('SELECT status FROM appointments WHERE id=?', id), status);
  }
  await go(p, `/painel/agenda?d=${day}`);
  await p.getByRole('button', { name: 'Bloquear horário' }).click();
  await dlg(p).locator('input[name=start]').fill('14:00');
  await dlg(p).locator('input[name=end]').fill('15:00');
  await dlg(p).getByRole('button', { name: 'Bloquear', exact: true }).click();
  await dlg(p).getByRole('status').waitFor();
  await create('Agenda Tres', '54966660003', '14:00');
  await p.getByRole('alert').first().waitFor();
});

await flow('produto: criar, recusar estoque negativo, repor; estornar atendimento', 'admin', desk, async (p) => {
  await go(p, '/painel/produtos');
  await p.getByRole('button', { name: 'Novo produto' }).click();
  await dlg(p).locator('input[name=name]').fill('Produto Fluxo');
  await dlg(p).locator('input[name=price]').fill('20,00');
  await dlg(p).locator('input[name=qty]').fill('1');
  await dlg(p).getByRole('button', { name: 'Salvar produto' }).click();
  await dlg(p).getByText('Produto criado.').waitFor();
  const id = one("SELECT id FROM products WHERE name='Produto Fluxo'");
  await go(p, `/painel/produtos/${id}`);
  const stock = p.locator('form').filter({ has: p.locator('select[name=kind]') });
  await stock.locator('select[name=kind]').selectOption('saida');
  await stock.locator('input[name=qty]').fill('5');
  await stock.getByRole('button', { name: 'Registrar' }).click();
  await stock.getByRole('alert').waitFor();
  assert.equal(one('SELECT qty FROM products WHERE id=?', id), 1);
  await stock.locator('select[name=kind]').selectOption('entrada');
  await stock.locator('input[name=qty]').fill('3');
  await stock.getByRole('button', { name: 'Registrar' }).click();
  await stock.getByRole('status').waitFor();
  assert.equal(one('SELECT qty FROM products WHERE id=?', id), 4);
  const att = one("SELECT a.id FROM attendances a JOIN attendance_items i ON i.attendance_id=a.id WHERE a.status='concluido' AND i.kind='product' ORDER BY a.id DESC LIMIT 1");
  const item = db.prepare("SELECT ref_id, qty FROM attendance_items WHERE attendance_id=? AND kind='product' LIMIT 1").get(att);
  const q0 = one('SELECT qty FROM products WHERE id=?', item.ref_id);
  await go(p, `/painel/atendimentos/${att}`);
  await p.locator('input[name=reason]').fill('teste de estorno');
  await p.getByRole('button', { name: 'Estornar', exact: true }).click();
  await p.getByText('Estornado. Motivo').waitFor();
  assert.equal(one('SELECT qty FROM products WHERE id=?', item.ref_id), q0 + item.qty);
});

await flow('Club: ajustar pontos e resgatar', 'admin', desk, async (p) => {
  const cid = one('SELECT id FROM clients WHERE active=1 ORDER BY id LIMIT 1');
  await go(p, `/painel/club?cliente=${cid}`);
  await p.getByRole('button', { name: 'Ajuste manual de pontos' }).click();
  await dlg(p).locator('input[name=points]').fill('1000');
  await dlg(p).locator('input[name=reason]').fill('teste');
  await dlg(p).getByRole('button', { name: 'Registrar' }).click();
  await dlg(p).getByText('Ajuste registrado.').waitFor();
  await p.reload({ waitUntil: 'networkidle' });
  const n = one("SELECT COUNT(*) FROM club_ledger WHERE client_id=? AND kind='resgate'", cid);
  await p.getByRole('button', { name: /^Resgatar/ }).first().click();
  await p.waitForTimeout(1500);
  assert.equal(one("SELECT COUNT(*) FROM club_ledger WHERE client_id=? AND kind='resgate'", cid), n + 1);
});

await flow('usuário desativado não entra; backup', 'admin', desk, async (p) => {
  await go(p, '/painel/usuarios');
  await p.getByRole('button', { name: 'Editar Teste reception' }).click();
  await dlg(p).locator('input[name=active]').uncheck();
  await dlg(p).getByRole('button', { name: 'Salvar usuário' }).click();
  await dlg(p).getByText('Usuário salvo.').waitFor();
  assert.equal(one("SELECT active FROM users WHERE login='reception@fluxo.test'"), 0);
  const ctx = await browser.newContext();
  const c = await ctx.newPage();
  await login(c, 'reception@fluxo.test');
  await c.getByRole('alert').first().waitFor();
  await ctx.close();
  await go(p, '/painel/configuracoes');
  await p.getByRole('button', { name: 'Fazer backup agora' }).click();
  await p.getByText('Backup criado').waitFor();
});

await flow('painel sem rolagem lateral no celular e no tablet', 'admin', phone, async (p) => {
  const wide = [];
  for (const size of [phone, { width: 820, height: 1180 }]) {
    await p.setViewportSize(size);
    for (const u of ['', '/agenda', '/clientes', '/atendimentos', '/servicos', '/produtos', '/financeiro', '/recuperacao', '/aniversariantes', '/club', '/marketing', '/whatsapp', '/relatorios', '/rankings', '/configuracoes']) {
      await go(p, '/painel' + u);
      const w = await p.evaluate(() => document.documentElement.scrollWidth);
      if (w > size.width + 2) wide.push(`${u || '/'}@${size.width}=${w}`);
    }
  }
  assert.ok(!wide.length, wide.join(" "));
});

db.prepare("DELETE FROM sessions WHERE expires_at='2099-02-02'").run();
await browser.close();
console.log(results.join('\n'));
console.log(errors.length ? 'Erros de página:\n' + errors.join('\n') : 'Sem erros de JavaScript.');
