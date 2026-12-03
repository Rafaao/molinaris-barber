'use client';
import { useActionState, useEffect, useState } from 'react';
import { aiAction } from '@/app/actions/ai';
import { CopyButton } from '@/components/client';
import { WhatsIcon } from '@/components/ui';

export function AiPanel({ mode, clients, initialClient, disabled }: { mode: 'message' | 'summary' | 'marketing'; clients?: { id: number; name: string }[]; initialClient?: number; disabled: boolean }) {
  const [state, run, pending] = useActionState(aiAction, {});
  const [text, setText] = useState('');
  useEffect(() => { if (state.data?.text) setText(state.data.text); }, [state]);
  return (
    <form action={run} className="stack">
      <input type="hidden" name="mode" value={mode} />
      {mode === 'message' && (
        <div className="form-grid">
          <label className="f">Cliente<select name="client_id" defaultValue={initialClient || ''} required><option value="">Selecione</option>{clients!.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="f">Tipo<select name="kind"><option value="recuperacao">Recuperação</option><option value="aniversario">Aniversário</option><option value="pos">Pós-atendimento</option></select></label>
        </div>
      )}
      <button className="btn gold" disabled={disabled || pending}>{pending ? 'Gerando…' : mode === 'message' ? 'Sugerir mensagem' : mode === 'summary' ? 'Resumir o mês' : 'Sugerir ações'}</button>
      {state.error && <p className="msg err" role="alert">{state.error}</p>}
      {text && (
        <>
          <label className="f">Sugestão (edite à vontade)<textarea value={text} onChange={(e) => setText(e.target.value)} style={{ minHeight: 190 }} /></label>
          <div className="row"><CopyButton text={text} className="btn" />
            {mode === 'message' && state.data?.clientId && <button type="button" className="btn green" onClick={() => window.open(`/painel/whatsapp/abrir?c=${state.data.clientId}&k=${state.data.kind}&texto=${encodeURIComponent(text)}`, '_blank')}><WhatsIcon size={15} />Revisei: abrir no WhatsApp</button>}
          </div>
        </>
      )}
    </form>
  );
}
