// Captura cada tela no tamanho da imagem original e monta [original | sistema] em referencias/comparacao.
// Uso: iniciar `node scripts/comparar-servidor.ts` e depois `node scripts/comparar.mjs [numeros...]`
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';

const BASE = 'http://localhost:3124';
const OUT = 'referencias/comparacao';
mkdirSync(OUT, { recursive: true });
const db = new DatabaseSync('data-ref/rafao.db');
db.exec('PRAGMA busy_timeout=5000');
const id = (sql, ...p) => Object.values(db.prepare(sql).get(...p))[0];
const joao = id("SELECT id FROM clients WHERE name='João Pedro'");
const silva = id("SELECT id FROM clients WHERE name='João da Silva'");
const carlos = id("SELECT id FROM clients WHERE name='Carlos Eduardo'");
const combo = id("SELECT id FROM services WHERE name='Corte + Barba'");
const pomada = id("SELECT id FROM products WHERE name='Pomada Matte'");
const appt = id("SELECT token FROM appointments WHERE client_id=? AND date='2027-09-24'", joao);

function session(login) {
  const t = randomBytes(24).toString('base64url');
  db.prepare('INSERT INTO sessions (token_hash,user_id,expires_at,created_at) VALUES (?,?,?,?)').run(createHash('sha256').update(t).digest('hex'), id('SELECT id FROM users WHERE login=?', login), '2099-01-01', '2026-01-01');
  return { name: 'rafao_sessao', value: t, url: BASE };
}
const admin = session('rafa@exemplo.test'), client = session('54999789012');
const set = (sql, ...p) => db.prepare(sql).run(...p);

/** a vitrine de celular usa os preços e horários das telas de celular; o painel usa os das telas de computador */
function modoCelular(on) {
  const price = (t, n, v) => db.prepare(`UPDATE ${t} SET price_cents=? WHERE name=?`).run(v, n);
  price('services', 'Corte', on ? 4500 : 7000); price('services', 'Barba', on ? 3000 : 4000); price('services', 'Corte + Barba', on ? 6500 : 10000);
  db.prepare("UPDATE services SET duration_min=? WHERE name='Corte'").run(on ? 45 : 30);
  db.prepare("UPDATE services SET duration_min=? WHERE name='Barba'").run(on ? 30 : 20);
  db.prepare("UPDATE services SET duration_min=? WHERE name='Corte + Barba'").run(on ? 60 : 45);
  set("UPDATE services SET active=? WHERE name='Sobrancelha'", on ? 0 : 1);
  const desc = (n, v) => set('UPDATE services SET description=? WHERE name=?', v, n);
  desc('Corte', on ? 'Estilo e personalidade em cada detalhe.' : 'Corte masculino'); desc('Barba', on ? 'Cuidado e acabamento com precisão.' : 'Barba completa'); desc('Corte + Barba', on ? 'Visual completo para você sair no estilo.' : 'Corte masculino + barba');
  set("UPDATE payment_methods SET active=? WHERE name='Outros'", on ? 1 : 0);
  for (const [n, wide, thumb] of [['Corte', 'corte', 't-corte'], ['Barba', 'barba', 't-barba'], ['Corte + Barba', 'combo', 't-combo']]) set('UPDATE services SET image=? WHERE name=?', on ? `/img/serv-${wide}.jpg` : `/img/demo/${thumb}.jpg`, n);
  set("INSERT INTO settings (key,value) VALUES ('public',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", JSON.stringify({ showcase: on ? ['Produtos de qualidade', 'Entrega rápida', 'Pagamento seguro'] : ['Produtos de qualidade', 'Reserva pelo WhatsApp', 'Retirada na barbearia'] }));
  price('products', 'Pomada Matte', on ? 3990 : 6000); price('products', 'Shampoo', on ? 4990 : 4000); price('products', 'Óleo para Barba', on ? 5990 : 5000);
  for (const [n, v] of [['Pomada Matte', on ? 3 : 1], ['Shampoo', on ? 2 : 0], ['Óleo para Barba', on ? 1 : 0]]) set('UPDATE products SET featured=? WHERE name=?', v, n);
  db.prepare("UPDATE barbers SET active=? WHERE name='Lucas'").run(on ? 0 : 1);
  db.prepare('DELETE FROM hours WHERE weekday=5 AND barber_id IS NULL').run();
  for (const [a, b] of on ? [[540, 735], [840, 1080], [1110, 1170]] : [[480, 720], [810, 1260]]) db.prepare('INSERT INTO hours (barber_id,weekday,start_min,end_min) VALUES (NULL,5,?,?)').run(a, b);
}
const setStatus = (s) => db.prepare("UPDATE appointments SET status=? WHERE date='2027-09-24'").run(s);

const D = (url, extra = {}) => ({ url, w: 1536, h: 1024, who: admin, ...extra });
const M = (url, extra = {}) => ({ url, w: 410, h: 615, scale: 1024 / 410, mobile: true, ...extra });
const fillForm = async (p) => {
  await p.locator('.mfield input').nth(0).fill('João Silva');
  await p.locator('.mfield input').nth(1).fill('(54) 99999-9999');
  await p.locator('input[type=date]').fill('1998-04-22');
  await p.locator('.mfield select').selectOption('Indicação');
};
const SCREENS = {
  1: D('/painel/recuperacao'), 2: D(`/painel/clientes?id=${joao}&ordem=cadastro`), 3: D('/painel/agenda'), 4: D('/painel'),
  19: D(`/painel/clientes/${silva}`), 30: D('/painel/configuracoes'), 31: D('/painel/rankings'), 32: D('/painel/relatorios'),
  33: D('/painel/whatsapp'), 34: D('/painel/marketing'), 35: D(`/painel/club?cliente=${carlos}`), 36: D('/painel/servicos', { off: ['Sobrancelha'] }),
  37: D('/painel/produtos'), 38: D(`/painel/atendimentos/novo?cliente=${carlos}`, { act: async (p) => { await p.locator('.pick input[type=checkbox]').first().check(); await p.locator('button[aria-label="Mais Pomada Matte"]').click(); await p.mouse.move(0, 0); } }),
  39: D('/painel/financeiro'), 40: D('/painel/aniversariantes'),
  16: M('/'), 14: M('/', { act: async (p) => { await p.evaluate(() => { const s = document.querySelector('.sec'); window.scrollTo(0, s.getBoundingClientRect().top + scrollY - 38); }); } }),
  15: M('/servicos', { off: ['Barba'] }), 6: M(`/produtos/${pomada}`), 13: M(`/agendar?s=${combo}`),
  23: M(`/agendar/data?s=${combo}&d=2027-09-24`, { free: true }),
  24: M(`/agendar/dados?s=${combo}&d=2027-09-24&t=975`, { free: true, act: fillForm }),
  25: M(`/agendar/dados?s=${combo}&d=2027-09-24&t=975`, { free: true, act: async (p) => { await fillForm(p); await p.getByRole('button', { name: /Continuar/ }).click(); } }),
  21: M(`/agendamento/${appt}`),
  27: M('/minha-conta', { who: client }),
  28: { url: '/minha-conta/club', w: 458, h: 640, scale: 2.5, mobile: true, who: client, element: '.club-art' },
  29: M('/minha-conta/presente', { who: client, birthday: true }),
};

const wanted = process.argv.slice(2).map(Number);
const list = Object.entries(SCREENS).filter(([n]) => !wanted.length || wanted.includes(+n));
const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const [n, s] of list) {
    modoCelular(!!s.mobile);
    if (s.free) setStatus('cancelado');
    for (const n of s.off || []) set('UPDATE services SET active=0 WHERE name=?', n);
    const bday = id('SELECT birthday FROM clients WHERE id=?', joao);
    if (s.birthday) db.prepare("UPDATE clients SET birthday='1998-09-23' WHERE id=?").run(joao);
    const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.scale || 1, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce' });
    if (s.who) await ctx.addCookies([s.who]);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(BASE + s.url, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    if (s.act) { await s.act(page); await page.waitForTimeout(500); }
    const shot = s.element ? await page.locator(s.element).screenshot() : await page.screenshot();
    if (process.env.MEDIR && s.mobile) console.log(await page.evaluate(() => { const k = 1024 / innerWidth, out = []; const walk = (el, d) => { for (const c of el.children) { const r = c.getBoundingClientRect(); if (!r.height || c.tagName === 'IMG' && c.classList.contains('mbg')) continue; out.push(`${'  '.repeat(d)}${c.tagName.toLowerCase()}.${String(c.getAttribute('class') || '').split(' ').join('.')} x${Math.round(r.left * k)}-${Math.round(r.right * k)} y${Math.round((r.top + scrollY) * k)}-${Math.round((r.bottom + scrollY) * k)}`); if (d < 1) walk(c, d + 1); } }; walk(document.querySelector('main.mc'), 0); return out.join(String.fromCharCode(10)); }));
    const size = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]);
    await ctx.close();
    if (s.free) setStatus('agendado');
    for (const n of s.off || []) set('UPDATE services SET active=1 WHERE name=?', n);
    if (s.birthday) db.prepare('UPDATE clients SET birthday=? WHERE id=?').run(bday, joao);
    const ref = `referencias/originais/ref${String(n).padStart(2, '0')}.webp`;
    const { width, height } = await sharp(ref).metadata();
    const mine = await sharp(shot).resize(width, height, { fit: 'cover', position: 'top' }).png().toBuffer();
    await sharp(mine).toFile(`${OUT}/${n}-sistema.png`);
    const gap = 16;
    const side = await sharp({ create: { width: width * 2 + gap, height, channels: 3, background: '#ff00ff' } })
      .composite([{ input: await sharp(ref).png().toBuffer(), left: 0, top: 0 }, { input: mine, left: width + gap, top: 0 }]).png().toBuffer();
    await sharp(side).resize({ width: width > height ? 2000 : 1400 }).jpeg({ quality: 82 }).toFile(`${OUT}/${n}.jpg`);
    console.log(n, s.url, `pagina ${size.join('x')}`, errors.length ? 'ERROS: ' + errors.join(' | ').slice(0, 200) : '');
  }
} finally {
  modoCelular(false);
  db.prepare("DELETE FROM sessions WHERE expires_at='2099-01-01'").run();
  await browser.close();
}
