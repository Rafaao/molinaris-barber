// Testa a ligação com a planilha e envia o que estiver pendente.
// Uso: npm run planilha            (envia a fila)
//      npm run planilha -- --tudo  (reenvia todos os clientes, atualizando as linhas existentes)
import './env.ts';
import { queueAll, sheetConfig, sheetStatus, syncSheet } from '../src/lib/services/sheets.ts';

const c = sheetConfig();
if (c === null) {
  console.log('Planilha não configurada: defina GOOGLE_SHEETS_ID e GOOGLE_SERVICE_ACCOUNT_FILE no .env.local (veja o README).');
  process.exit(1);
}
if (typeof c === 'string') { console.error(c); process.exit(1); }
if (process.argv.includes('--tudo')) queueAll();
console.log('Conta de serviço:', c.email, '\nAba:', c.tab, '\nClientes na fila:', sheetStatus().pending);
try {
  console.log('Enviados:', await syncSheet({ force: true }));
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}
