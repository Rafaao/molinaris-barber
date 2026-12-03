import Link from 'next/link';
import { changePassword, doLogout } from '@/app/actions/auth';
import { saveProfile } from '@/app/actions/public';
import { Form, Submit } from '@/components/client';
import { BottomNav, Phone } from '@/components/mobile';
import { clientUser } from '@/lib/auth';
import { one } from '@/lib/db';
import { fmtPhone } from '@/lib/format';

export default async function Perfil() {
  const u = await clientUser('/minha-conta/perfil');
  const c = one('SELECT * FROM clients WHERE id = ?', u.client_id)!;
  return (
    <Phone back="/minha-conta" nav={<BottomNav />} bg="/img/telas/inicio.jpg" dim>
      <div className="dash-top" />
      <h1 className="mt">Meu <em>perfil</em></h1>
      <section className="panel card-m">
        <Form action={saveProfile}>
          <label className="f">Nome<input name="name" defaultValue={c.name} required /></label>
          <label className="f">WhatsApp (é o seu login)<input name="phone" defaultValue={fmtPhone(c.phone)} required /></label>
          <label className="f">Data de nascimento<input type="date" name="birthday" defaultValue={c.birthday || ''} /></label>
          <label className="f">Instagram<input name="instagram" defaultValue={c.instagram} /></label>
          <label className="f">Cidade<input name="city" defaultValue={c.city} /></label>
          <Submit className="cta">Salvar dados</Submit>
        </Form>
      </section>
      <section className="panel card-m">
        <h2 style={{ marginBottom: 10 }}>Alterar senha</h2>
        <Form action={changePassword} reset>
          <label className="f">Senha atual<input type="password" name="current" required autoComplete="current-password" /></label>
          <label className="f">Nova senha<input type="password" name="password" required autoComplete="new-password" /></label>
          <label className="f">Confirme a nova senha<input type="password" name="confirm" required autoComplete="new-password" /></label>
          <Submit className="cta ghost">Alterar senha</Submit>
        </Form>
      </section>
      <div className="row" style={{ marginTop: 20 }}><Link className="btn" href="/minha-conta/club">Molinari's Club</Link><form action={doLogout}><button className="btn red">Sair</button></form></div>
    </Phone>
  );
}
