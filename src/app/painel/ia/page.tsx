import { Lightbulb, MessageSquare, Sparkles, BarChart3 } from '@/components/icons';
import { AiPanel } from '@/components/painel/ai-panel';
import { Top } from '@/components/painel/top';
import { Card } from '@/components/ui';
import { can, staff } from '@/lib/auth';
import { all } from '@/lib/db';
import { aiReady } from '@/lib/services/ai';

export default async function IA({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const u = await staff('reports.view', 'messages.manage');
  const ready = aiReady();
  const clients = all('SELECT id, name FROM clients WHERE active=1 ORDER BY name') as { id: number; name: string }[];
  return (
    <main className="main">
      <Top icon={<Sparkles />} title="Assistente IA" sub="Sugestões baseadas nos registros do sistema. Nada é enviado ou alterado sozinho." />
      {!ready && <div className="note" style={{ marginBottom: 14 }}><Sparkles /><span><b>A integração de IA não está configurada.</b><br />Quem cuida do servidor precisa definir <b>ANTHROPIC_API_KEY</b> no arquivo de ambiente e reiniciar. Todo o restante do sistema funciona normalmente sem ela.</span></div>}
      <p className="muted" style={{ fontSize: 12, marginBottom: 12 }}>Ao gerar uma sugestão, dados são enviados à API da Anthropic: nas mensagens, apenas o primeiro nome e o resumo da última visita; nos resumos, apenas totais.</p>
      <div className="grid g3" style={{ alignItems: 'start' }}>
        {can(u, 'messages.manage') && <Card icon={<MessageSquare />} title="Mensagem personalizada"><AiPanel mode="message" clients={clients} initialClient={Number((await searchParams).cliente) || undefined} disabled={!ready} /></Card>}
        {can(u, 'reports.view') && <Card icon={<BarChart3 />} title="Resumo dos indicadores"><AiPanel mode="summary" disabled={!ready} /></Card>}
        {can(u, 'reports.view') && <Card icon={<Lightbulb />} title="Ações de marketing"><AiPanel mode="marketing" disabled={!ready} /></Card>}
      </div>
    </main>
  );
}
