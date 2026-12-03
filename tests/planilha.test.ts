import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createVerify, generateKeyPairSync } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = mkdtempSync(path.join(os.tmpdir(), 'rafao-planilha-'));
process.env.DATA_DIR = tmp;
const { closeDb, run } = await import('../src/lib/db.ts');
const clients = await import('../src/lib/services/clients.ts');
const sheets = await import('../src/lib/services/sheets.ts');
after(() => { closeDb(); rmSync(tmp, { recursive: true, force: true }); });

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const keyFile = path.join(tmp, 'conta.json');
writeFileSync(keyFile, JSON.stringify({ client_email: 'robo@teste.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) }));
const env = { GOOGLE_SHEETS_ID: 'planilha-de-teste-0123456789', GOOGLE_SERVICE_ACCOUNT_FILE: keyFile } as unknown as NodeJS.ProcessEnv;

/** Google Sheets de mentira, só com as chamadas usadas. */
const sheet: { tabs: string[]; rows: string[][] } = { tabs: ['Página1'], rows: [] };
let loseAnswer = false, offline = false;
const google = (async (input: string, init: RequestInit = {}) => {
  const url = decodeURIComponent(String(input)), method = init.method || 'GET';
  if (offline) throw new Error('sem rede');
  const ok = (j: unknown) => new Response(JSON.stringify(j), { status: 200 });
  if (url.startsWith('https://oauth2.googleapis.com/token')) {
    const [h, p, s] = new URLSearchParams(String(init.body)).get('assertion')!.split('.');
    assert.ok(createVerify('RSA-SHA256').update(`${h}.${p}`).verify(publicKey, s, 'base64url'));
    assert.equal(JSON.parse(Buffer.from(p, 'base64url').toString()).scope, 'https://www.googleapis.com/auth/spreadsheets');
    return ok({ access_token: 't', expires_in: 3600 });
  }
  const body = init.body ? JSON.parse(String(init.body)) : null;
  if (url.includes('?fields=')) return ok({ sheets: sheet.tabs.map((title) => ({ properties: { title } })) });
  if (url.endsWith(':batchUpdate') && body.requests) { sheet.tabs.push(body.requests[0].addSheet.properties.title); return ok({}); }
  if (url.endsWith('/values:batchUpdate')) {
    assert.equal(body.valueInputOption, 'RAW');
    for (const d of body.data) sheet.rows[+/!A(\d+):/.exec(d.range)![1] - 1] = d.values[0];
    return ok({});
  }
  if (url.includes(':append')) {
    sheet.rows.push(...body.values);
    if (loseAnswer) { loseAnswer = false; throw new Error('resposta perdida'); }
    return ok({});
  }
  if (method === 'PUT') { sheet.rows[0] = body.values[0]; return ok({}); }
  return ok({ values: sheet.rows });
}) as unknown as typeof fetch;
const sync = () => sheets.syncSheet({ fetch: google, env, force: true });
const body = () => sheet.rows.slice(1).map((r) => [r[0], r[1], r[8]]);

test('cadastro vai para a planilha uma única vez, com aba e cabeçalho criados', async () => {
  clients.saveClient({ name: '=Ana Planilha', phone: '54 99900-0001' });
  assert.equal(await sync(), 1);
  assert.equal(await sync(), 0);
  assert.deepEqual(sheet.rows[0], sheets.HEADER);
  assert.ok(sheet.tabs.includes('Clientes'));
  assert.equal(sheet.rows.length, 2);
  assert.equal(sheet.rows[1][0].replace(/\D/g, ''), '54999000001');
  assert.deepEqual(body()[0].slice(1), ['=Ana Planilha', 'Ativo']); // gravado como texto (RAW)
});

test('telefone repetido é recusado no sistema, inclusive sem o nono dígito ou com +55', () => {
  assert.throws(() => clients.saveClient({ name: 'Cópia', phone: '+55 (54) 99900-0001' }), /Já existe/);
  assert.throws(() => clients.saveClient({ name: 'Cópia', phone: '54 9900-0001' }), /Já existe/);
});

test('editar o telefone e arquivar atualizam a mesma linha', async () => {
  const id = clients.findByPhone('54999000001')!.id;
  clients.saveClient({ name: 'Ana Editada', phone: '54999000002' }, id);
  await sync();
  run('UPDATE clients SET active = 0 WHERE id = ?', id);
  await sync();
  assert.equal(sheet.rows.length, 2);
  assert.deepEqual(body()[0].slice(1), ['Ana Editada', 'Arquivado']);
});

test('resposta perdida ou falta de internet não duplicam nem perdem o cadastro', async () => {
  clients.saveClient({ name: 'Bruno Rede', phone: '54999000003' });
  offline = true;
  await assert.rejects(sync(), /Sem conexão/);
  assert.equal(sheets.sheetStatus().pending, 1);
  offline = false; loseAnswer = true;
  await assert.rejects(sync(), /Sem conexão/);
  await sync();
  assert.equal(sheet.rows.filter((r) => r[1] === 'Bruno Rede').length, 1);
  assert.equal(sheets.sheetStatus().pending, 0);
});

test('linha já digitada na planilha com o mesmo telefone é aproveitada', async () => {
  sheet.rows.push(['54999000004', 'Carla à mão']);
  const before = sheet.rows.length;
  clients.saveClient({ name: 'Carla Sistema', phone: '54999000004' });
  await Promise.all([sync(), sync()]);
  assert.equal(sheet.rows.length, before);
  assert.equal(sheet.rows.at(-1)![1], 'Carla Sistema');
});

test('número antigo reaproveitado por outro cliente não apaga ninguém', async () => {
  const id = clients.findByPhone('54999000003')!.id;
  clients.saveClient({ name: 'Bruno Rede', phone: '54999000006' }, id);
  clients.saveClient({ name: 'Elis Nova', phone: '54999000003' });
  const before = sheet.rows.length;
  await sync();
  assert.equal(sheet.rows.length, before + 1);
  for (const name of ['Bruno Rede', 'Elis Nova']) assert.equal(sheet.rows.filter((r) => r[1] === name).length, 1);
});

test('não sobrescreve aba com outro conteúdo; exemplos e configuração incompleta não enviam', async () => {
  sheet.rows[0] = ['Outra', 'coisa'];
  clients.saveClient({ name: 'Davi Aba', phone: '54999000005' });
  await assert.rejects(sync(), /outro conteúdo/);
  assert.deepEqual(sheet.rows[0], ['Outra', 'coisa']);
  assert.equal(sheets.sheetConfig({} as NodeJS.ProcessEnv), null);
  assert.match(String(sheets.sheetConfig({ GOOGLE_SHEETS_ID: env.GOOGLE_SHEETS_ID } as unknown as NodeJS.ProcessEnv)), /credencial/);
  process.env.DATA_DIR = path.join(tmp, 'data-demo');
  assert.equal(sheets.sheetConfig(env), null);
  process.env.DATA_DIR = tmp;
});
