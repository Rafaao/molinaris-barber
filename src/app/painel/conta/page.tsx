import { KeyRound } from '@/components/icons';
import { changePassword, totpAction } from '@/app/actions/auth';
import { CopyButton, Form, Submit } from '@/components/client';
import { Top } from '@/components/painel/top';
import { Badge, Card } from '@/components/ui';
import { staff } from '@/lib/auth';
import { one } from '@/lib/db';
import { getSetting } from '@/lib/settings';
import { otpUri } from '@/lib/totp';

export default async function Conta() {
  const u = await staff();
  const t = one('SELECT totp_secret, totp_pending FROM users WHERE id = ?', u.id)!;
  return (
    <main className="main">
      <Top icon={<KeyRound />} title="Minha conta" sub={u.login} />
      <div className="grid g2" style={{ alignItems: 'start' }}>
      <Card title="Alterar senha" className="stack" >
        <Form action={changePassword} reset className="stack">
          <label className="f">Senha atual<input type="password" name="current" required autoComplete="current-password" /></label>
          <label className="f">Nova senha<input type="password" name="password" required autoComplete="new-password" /></label>
          <label className="f">Confirme a nova senha<input type="password" name="confirm" required autoComplete="new-password" /></label>
          <div><Submit>Alterar senha</Submit></div>
        </Form>
      </Card>
      <Card title="Verificação em duas etapas" sub="Opcional: além da senha, um código do aplicativo autenticador.">
        {t.totp_secret ? (
          <Form action={totpAction} className="stack" reset>
            <p><Badge tone="green">Ativada</Badge></p>
            <input type="hidden" name="step" value="disable" />
            <label className="f">Senha atual<input type="password" name="current" required autoComplete="current-password" /></label>
            <div><Submit className="btn red" confirm="Desativar a verificação em duas etapas?">Desativar</Submit></div>
          </Form>
        ) : t.totp_pending ? (
          <div className="stack">
            <p>1. No aplicativo (Google Authenticator, Microsoft Authenticator ou similar), escolha <b>inserir chave de configuração</b>, tipo <b>baseada em tempo</b>.</p>
            <p className="quote-box totp-key" style={{ fontSize: 17, letterSpacing: 1, wordBreak: 'break-all' }}>{(t.totp_pending as string).match(/.{1,4}/g)!.join(' ')}</p>
            <div className="row"><CopyButton text={t.totp_pending} className="btn" /><a className="btn" href={otpUri(t.totp_pending, u.login, getSetting('shop').name)}>Abrir no aplicativo deste aparelho</a></div>
            <Form action={totpAction} className="stack">
              <input type="hidden" name="step" value="confirm" />
              <label className="f">2. Digite o código de 6 dígitos<input name="otp" inputMode="numeric" required maxLength={12} autoComplete="one-time-code" /></label>
              <div><Submit>Confirmar e ativar</Submit></div>
            </Form>
            <Form action={totpAction} quiet><input type="hidden" name="step" value="cancel" /><Submit className="btn sm">Cancelar</Submit></Form>
          </div>
        ) : (
          <Form action={totpAction} className="stack"><p><Badge>Desativada</Badge></p><input type="hidden" name="step" value="start" /><div><Submit>Ativar</Submit></div></Form>
        )}
      </Card>
      </div>
    </main>
  );
}
