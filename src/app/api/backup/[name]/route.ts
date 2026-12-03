import { readFile } from 'node:fs/promises';
import { currentUser, logAccess } from '@/lib/auth';
import { backupPath } from '@/lib/services/backup';

export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const u = await currentUser();
  if (!u?.perms.has('backup.manage')) return new Response('Acesso negado', { status: 403 });
  const { name } = await params;
  const file = backupPath(name);
  if (!file) return new Response('Não encontrado', { status: 404 });
  try {
    const b = await readFile(file);
    await logAccess('backup_baixado', u.id, u.login);
    return new Response(new Uint8Array(b), { headers: { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="${name}"` } });
  } catch {
    return new Response('Não encontrado', { status: 404 });
  }
}
