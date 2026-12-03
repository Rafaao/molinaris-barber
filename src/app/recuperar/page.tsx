import Link from 'next/link';
import { doReset, requestResetEmail } from '@/app/actions/auth';
import { Form, Submit } from '@/components/client';
import { Logo } from '@/components/ui';
import { waLink } from '@/lib/format';
import { mailReady } from '@/lib/services/mail';
import { getSetting } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export default function Recuperar() {
  const shop = getSetting('shop');
  return (
    <main className="auth">
      <div className="card">
        <Logo name={shop.name} src={shop.logo} crown />
        <h1>Recuperar senha</h1>
        <p className="muted"><b>Cliente:</b> peça um código à barbearia; ele chega no seu WhatsApp. <b>Equipe:</b> peça o código ao administrador{mailReady() ? ' ou receba por e-mail' : ''}.</p>
        {shop.phone && <a className="btn green" href={waLink(shop.phone, 'Olá! Esqueci minha senha do site. Podem me enviar um código?')} target="_blank" rel="noreferrer">Pedir código pelo WhatsApp</a>}
        {mailReady() && (
          <Form action={requestResetEmail}>
            <label className="f">Equipe: receber o código por e-mail<input type="email" name="email" required /></label>
            <Submit className="btn wide">Enviar código por e-mail</Submit>
          </Form>
        )}
        <Form action={doReset} reset>
          <label className="f">E-mail (equipe) ou WhatsApp (cliente)<input name="login" required autoComplete="username" /></label>
          <label className="f">Código recebido<input name="code" required autoComplete="one-time-code" /></label>
          <label className="f">Nova senha (8+ caracteres, letras e números)<input type="password" name="password" required autoComplete="new-password" /></label>
          <label className="f">Confirme a nova senha<input type="password" name="confirm" required autoComplete="new-password" /></label>
          <Submit className="btn gold wide">Redefinir senha</Submit>
        </Form>
        <Link className="link" href="/entrar">← Voltar para entrar</Link>
      </div>
    </main>
  );
}
