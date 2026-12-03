import { redirect } from 'next/navigation';
import { doSetup } from '@/app/actions/auth';
import { Form, Submit } from '@/components/client';
import { Logo } from '@/components/ui';
import { one } from '@/lib/db';
import { getSetting } from '@/lib/settings';
import { ensureSetupCode } from '@/lib/setup';

export default function Configurar() {
  if (one("SELECT 1 FROM users WHERE role = 'admin'")) redirect('/entrar');
  ensureSetupCode();
  return (
    <main className="auth">
      <div className="card">
        <Logo name={getSetting('shop').name} src={getSetting('shop').logo} crown />
        <h1>Primeiro acesso</h1>
        <p className="muted">Crie o administrador. O código de instalação está no arquivo <b>codigo-instalacao.txt</b>, na pasta de dados do servidor.</p>
        <Form action={doSetup}>
          <label className="f">Código de instalação<input name="code" required autoComplete="off" /></label>
          <label className="f">Seu nome<input name="name" required /></label>
          <label className="f">E-mail de acesso<input type="email" name="login" required autoComplete="username" /></label>
          <label className="f">Senha (8+ caracteres, letras e números)<input type="password" name="password" required autoComplete="new-password" /></label>
          <Submit className="btn gold wide">Criar administrador</Submit>
        </Form>
      </div>
    </main>
  );
}
