import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { one } from '@/lib/db';
import { today, waLink } from '@/lib/format';
import { appointments } from '@/lib/services/booking';
import { logContact, render, templateFor } from '@/lib/services/messages';

/** Abre o WhatsApp com o texto preenchido e registra o contato. Nada é enviado automaticamente. */
export async function GET(req: Request) {
  const u = await currentUser();
  if (!u || !(['messages.manage', 'recovery.view', 'clients.view'] as const).some((p) => u.perms.has(p))) return new Response('Acesso negado', { status: 403 });
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin' && site !== 'none') return new Response('Origem não permitida', { status: 403 });
  const q = new URL(req.url).searchParams;
  const c = one('SELECT * FROM clients WHERE id = ?', Number(q.get('c')) || 0);
  if (!c) return new Response('Cliente não encontrado', { status: 404 });
  const kind = q.get('k') || 'livre';
  const next = appointments("a.client_id = ? AND a.date >= ? AND a.status IN ('agendado','confirmado')", c.id, today())[0];
  const last = one("SELECT group_concat(i.name,' + ') s FROM attendance_items i WHERE i.kind='service' AND i.attendance_id = (SELECT id FROM attendances WHERE client_id=? AND status='concluido' ORDER BY date DESC LIMIT 1)", c.id);
  const custom = q.get('texto')?.slice(0, 1500);
  const text = render(custom || templateFor(kind), { name: c.name, service: (kind === 'pos' ? last?.s : next?.services) || last?.s, date: next?.date, time: next?.start_min, barber: next?.barber_name });
  if (text) logContact(c.id, kind, text, u.id);
  redirect(waLink(c.phone, text));
}
