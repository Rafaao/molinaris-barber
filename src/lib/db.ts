import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

type G = typeof globalThis & { __rafaoDb?: DatabaseSync };

export function dataDir(): string {
  const dir = path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.DATA_DIR || 'data');
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function db(): DatabaseSync {
  const g = globalThis as G;
  if (g.__rafaoDb) return g.__rafaoDb;
  const d = new DatabaseSync(path.join(dataDir(), 'rafao.db'));
  d.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  migrate(d);
  g.__rafaoDb = d;
  return d;
}

export function closeDb() {
  const g = globalThis as G;
  g.__rafaoDb?.close();
  g.__rafaoDb = undefined;
}

function migrate(d: DatabaseSync) {
  d.exec('CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, at TEXT NOT NULL)');
  const dir = path.join(/*turbopackIgnore: true*/ process.cwd(), 'migrations');
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    d.exec('BEGIN IMMEDIATE');
    try {
      if (!d.prepare('SELECT 1 FROM _migrations WHERE name = ?').get(file)) {
        d.exec(readFileSync(path.join(dir, file), 'utf8'));
        d.prepare('INSERT INTO _migrations (name, at) VALUES (?, ?)').run(file, new Date().toISOString());
      }
      d.exec('COMMIT');
    } catch (e) {
      d.exec('ROLLBACK');
      throw e;
    }
  }
}

type P = (string | number | null)[];
export function all<T = any>(sql: string, ...p: P): T[] {
  return db().prepare(sql).all(...p).map((r) => ({ ...r })) as T[];
}
export function one<T = any>(sql: string, ...p: P): T | undefined {
  const r = db().prepare(sql).get(...p);
  return r ? ({ ...r } as T) : undefined;
}
export function run(sql: string, ...p: P) {
  const r = db().prepare(sql).run(...p);
  return { id: Number(r.lastInsertRowid), changes: Number(r.changes) };
}

/** Transação com trava de escrita imediata: duas confirmações simultâneas são serializadas. */
export function tx<T>(fn: () => T): T {
  const d = db();
  if (d.isTransaction) return fn();
  d.exec('BEGIN IMMEDIATE');
  try {
    const out = fn();
    d.exec('COMMIT');
    return out;
  } catch (e) {
    d.exec('ROLLBACK');
    throw e;
  }
}

/** Erro com mensagem que pode ser mostrada ao usuário. */
export class UserError extends Error {}
