import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { closeDb, dataDir, db, UserError } from '../db.ts';
import { nowLocal, stamp } from '../format.ts';
import { getSetting, setSetting } from '../settings.ts';

const dir = () => { const d = path.join(dataDir(), 'backups'); mkdirSync(d, { recursive: true }); return d; };
const uploads = () => path.join(dataDir(), 'uploads');
/** Acrescenta imagens que faltam no destino. Os nomes são aleatórios e nunca mudam de conteúdo. */
const addImages = (from: string, to: string) => { if (existsSync(from)) cpSync(from, to, { recursive: true, force: false }); };

function newCopy() {
  const file = path.join(dir(), `rafao-${nowLocal().date}-${String(Date.now()).slice(-6)}.db`);
  db().prepare('VACUUM INTO ?').run(file);
  addImages(uploads(), path.join(dir(), 'uploads'));
  return file;
}
/** Cópia consistente do banco em data/backups, com as imagens enviadas em data/backups/uploads. */
export function makeBackup() {
  const file = newCopy();
  setSetting('meta', { lastBackup: stamp() });
  return file;
}

/**
 * Troca o banco atual pela cópia escolhida. O sistema precisa estar PARADO.
 * Antes de trocar, guarda o banco atual como mais uma cópia (devolvida em `safety`).
 */
export function restoreBackup(source: string) {
  const file = path.resolve(source);
  if (!existsSync(file)) throw new UserError(`Arquivo não encontrado: ${file}`);
  const target = path.join(dataDir(), 'rafao.db');
  if (file === path.resolve(target)) throw new UserError('Escolha um arquivo de cópia, não o banco em uso.');
  try {
    const copy = new DatabaseSync(file, { readOnly: true });
    try {
      if ((copy.prepare('PRAGMA integrity_check').get() as { integrity_check: string }).integrity_check !== 'ok') throw new Error('corrompido');
      copy.prepare('SELECT 1 FROM users LIMIT 1').get();
    } finally { copy.close(); }
  } catch {
    throw new UserError('O arquivo escolhido não é uma cópia íntegra deste sistema. Nada foi alterado.');
  }
  const safety = newCopy();
  closeDb();
  // com o sistema aberto em outro processo, a trava exclusiva falha
  const probe = new DatabaseSync(target);
  try {
    probe.exec('PRAGMA busy_timeout = 1500; PRAGMA locking_mode = EXCLUSIVE; BEGIN EXCLUSIVE; COMMIT');
  } catch {
    throw new UserError('O banco está em uso. Pare o sistema e tente de novo. Nada foi alterado.');
  } finally { probe.close(); }
  for (const extra of ['-wal', '-shm']) rmSync(target + extra, { force: true });
  copyFileSync(file, target);
  addImages(path.join(path.dirname(file), 'uploads'), uploads());
  db(); // aplica migrações que a cópia ainda não tenha
  closeDb();
  return { target, safety };
}

export const listBackups = () => readdirSync(dir()).filter((f) => f.endsWith('.db'))
  .map((f) => { const s = statSync(path.join(dir(), f)); return { name: f, size: s.size, at: s.mtime.toISOString() }; })
  .sort((a, b) => b.at.localeCompare(a.at));
export const backupPath = (name: string) => (/^rafao-[\d-]+\.db$/.test(name) ? path.join(dir(), name) : null);

/** Faz uma cópia se a última tiver mais de `hours` horas e apaga as mais antigas que passarem de `keep`. */
export function autoBackup(hours: number, keep: number, now = Date.now()) {
  const last = getSetting('meta').lastBackup;
  if (last && now - Date.parse(last) < hours * 3600e3) return null;
  const file = makeBackup();
  for (const old of listBackups().filter((b) => b.name !== path.basename(file)).slice(Math.max(1, keep) - 1)) rmSync(path.join(dir(), old.name), { force: true });
  return file;
}

type G = typeof globalThis & { __backupTimer?: NodeJS.Timeout };
/** Ligado quando BACKUP_HORAS é definido (no Docker, 24). Confere ao iniciar e a cada 15 minutos. */
export function startAutoBackup() {
  const g = globalThis as G, hours = Number(process.env.BACKUP_HORAS);
  if (g.__backupTimer || !(hours > 0)) return;
  const check = () => {
    try { const f = autoBackup(hours, Number(process.env.BACKUP_MANTER) || 30); if (f) console.log('Backup automático:', f); }
    catch (e) { console.error('FALHA no backup automático:', (e as Error).message); }
  };
  check();
  g.__backupTimer = setInterval(check, 15 * 60e3);
  g.__backupTimer.unref();
}
