'use client';
import { useState } from 'react';
import { saveAppointment } from '@/app/actions/admin';
import { Form, Submit } from '@/components/client';
import { brl, fmtPhone, hhmm } from '@/lib/format';

type S = { id: number; name: string; price_cents: number; duration_min: number };
export function ApptForm({ clients, barbers, services, init, canNew }: {
  clients: { id: number; name: string; phone: string }[]; barbers: { id: number; name: string }[]; services: S[]; canNew: boolean;
  init: { id?: number; client_id?: number; barber_id: number; date: string; time: string; status: string; notes: string; s: number[]; free?: Record<string, number[]> };
}) {
  const [sel, setSel] = useState<number[]>(init.s);
  const [client, setClient] = useState(init.client_id || 0);
  const chosen = services.filter((x) => sel.includes(x.id));
  const total = chosen.reduce((n, x) => n + x.price_cents, 0), dur = chosen.reduce((n, x) => n + x.duration_min, 0);
  return (
    <Form action={saveAppointment} className="stack">
      <input type="hidden" name="id" value={init.id || ''} />
      <div className="form-grid">
        <label className="f full">Cliente
          <select name="client_id" value={client || ''} onChange={(e) => setClient(Number(e.target.value))} disabled={!!init.id}>
            <option value="">{canNew ? '+ Novo cliente (preencha abaixo)' : 'Selecione'}</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name} — {fmtPhone(c.phone)}</option>)}
          </select>
        </label>
        {!client && !init.id && canNew && <><label className="f">Nome do novo cliente<input name="new_name" /></label><label className="f">WhatsApp<input name="new_phone" inputMode="tel" /></label></>}
        <fieldset className="full" style={{ border: 0 }}><legend className="muted" style={{ marginBottom: 6 }}>Serviços</legend>
          <div className="checks">{services.map((s) => (
            <label key={s.id} className="pick c"><input type="checkbox" name="s" value={s.id} checked={sel.includes(s.id)} onChange={(e) => setSel(e.target.checked ? [...sel, s.id] : sel.filter((i) => i !== s.id))} /><span>{s.name}<br /><small className="muted">{brl(s.price_cents)} • {s.duration_min} min</small></span></label>
          ))}</div>
        </fieldset>
        <label className="f">Profissional<select name="barber_id" defaultValue={init.barber_id}>{barbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
        <label className="f">Status<select name="status" defaultValue={init.status === 'concluido' ? 'confirmado' : init.status}>
          <option value="agendado">Agendado</option><option value="confirmado">Confirmado</option><option value="em_andamento">Em andamento</option>
          {init.id && <><option value="cancelado">Cancelado</option><option value="falta">Falta</option></>}
        </select></label>
        <label className="f">Data<input type="date" name="date" defaultValue={init.date} required /></label>
        <label className="f">Horário<input type="time" name="time" defaultValue={init.time} required step={300} list="livres" /></label>
        <label className="f full">Observações<textarea name="notes" defaultValue={init.notes} /></label>
        <label className="c full"><input type="checkbox" name="force" />Encaixe: permitir fora do expediente ou em bloqueio (nunca sobrepõe outro cliente)</label>
      </div>
      <div className="total"><span>Duração {dur} min {dur > 0 && init.time ? `• termina ${hhmm(Math.min(1440, (+init.time.slice(0, 2)) * 60 + +init.time.slice(3) + dur))}` : ''}</span><b>{brl(total)}</b></div>
      <div className="row end"><Submit>{init.id ? 'Salvar alterações' : 'Criar agendamento'}</Submit></div>
    </Form>
  );
}
