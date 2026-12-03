// Restaura uma cópia do banco. Pare o sistema antes.
// Uso: npm run restaurar                              (lista as cópias)
//      npm run restaurar -- <arquivo> --confirmar     (restaura)
import './env.ts';
import path from 'node:path';
import { dataDir, UserError } from '../src/lib/db.ts';
import { listBackups, restoreBackup } from '../src/lib/services/backup.ts';

const args = process.argv.slice(2);
const name = args.find((a) => !a.startsWith('--'));
if (!name) {
  console.log('Cópias em', path.join(dataDir(), 'backups'));
  for (const b of listBackups().slice(0, 20)) console.log(`  ${b.name}  (${new Date(b.at).toLocaleString('pt-BR')})`);
  console.log('\nPara restaurar: pare o sistema e rode  npm run restaurar -- NOME --confirmar');
} else {
  const file = name === path.basename(name) ? path.join(dataDir(), 'backups', name) : name;
  if (!args.includes('--confirmar')) {
    console.log('Isto substitui o banco atual por', file, '\nPare o sistema e repita o comando com --confirmar.');
    process.exit(1);
  }
  try {
    const r = restoreBackup(file);
    console.log('Banco restaurado em', r.target, '\nO banco anterior foi guardado em', r.safety, '\nLigue o sistema e confira agenda, clientes, caixa e fotos.');
  } catch (e) {
    if (!(e instanceof UserError)) throw e;
    console.error(e.message);
    process.exit(1);
  }
}
