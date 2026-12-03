import { CalendarPlus } from '@/components/icons';
import { ApptForm } from '@/components/painel/appt-form';
import { Top } from '@/components/painel/top';
import { Empty } from '@/components/ui';
import { can, staff } from '@/lib/auth';
import { all } from '@/lib/db';
import { isDate, today } from '@/lib/format';
import { activeBarbers, activeServices } from '@/lib/services/booking';
import { OWN_CLIENTS } from '@/lib/services/clients';

export default async function Novo({ searchParams }: { searchParams: Promise<{ d?: string; h?: string; b?: string; c?: string }> }) {
  const u = await staff('agenda.manage', 'agenda.own');
  const q = await searchParams;
  const barbers = activeBarbers().filter((b) => can(u, 'agenda.manage') || b.id === u.barber_id);
  const services = activeServices();
  // barbeiro sem acesso à base de clientes só enxerga quem já passou pela própria agenda
  const clients = can(u, 'clients.view') || can(u, 'agenda.manage') ? all('SELECT id, name, phone FROM clients WHERE active = 1 ORDER BY name')
    : all(`SELECT id, name, phone FROM clients c WHERE active = 1 ${OWN_CLIENTS} ORDER BY name`, u.barber_id ?? 0, u.barber_id ?? 0);
  return (
    <main className="main">
      <Top icon={<CalendarPlus />} title="Novo agendamento" sub="A disponibilidade é conferida ao salvar." />
      <div className="card" style={{ maxWidth: 820 }}>
        {barbers.length && services.length ? (
          <ApptForm clients={clients as any} barbers={barbers} services={services} canNew={can(u, 'clients.manage')}
            init={{ client_id: Number(q.c) || 0, barber_id: Number(q.b) || barbers[0].id, date: isDate(q.d) ? q.d : today(), time: /^\d\d:\d\d$/.test(q.h || '') ? q.h! : '', status: 'agendado', notes: '', s: [] }} />
        ) : <Empty>Cadastre ao menos um profissional ativo (Configurações) e um serviço ativo.</Empty>}
      </div>
    </main>
  );
}
