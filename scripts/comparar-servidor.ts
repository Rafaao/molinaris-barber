// Servidor para comparação visual: dados das imagens e relógio fixo (pasta data-ref).
import { spawn } from 'node:child_process';
process.env.DATA_DIR = 'data-ref';
process.env.DEMO_NOW = '2027-09-23T15:40';
const { one, closeDb } = await import('../src/lib/db.ts');
const { cenario } = await import('./cenario-referencia.ts');
if (!one('SELECT 1 FROM clients LIMIT 1')) cenario();
closeDb();
spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', '3124'], { stdio: 'inherit', env: process.env });
