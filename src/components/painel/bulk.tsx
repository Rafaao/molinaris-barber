'use client';
import { useState } from 'react';
import { CopyButton, Modal } from '@/components/client';
import { WhatsIcon } from '@/components/ui';

/** "Em massa" sem envio automático: monta uma fila para abrir uma conversa por vez, com um clique em cada. */
export function Bulk({ kind, names, label, body = '' }: { kind: string; names: Record<string, string>; label: string; body?: string }) {
  const [msg, setMsg] = useState(body);
  const url = (id: string) => `/painel/whatsapp/abrir?c=${id}&k=${kind}${msg.trim() && msg !== body ? `&texto=${encodeURIComponent(msg)}` : ''}`;
  const [list, setList] = useState<string[]>([]);
  const [done, setDone] = useState<string[]>([]);
  return (
    <span onClickCapture={() => { setList([...document.querySelectorAll<HTMLInputElement>('input[name="sel"]:checked')].map((c) => c.value)); }}>
      <Modal title="Mensagens para os selecionados" className="btn green" trigger={<><WhatsIcon size={16} />{label}</>}>
        {!list.length ? <p className="muted">Selecione clientes na lista primeiro.</p> : (
          <>
            <p className="muted" style={{ marginBottom: 10 }}>Nada é enviado sozinho: abra cada conversa e confirme o envio no WhatsApp.</p>
            <label className="f" style={{ marginBottom: 10 }}>Mensagem (pode editar; {'{nome}'} vira o nome de cada cliente)<textarea value={msg} onChange={(e) => { setMsg(e.target.value); setDone([]); }} placeholder="Deixe vazio para usar o modelo padrão." style={{ minHeight: 110 }} /></label>
            <ul className="list">{list.map((id) => <li key={id}><span className="grow">{names[id]}</span><a className="btn sm green" target="_blank" rel="noreferrer" href={url(id)} onClick={() => setDone([...done, id])}>{done.includes(id) ? 'Aberta ✓' : 'Abrir'}</a></li>)}</ul>
          </>
        )}
      </Modal>
    </span>
  );
}

export function QuickMessage({ items, clients }: { items: { kind: string; label: string; body: string }[]; clients: { id: number; name: string }[] }) {
  const [i, setI] = useState(0);
  const [text, setText] = useState(items[0]?.body || '');
  const [client, setClient] = useState('');
  return (
    <div className="stack" style={{ gap: 9 }}>
      <div className="tabs" role="tablist">{items.map((t, n) => <a key={t.kind} role="tab" aria-selected={n === i} href="#" className={n === i ? 'on' : ''} style={{ padding: '0 8px', height: 38 }} onClick={(e) => { e.preventDefault(); setI(n); setText(t.body); }}>{t.label}</a>)}</div>
      <select value={client} onChange={(e) => setClient(e.target.value)} aria-label="Cliente"><option value="">Escolha o cliente…</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      <div className="quick-text"><textarea value={text} onChange={(e) => setText(e.target.value)} aria-label="Mensagem" /><CopyButton text={text} className="icon-btn boxed" /></div>
      <button type="button" className="btn solid-green" disabled={!client || !text.trim()} title={client ? 'Abre a conversa com o texto preenchido; o envio é manual' : 'Escolha um cliente'}
        onClick={() => window.open(`/painel/whatsapp/abrir?c=${client}&k=${items[i].kind}&texto=${encodeURIComponent(text)}`, '_blank')}><WhatsIcon size={16} />Enviar pelo WhatsApp</button>
    </div>
  );
}
