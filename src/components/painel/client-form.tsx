import { saveClientAction } from '@/app/actions/admin';
import { Form, Submit } from '@/components/client';
import { all } from '@/lib/db';
import { fmtPhone, SOURCES } from '@/lib/format';
import type { ClientRow } from '@/lib/services/clients';

export function ClientForm({ c, back }: { c?: ClientRow; back?: 'atendimento' }) {
  const others = all('SELECT id, name FROM clients WHERE active = 1 AND id <> ? ORDER BY name', c?.id ?? 0);
  const camps = all('SELECT id, name FROM campaigns ORDER BY id DESC');
  return (
    <Form action={saveClientAction} className="stack">
      <input type="hidden" name="id" value={c?.id ?? ''} />
      {back && <input type="hidden" name="volta" value={back} />}
      <div className="form-grid">
        <label className="f">Nome<input name="name" defaultValue={c?.name} required /></label>
        <label className="f">Telefone / WhatsApp<input name="phone" defaultValue={c ? fmtPhone(c.phone) : ''} inputMode="tel" required /></label>
        <label className="f">Aniversário<input type="date" name="birthday" defaultValue={c?.birthday ?? ''} /></label>
        <label className="f">Instagram<input name="instagram" defaultValue={c?.instagram} placeholder="@usuario" /></label>
        <label className="f">Cidade<input name="city" defaultValue={c?.city} /></label>
        <label className="f">Origem<select name="source" defaultValue={c?.source ?? ''}><option value="">Não informada</option>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label className="f">Indicado por<select name="referred_by_id" defaultValue={c?.referred_by_id ?? ''}><option value="">—</option>{others.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
        <label className="f">Indicação (texto livre)<input name="referral_note" defaultValue={c?.referral_note} /></label>
        <label className="f">Campanha<select name="campaign_id" defaultValue={c?.campaign_id ?? ''}><option value="">—</option>{camps.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
        <label className="f">Foto (PNG/JPG, até 2 MB)<input type="file" name="photo" accept="image/png,image/jpeg,image/webp" /></label>
        {c?.photo && <label className="c full"><input type="checkbox" name="removeImage" />Remover a foto atual</label>}
        <label className="f full">Tags (separadas por vírgula)<input name="tags" defaultValue={c?.tags} /></label>
        <label className="f full">Observações<textarea name="notes" defaultValue={c?.notes} /></label>
      </div>
      <div className="row end"><Submit>{c ? 'Salvar cliente' : 'Cadastrar cliente'}</Submit></div>
    </Form>
  );
}
