import Link from 'next/link';
import { doActivate } from '@/app/actions/auth';
import { Form, Submit } from '@/components/client';
import { Logo } from '@/components/ui';
import { waLink } from '@/lib/format';
import { getSetting } from '@/lib/settings';

export default async function Ativar({ searchParams }: { searchParams: Promise<{ tel?: string }> }) {
  const { tel = '' } = await searchParams;
  const shop = getSetting('shop');
  return (
    <main className="auth">
      <div className="card">
        <Logo name={getSetting('shop').name} src={getSetting('shop').logo} crown />
        <h1>Criar acesso de cliente</h1>
        <p className="muted">Para proteger seu histórico, a barbearia envia um código para o seu WhatsApp. Ele vale por 48 horas.</p>
        <Form action={doActivate}>
          <label className="f">WhatsApp (com DDD)<input name="phone" inputMode="tel" defaultValue={tel} required /></label>
          <label className="f">Código de acesso<input name="code" required autoComplete="one-time-code" /></label>
          <label className="f">Crie uma senha (8+ caracteres, letras e números)<input type="password" name="password" required autoComplete="new-password" /></label>
          <label className="f">Confirme a senha<input type="password" name="confirm" required autoComplete="new-password" /></label>
          <Submit className="btn gold wide">Ativar acesso</Submit>
        </Form>
        <a className="btn green" href={waLink(shop.phone, 'Olá! Quero um código para acessar minha conta no site.')} target="_blank" rel="noreferrer">Pedir código pelo WhatsApp</a>
        <Link className="muted" href="/entrar">← Voltar</Link>
      </div>
    </main>
  );
}
