// Senhas, sessões e permissões (sem dependência do Next, para poder testar).
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { all, run, tx, UserError } from './db.ts';

export function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${scryptSync(pw, salt, 32).toString('hex')}`;
}
export function verifyPassword(pw: string, stored: string) {
  const [s, h] = stored.split(':');
  if (!s || !h) return false;
  return timingSafeEqual(scryptSync(pw, Buffer.from(s, 'hex'), 32), Buffer.from(h, 'hex'));
}
export function checkNewPassword(pw: string) {
  if (pw.length < 8) throw new UserError('A senha precisa ter pelo menos 8 caracteres.');
  if (!/[a-zA-Z]/.test(pw) || !/\d/.test(pw)) throw new UserError('A senha precisa ter letras e números.');
}
export const newToken = (n = 24) => randomBytes(n).toString('base64url');
export const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export const PERMISSIONS = {
  'dashboard.view': 'Início e indicadores',
  'agenda.view': 'Ver a agenda de todos',
  'agenda.manage': 'Criar e editar agendamentos de todos',
  'agenda.own': 'Ver e atualizar a própria agenda',
  'clients.view': 'Ver clientes',
  'clients.manage': 'Cadastrar e editar clientes',
  'attendance.manage': 'Registrar atendimentos de todos',
  'attendance.own': 'Registrar os próprios atendimentos',
  'attendance.void': 'Estornar atendimentos',
  'services.manage': 'Gerenciar serviços',
  'products.manage': 'Gerenciar produtos e estoque',
  'stock.override': 'Permitir estoque negativo',
  'finance.view': 'Ver financeiro',
  'finance.manage': 'Lançar no caixa e definir metas',
  'reports.view': 'Relatórios e rankings',
  'recovery.view': 'Recuperação e aniversariantes',
  'messages.manage': 'WhatsApp e modelos de mensagem',
  'club.manage': "Configurar o Molinari's Club",
  'club.redeem': 'Resgatar recompensas',
  'marketing.manage': 'Marketing e campanhas',
  'settings.manage': 'Configurações da barbearia',
  'backup.manage': 'Backup',
} as const;
export type Permission = keyof typeof PERMISSIONS | 'users.manage';
export type Role = 'admin' | 'manager' | 'barber' | 'reception' | 'client';

export const DEFAULT_ROLE_PERMS: Record<'manager' | 'barber' | 'reception', Permission[]> = {
  manager: ['dashboard.view', 'agenda.view', 'agenda.manage', 'clients.view', 'clients.manage', 'attendance.manage', 'attendance.void',
    'services.manage', 'products.manage', 'finance.view', 'finance.manage', 'reports.view', 'recovery.view', 'messages.manage',
    'club.manage', 'club.redeem', 'marketing.manage'],
  barber: ['agenda.own', 'attendance.own'],
  reception: ['dashboard.view', 'agenda.view', 'agenda.manage', 'clients.view', 'clients.manage', 'attendance.manage', 'recovery.view', 'messages.manage', 'club.redeem'],
};

export function ensureRolePerms() {
  if (all('SELECT 1 FROM role_permissions LIMIT 1').length) return;
  tx(() => {
    for (const [role, perms] of Object.entries(DEFAULT_ROLE_PERMS))
      for (const p of perms) run('INSERT OR IGNORE INTO role_permissions (role, permission) VALUES (?, ?)', role, p);
    run("INSERT OR IGNORE INTO role_permissions (role, permission) VALUES ('_', 'init')");
  });
}
export function permsFor(role: Role): Set<Permission> {
  if (role === 'admin') return new Set([...Object.keys(PERMISSIONS), 'users.manage'] as Permission[]);
  if (role === 'client') return new Set();
  ensureRolePerms();
  return new Set(all<{ permission: Permission }>('SELECT permission FROM role_permissions WHERE role = ?', role).map((r) => r.permission));
}
