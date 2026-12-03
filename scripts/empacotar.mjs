// Gera o pacote para enviar a quem vai publicar, só com o código.
// Banco, uploads, backups, .env e chaves NÃO entram (a lista abaixo é do que entra).
import { cpSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

process.chdir(path.join(import.meta.dirname, '..'));
const INCLUDE = ['src', 'scripts', 'tests', 'migrations', 'public', 'package.json', 'package-lock.json', 'next.config.mjs', 'tsconfig.json',
  'Dockerfile', 'docker-compose.yml', 'Caddyfile', '.dockerignore', '.env.example', '.gitignore', '.gitattributes',
  'AGENTS.md', 'README.md', 'DECISOES.md', 'CHECKLIST-PUBLICACAO.md', 'DEPLOY-PABLO.md'];
const stage = 'entrega/pacote', out = 'entrega/molinaris-barber.tar.gz';
rmSync(stage, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
const demo = path.join('public', 'img', 'demo');
for (const item of INCLUDE) cpSync(item, path.join(stage, item), { recursive: true, filter: (src) => path.normalize(src) !== demo });
const r = spawnSync('tar', ['-czf', out, '-C', stage, '.'], { stdio: 'inherit' });
rmSync(stage, { recursive: true, force: true });
if (r.status !== 0) { console.error('Falha ao compactar (é preciso o comando tar).'); process.exit(1); }
console.log(`Pacote criado: ${path.resolve(out)} (${(statSync(out).size / 1048576).toFixed(1)} MB)`);
