import { KeyRound, Pencil, Plus, ShieldCheck, Users } from '@/components/icons';
import { savePermissions, userAccess } from '@/app/actions/admin';
import { CodeBox } from '@/components/painel/code-box';
import { Form, Modal, Submit } from '@/components/client';
import { UserForm } from '@/components/painel/user-form';
import { Top } from '@/components/painel/top';
import { Avatar, Badge, Card, Empty } from '@/components/ui';
import { staff } from '@/lib/auth';
import { all } from '@/lib/db';
import { fmtPhone, fmtStamp, ROLES } from '@/lib/format';
import { ensureRolePerms, PERMISSIONS } from '@/lib/security';

export default async function Usuarios() {
  await staff('users.manage');
  ensureRolePerms();
  const users = all("SELECT u.*, b.name barber FROM users u LEFT JOIN barbers b ON b.id=u.barber_id WHERE role <> 'client' ORDER BY u.id");
  const clients = all("SELECT id, name, login, active FROM users WHERE role='client' ORDER BY name");
  const perms = new Set(all('SELECT role, permission FROM role_permissions').map((r) => `${r.role}:${r.permission}`));
  const log = all('SELECT l.*, u.name FROM access_log l LEFT JOIN users u ON u.id=l.user_id ORDER BY l.id DESC LIMIT 60');
  return (
    <main className="main">
      <Top icon={<Users />} title="Usuários e permissões" sub="Gerencie os acessos ao sistema." action={<Modal title="Novo usuário" className="btn gold" trigger={<><Plus size={16} />Novo usuário</>}><UserForm /></Modal>} />
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="stack">
          <Card icon={<Users />} title="Equipe">
            <ul className="list">{users.map((u) => <li key={u.id}><Avatar src={u.photo} name={u.name} /><span className="grow">{u.name}<small>{u.login}{u.barber && ` • ${u.barber}`}{!u.active && ' • desativado'}</small></span><Badge tone={u.role === 'admin' || u.role === 'barber' ? 'amber' : ''}>{ROLES[u.role]}</Badge><Modal title={`Acesso de ${u.name}`} className="icon-btn boxed" label={`Senha de ${u.name}`} trigger={<KeyRound size={14} />}>
              <div className="stack"><p className="muted">Gere um código para a pessoa trocar a senha em <b>/recuperar</b>.</p>
                {u.active ? <CodeBox action={userAccess} fields={{ id: u.id, op: 'code' }} label="Gerar código de redefinição" message={`Código para redefinir a senha de ${u.login}: {codigo} (vale 2 horas, em /recuperar).`} /> : <p className="msg err">Usuário desativado.</p>}
                {u.totp_secret && <Form action={userAccess}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="op" value="2fa" /><Submit className="btn red" confirm={`Remover a verificação em duas etapas de ${u.name}?`}>Remover verificação em duas etapas</Submit></Form>}
              </div>
            </Modal><Modal title={`Editar ${u.name}`} className="icon-btn boxed" label={`Editar ${u.name}`} trigger={<Pencil size={14} />}><UserForm u={u} /></Modal></li>)}</ul>
          </Card>
          <Card icon={<KeyRound />} title="Contas de clientes" sub="Criadas pelo próprio cliente com o código gerado na ficha.">
            <ul className="list">{clients.map((u) => <li key={u.id}><span className="grow">{u.name}<small>{fmtPhone(u.login)}</small></span><Badge tone={u.active ? 'green' : 'red'}>{u.active ? 'Ativa' : 'Desativada'}</Badge><Form action={userAccess} quiet><input type="hidden" name="id" value={u.id} /><input type="hidden" name="op" value="client" /><Submit className="btn sm" confirm={u.active ? `Desativar a conta de ${u.name}? A pessoa será desconectada.` : undefined}>{u.active ? 'Desativar' : 'Reativar'}</Submit></Form></li>)}</ul>{!clients.length && <Empty>Nenhuma conta de cliente.</Empty>}
          </Card>
        </div>
        <Card icon={<ShieldCheck />} title="Permissões por perfil" sub="O administrador sempre tem acesso completo. Tudo é conferido no servidor.">
          <Form action={savePermissions} className="stack">
            <div className="tw"><table><thead><tr><th>Permissão</th><th>Gestor</th><th>Barbeiro</th><th>Recepção</th></tr></thead>
              <tbody>{Object.entries(PERMISSIONS).map(([k, label]) => <tr key={k}><td>{label}</td>{['manager', 'barber', 'reception'].map((r) => <td key={r}><input type="checkbox" name={`${r}:${k}`} defaultChecked={perms.has(`${r}:${k}`)} aria-label={`${label} — ${ROLES[r]}`} /></td>)}</tr>)}</tbody></table></div>
            <Submit>Salvar permissões</Submit>
          </Form>
        </Card>
      </div>
      <div style={{ marginTop: 12 }} id="log">
        <Card title="Registro de acessos"><div className="tw"><table><thead><tr><th>Quando</th><th>Usuário</th><th>Evento</th><th>Origem</th></tr></thead><tbody>{log.map((l) => <tr key={l.id}><td>{fmtStamp(l.at)}</td><td>{l.name || l.login}</td><td>{l.event}</td><td className="muted">{l.ip}</td></tr>)}</tbody></table></div>{!log.length && <Empty>Sem registros.</Empty>}</Card>
      </div>
    </main>
  );
}
