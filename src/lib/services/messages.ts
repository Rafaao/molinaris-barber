import { all, one, run } from '../db.ts';
import { dayMonth, firstName, hhmm, stamp, WEEKDAYS, weekday } from '../format.ts';
import { getSetting } from '../settings.ts';

export const KINDS: Record<string, string> = { confirmacao: 'Confirmação', lembrete: 'Lembrete', recuperacao: 'Recuperação', aniversario: 'Aniversário', pos: 'Pós-atendimento', livre: 'Modelo livre' };
export const VARIABLES = ['{nome}', '{servico}', '{data}', '{horario}', '{profissional}', '{beneficio}', '{barbearia}'];

export type Template = { id: number; kind: string; name: string; body: string; active: number };
export const templates = () => all<Template>('SELECT * FROM message_templates ORDER BY id');
export const templateFor = (kind: string) => one<Template>('SELECT * FROM message_templates WHERE kind = ? AND active = 1 ORDER BY id LIMIT 1', kind)?.body ?? '';

export function benefitText() {
  const b = getSetting('birthday');
  const parts = [b.discount && b.discountText, b.gift && b.giftText, b.service && b.serviceText].filter(Boolean);
  if (b.custom && b.customText) return b.customText;
  return parts.length ? `Como presente, preparamos para você: ${parts.join(', ')}.` : '';
}

export function render(body: string, v: { name?: string; service?: string; date?: string; time?: number; barber?: string }) {
  const map: Record<string, string> = {
    '{nome}': v.name ? firstName(v.name) : 'tudo bem',
    '{servico}': v.service || 'seu atendimento',
    '{data}': v.date ? `${WEEKDAYS[weekday(v.date)].toLowerCase()}, ${dayMonth(v.date)}` : '',
    '{horario}': v.time != null ? hhmm(v.time) : '',
    '{profissional}': v.barber || '',
    '{beneficio}': benefitText(),
    '{barbearia}': getSetting('shop').name,
  };
  return body.replace(/\{[a-z]+\}/g, (m) => map[m] ?? m).replace(/\n{3,}/g, '\n\n').trim();
}

export function logContact(clientId: number, kind: string, body: string, userId: number | null) {
  run('INSERT INTO contacts (client_id, kind, body, user_id, created_at) VALUES (?,?,?,?,?)', clientId, kind, body.slice(0, 2000), userId, stamp());
}
export function recentContacts(limit = 8) {
  return all<{ id: number; client_id: number; name: string; photo: string; kind: string; body: string; created_at: string; replied: number }>(
    'SELECT k.*, c.name, c.photo FROM contacts k JOIN clients c ON c.id = k.client_id ORDER BY k.created_at DESC LIMIT ?', limit);
}
