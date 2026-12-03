import { saveUser } from '@/app/actions/admin';
import { ActiveCheck, Form, Submit } from '@/components/client';
import { all } from '@/lib/db';
import { ROLES } from '@/lib/format';

export function UserForm({ u }: { u?: any }) {
  const barbers = all('SELECT id, name FROM barbers ORDER BY name');
  return (
    <Form action={saveUser} className="stack">
      <input type="hidden" name="id" value={u?.id ?? ''} />
      <div className="form-grid">
        <label className="f">Nome<input name="name" defaultValue={u?.name} required /></label>
        <label className="f">E-mail de acesso<input type="email" name="login" defaultValue={u?.login} required /></label>
        <label className="f">Perfil<select name="role" defaultValue={u?.role ?? 'reception'}>{['admin', 'manager', 'barber', 'reception'].map((r) => <option key={r} value={r}>{ROLES[r]}</option>)}</select></label>
        <label className="f">Profissional vinculado<select name="barber_id" defaultValue={u?.barber_id ?? ''}><option value="">Nenhum</option>{barbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
        <label className="f full">{u ? 'Nova senha (deixe vazio para manter)' : 'Senha inicial (8+, letras e números)'}<input type="password" name="password" autoComplete="new-password" required={!u} /></label>
        <label className="f full">Foto<input type="file" name="photo" accept="image/png,image/jpeg,image/webp" /></label>
        {u?.photo && <label className="c full"><input type="checkbox" name="removeImage" />Remover a foto atual</label>}
        {u && <ActiveCheck className="full" defaultChecked={!!u.active} confirm="Desativar este usuário? As sessões abertas serão encerradas.">Usuário ativo</ActiveCheck>}
      </div>
      <Submit>Salvar usuário</Submit>
    </Form>
  );
}
