'use client';
import { useState } from 'react';
import { Send } from '@/components/icons';

export function QuickSend({ clients, templates, initial }: { clients: { id: number; name: string }[]; templates: { id: number; kind: string; name: string; body: string }[]; initial?: number }) {
  const first = templates.find((t) => t.id === initial);
  const [c, setC] = useState('');
  const [t, setT] = useState(first ? String(first.id) : '');
  const [text, setText] = useState(first?.body || '');
  const kind = templates.find((x) => String(x.id) === t)?.kind || 'livre';
  return (
    <div className="stack" style={{ gap: 10 }}>
      <label className="f">Selecione um cliente<select value={c} onChange={(e) => setC(e.target.value)}><option value="">Buscar cliente…</option>{clients.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <label className="f">Escolha um modelo<select value={t} onChange={(e) => { setT(e.target.value); setText(templates.find((x) => String(x.id) === e.target.value)?.body || ''); }}><option value="">Selecione…</option>{templates.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <label className="f">Mensagem (você pode editar)<textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Digite ou selecione um modelo…" style={{ minHeight: 100 }} /></label>
      <button type="button" className="btn gold" disabled={!c || !text.trim()} title="Abre a conversa no WhatsApp com o texto preenchido" onClick={() => window.open(`/painel/whatsapp/abrir?c=${c}&k=${kind}&texto=${encodeURIComponent(text)}`, '_blank')}><Send size={17} />Enviar mensagem</button>
    </div>
  );
}
