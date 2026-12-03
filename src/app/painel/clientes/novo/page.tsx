import { UserPlus } from '@/components/icons';
import { ClientForm } from '@/components/painel/client-form';
import { Top } from '@/components/painel/top';
import { staff } from '@/lib/auth';

export default async function NovoCliente({ searchParams }: { searchParams: Promise<{ volta?: string }> }) {
  await staff('clients.manage');
  const back = (await searchParams).volta === 'atendimento' ? 'atendimento' as const : undefined;
  return <main className="main"><Top icon={<UserPlus />} title="Novo cliente" sub="Cadastro sem duplicar telefone." /><div className="card" style={{ maxWidth: 820 }}><ClientForm back={back} /></div></main>;
}
