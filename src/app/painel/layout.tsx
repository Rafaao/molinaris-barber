import { Sidebar, type NavItem } from '@/components/painel/sidebar';
import { Logo } from '@/components/ui';
import { can, staff } from '@/lib/auth';
import type { Permission } from '@/lib/security';
import { getSetting } from '@/lib/settings';

const NAV: [string, string, string, Permission[]][] = [
  ['/painel', 'Início', 'home', ['dashboard.view', 'agenda.own']],
  ['/painel/agenda', 'Agenda', 'agenda', ['agenda.view', 'agenda.own']],
  ['/painel/clientes', 'Clientes', 'clients', ['clients.view']],
  ['/painel/atendimentos', 'Atendimentos', 'attend', ['attendance.manage', 'attendance.own']],
  ['/painel/servicos', 'Serviços', 'services', ['services.manage']],
  ['/painel/produtos', 'Produtos', 'products', ['products.manage']],
  ['/painel/financeiro', 'Financeiro', 'finance', ['finance.view']],
  ['/painel/recuperacao', 'Recuperação', 'recovery', ['recovery.view']],
  ['/painel/aniversariantes', 'Aniversários', 'birthday', ['recovery.view']],
  ['/painel/club', "Molinari's Club", 'club', ['club.manage', 'club.redeem']],
  ['/painel/marketing', 'Marketing', 'marketing', ['marketing.manage']],
  ['/painel/whatsapp', 'WhatsApp', 'whatsapp', ['messages.manage']],
  ['/painel/relatorios', 'Relatórios', 'reports', ['reports.view']],
  ['/painel/rankings', 'Rankings', 'rankings', ['reports.view']],
  ['/painel/configuracoes', 'Configurações', 'settings', ['settings.manage', 'backup.manage']],
];

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const u = await staff();
  const items: NavItem[] = NAV.filter(([, , , p]) => can(u, ...p)).map(([href, label, icon]) => ({ href, label, icon }));
  const shop = getSetting('shop');
  return <Sidebar items={items} logo={<Logo name={shop.name} src={shop.logo} crown />}>{children}</Sidebar>;
}
