'use server';
import { staff } from '@/lib/auth';
import { UserError } from '@/lib/db';
import { guard, int, str, type State } from '@/lib/form';
import { brl, firstName, monthStart, today } from '@/lib/format';
import { suggest } from '@/lib/services/ai';
import { clientById, clientStats } from '@/lib/services/clients';
import { benefitText } from '@/lib/services/messages';
import { bySource, previous, summary, topItems } from '@/lib/services/stats';
import { all } from '@/lib/db';
import { getSetting } from '@/lib/settings';

function indicators() {
  const from = monthStart(today()), to = today();
  const money = (s: ReturnType<typeof summary>) => ({ faturamento: brl(s.revenue), atendimentos: s.count, ticketMedio: brl(s.ticket), clientesAtendidos: s.clients, novos: s.newClients, recorrentes: s.returning });
  const st = clientStats();
  return {
    periodo: `${from} a ${to}`, atual: money(summary(from, to)), anterior: money(summary(...previous(from, to))),
    servicosMaisVendidos: topItems('service', from, to).slice(0, 5).map((r) => ({ nome: r.name, qtd: r.qty, valor: brl(r.value) })),
    produtosMaisVendidos: topItems('product', from, to).slice(0, 5).map((r) => ({ nome: r.name, qtd: r.qty })),
    origens: bySource(from, to).map((s) => ({ origem: s.name, novos: s.newClients, faturamento: brl(s.revenue) })),
    clientes: { total: st.length, proximosDoRetorno: st.filter((c) => c.status === 'proximo').length, atrasados: st.filter((c) => c.status === 'em_risco').length, inativos: st.filter((c) => c.status === 'inativo').length },
  };
}

export async function aiAction(_: State, f: FormData): Promise<State> {
  const u = await staff('reports.view', 'messages.manage');
  return guard(async () => {
    const mode = str(f, 'mode');
    if (mode === 'message') {
      if (!u.perms.has('messages.manage')) throw new UserError('Sem permissão para mensagens.');
      const c = clientById(int(f, 'client_id'));
      if (!c) throw new UserError('Selecione o cliente.');
      const kind = ['recuperacao', 'aniversario', 'pos'].includes(str(f, 'kind')) ? str(f, 'kind') : 'recuperacao';
      const last = all("SELECT name FROM attendance_items WHERE kind='service' AND attendance_id=(SELECT id FROM attendances WHERE client_id=? AND status='concluido' ORDER BY date DESC LIMIT 1)", c.id).map((r) => r.name);
      const label = { recuperacao: 'chamar o cliente de volta', aniversario: 'parabenizar pelo aniversário', pos: 'agradecer depois do atendimento' }[kind];
      // somente o primeiro nome e o histórico mínimo são enviados ao serviço de IA
      const text = await suggest(`Escreva UMA mensagem de WhatsApp para ${label}. Responda só com a mensagem.`, {
        barbearia: getSetting('shop').name, primeiroNome: firstName(c.name), ultimoServico: last.join(' + ') || null, diasDesdeUltimaVisita: c.daysSince,
        beneficioDeAniversario: kind === 'aniversario' ? benefitText() || null : undefined,
      });
      return { ok: 'Sugestão gerada. Revise antes de usar.', data: { text, clientId: c.id, kind } };
    }
    if (!u.perms.has('reports.view')) throw new UserError('Sem permissão para indicadores.');
    const task = mode === 'marketing' ? 'Sugira até 4 ações de marketing práticas, cada uma ligada a um número presente nos dados.' : 'Resuma os indicadores do período em tópicos curtos, comparando com o anterior quando houver base.';
    return { ok: 'Sugestão gerada. Confira os números nos relatórios.', data: { text: await suggest(task, indicators()) } };
  });
}
