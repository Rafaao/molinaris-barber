'use client';
import { useActionState } from 'react';
import { CopyButton, type Action } from '@/components/client';
import { WhatsIcon } from '@/components/ui';

/** Gera um código de uso único e mostra a mensagem pronta para a pessoa responsável enviar. */
export function CodeBox({ action, fields, label, phone, message }: { action: Action; fields: Record<string, string | number>; label: string; phone?: string; message: string }) {
  const [state, run, pending] = useActionState(action, {});
  const code = state.data?.code as string | undefined;
  const text = code ? message.replace('{codigo}', code) : '';
  return (
    <form action={run} className="stack">
      {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <button className="btn gold" disabled={pending}>{pending ? 'Gerando…' : label}</button>
      {state.error && <p className="msg err" role="alert">{state.error}</p>}
      {code && (
        <>
          <p className="msg ok" role="status">{state.ok}</p>
          <p className="quote-box code-out" style={{ fontSize: 24, letterSpacing: 4, textAlign: 'center' }}>{code}</p>
          <div className="row">
            <CopyButton text={text} className="btn" />
            {phone && <a className="btn green" target="_blank" rel="noreferrer" href={`https://wa.me/55${phone}?text=${encodeURIComponent(text)}`}><WhatsIcon size={15} />Abrir WhatsApp com o código</a>}
          </div>
        </>
      )}
    </form>
  );
}
