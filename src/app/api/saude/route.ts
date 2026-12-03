import { one } from '@/lib/db';

export const dynamic = 'force-dynamic';
/** Usado pelo Docker para saber se o app e o banco estão respondendo. Não expõe dados. */
export function GET() {
  one('SELECT 1');
  return new Response('ok');
}
