import Link from 'next/link';
import { redirect } from 'next/navigation';
import { doLogin } from '@/app/actions/auth';
import { Form, Submit } from '@/components/client';
import { Logo } from '@/components/ui';
import { currentUser } from '@/lib/auth';
import { one } from '@/lib/db';
import { getSetting } from '@/lib/settings';

export default async function Entrar({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (!one("SELECT 1 FROM users WHERE role = 'admin'")) redirect('/configurar');
  const u = await currentUser();
  if (u) redirect(u.role === 'client' ? '/minha-conta' : '/painel');
  const { next = '' } = await searchParams;
  return (
    <main className="auth">
      <div className="card">
        <Logo name={getSetting('shop').name} src={getSetting('shop').logo} crown />
        <h1>Entrar</h1>
        <Form action={doLogin}>
          <input type="hidden" name="next" value={next} />
          <label className="f">E-mail (equipe) ou WhatsApp (cliente)<input name="login" required autoComplete="username" /></label>
          <label className="f">Senha<input type="password" name="password" required autoComplete="current-password" /></label>
          <label className="f">Código de 6 dígitos (só se você ativou a verificação em duas etapas)<input name="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={12} /></label>
          <Submit className="btn gold wide">Entrar</Submit>
        </Form>
        <Link className="link" href="/recuperar">Esqueci minha senha</Link>
        <Link className="link" href="/ativar">Sou cliente e tenho um código de acesso</Link>
        <Link className="muted" href="/">← Voltar ao site</Link>
      </div>
    </main>
  );
}
