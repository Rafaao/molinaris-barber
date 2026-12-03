import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { dataDir } from '@/lib/db';

const TYPES: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };

export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const m = /^[\w-]+\.(png|jpg|webp)$/.exec(name);
  if (!m) return new Response('Não encontrado', { status: 404 });
  try {
    const b = await readFile(path.join(dataDir(), 'uploads', name));
    return new Response(new Uint8Array(b), { headers: { 'Content-Type': TYPES[m[1]], 'Cache-Control': 'public, max-age=31536000, immutable' } });
  } catch {
    return new Response('Não encontrado', { status: 404 });
  }
}
