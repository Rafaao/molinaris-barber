import 'server-only';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { dataDir, UserError } from './db.ts';
import { newToken } from './security.ts';

/** Salva imagem enviada (PNG, JPG ou WEBP, até 2 MB), conferindo o conteúdo do arquivo. */
export async function saveImage(file: unknown): Promise<string | null> {
  if (!(file instanceof File) || !file.size) return null;
  if (file.size > 2 * 1024 * 1024) throw new UserError('A imagem deve ter no máximo 2 MB.');
  const b = Buffer.from(await file.arrayBuffer());
  const ext = b.subarray(0, 4).toString('hex') === '89504e47' ? 'png'
    : b.subarray(0, 3).toString('hex') === 'ffd8ff' ? 'jpg'
    : b.subarray(8, 12).toString() === 'WEBP' ? 'webp' : null;
  if (!ext) throw new UserError('Envie uma imagem PNG, JPG ou WEBP.');
  const dir = path.join(dataDir(), 'uploads');
  mkdirSync(dir, { recursive: true });
  const name = `${newToken(12)}.${ext}`;
  writeFileSync(path.join(dir, name), b);
  return `/api/imagem/${name}`;
}
