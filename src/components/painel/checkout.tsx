'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Banknote, Check, CircleDollarSign, Clock, CreditCard, Minus, Plus, QrCode, Scissors, Search, ShoppingBag, Trash2, ChevronRight, Pencil, Users, X } from '@/components/icons';
import { finishAttendance } from '@/app/actions/admin';
import { Form, Submit } from '@/components/client';
import { Avatar, Badge, Empty, WhatsIcon } from '@/components/ui';
import { brl, fmtDate, fmtPhone, parseMoney, moneyInput } from '@/lib/format';

export type CClient = { id: number; name: string; phone: string; photo: string; last: string | null; days: number | null; frequency: number | null; spent: number; ticket: number; visits: number; notes: string };
type Item = { id: number; name: string; price: number; image: string; duration?: number; qty?: number };
type Props = {
  idemKey: string; clients: CClient[]; services: Item[]; products: Item[]; methods: { id: number; name: string }[]; barbers: { id: number; name: string }[];
  init: { clientId: number; barberId: number; services: number[]; appointmentId: number | null; date: string }; lockBarber: boolean; canNegative: boolean; canNew: boolean; canView: boolean; today: string;
};

export function Checkout(p: Props) {
  const [clientId, setClient] = useState(p.init.clientId);
  const [search, setSearch] = useState('');
  const [psearch, setPsearch] = useState('');
  const [svc, setSvc] = useState<number[]>(p.init.services);
  const [prod, setProd] = useState<Record<number, number>>({});
  const [dtype, setDtype] = useState<'value' | 'percent'>('value');
  const [dval, setDval] = useState('');
  const [method, setMethod] = useState(p.methods[0]?.id || 0);
  const [split, setSplit] = useState(false);
  const [parts, setParts] = useState<Record<number, string>>({});
  const [barber, setBarber] = useState(p.init.barberId);
  const [date, setDate] = useState(p.init.date);
  const [negative, setNegative] = useState(false);
  const [at, setAt] = useState(0);
  const client = p.clients.find((c) => c.id === clientId);
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const found = useMemo(() => {
    if (!search.trim()) return [];
    const t = norm(search), d = search.replace(/\D/g, '');
    return p.clients.filter((c) => norm(c.name).includes(t) || (d.length > 2 && c.phone.includes(d))).slice(0, 6);
  }, [search, p.clients]);

  const lines = [
    ...p.services.filter((s) => svc.includes(s.id)).map((s) => ({ kind: 'service', id: s.id, name: s.name, qty: 1, unit: s.price })),
    ...p.products.filter((x) => prod[x.id] > 0).map((x) => ({ kind: 'product', id: x.id, name: x.name, qty: prod[x.id], unit: x.price })),
  ];
  const subtotal = lines.reduce((n, l) => n + l.qty * l.unit, 0);
  const raw = dval.trim() ? (dtype === 'percent' ? Number(dval.replace(',', '.')) : parseMoney(dval)) : 0;
  const bad = !Number.isFinite(raw) || raw < 0 || (dtype === 'percent' ? raw > 100 : raw > subtotal);
  const off = bad ? 0 : dtype === 'percent' ? Math.round((subtotal * raw) / 100) : raw;
  const total = subtotal - off;
  const payments = split ? p.methods.map((m) => ({ methodId: m.id, amount: parseMoney(parts[m.id] || '0') || 0 })).filter((x) => x.amount > 0) : [{ methodId: method, amount: total }];
  const paid = payments.reduce((n, x) => n + x.amount, 0);
  const short = lines.filter((l) => l.kind === 'product' && l.qty > (p.products.find((x) => x.id === l.id)!.qty ?? 0));
  const ready = lines.length > 0 && !bad && paid === total && (!short.length || negative);
  const payload = JSON.stringify({ key: p.idemKey, appointmentId: p.init.appointmentId, clientId: clientId || null, barberId: barber, date,
    services: svc.map((id) => ({ id, qty: 1 })), products: Object.entries(prod).filter(([, q]) => q > 0).map(([id, qty]) => ({ id: Number(id), qty })),
    discount: { type: dtype, amount: bad ? -1 : raw }, payments, allowNegativeStock: negative });
  const setQty = (id: number, q: number) => setProd({ ...prod, [id]: Math.max(0, Math.min(999, q)) });
  const icon = (n: string) => (/pix/i.test(n) ? <QrCode /> : /dinheiro/i.test(n) ? <CircleDollarSign /> : /cart|créd|déb/i.test(n) ? <CreditCard /> : <Banknote />);
  const step = (n: number, t: string, sub?: string) => <header className="card-h"><i className="num-i">{n}</i><div><h2>{t}</h2>{sub && <p>{sub}</p>}</div></header>;
  const plist = p.products.filter((x) => !psearch || norm(x.name).includes(norm(psearch)));

  return (
    <>
      <nav className="steps" aria-label="Etapas">{['Cliente', 'Serviços', 'Produtos', 'Pagamento', 'Concluir'].map((t, i) => {
        return <a key={t} href={`#e${i + 1}`} className={i === at ? 'on' : ''} onClick={() => setAt(i)}><i>{i + 1}</i>{t}</a>;
      })}</nav>
      <div className="grid att">
        <section className="card" id="e1">
          {step(1, 'Cliente')}
          <div className="row" style={{ flexWrap: 'nowrap' }}><div className="searchbar" style={{ maxWidth: 'none' }}><Search size={16} /><input value={search} onChange={(e) => setSearch(e.target.value)} disabled={!!p.init.appointmentId} placeholder="Buscar cliente (nome, telefone ou @)" aria-label="Buscar cliente" /></div>{p.canNew && !p.init.appointmentId && <Link className="btn people" href="/painel/clientes/novo?volta=atendimento" aria-label="Cadastrar cliente" title="Cadastrar cliente"><Users size={19} /></Link>}</div>
          {found.length > 0 && <ul className="list box" style={{ marginTop: 6 }}>{found.map((c) => <li key={c.id}><button type="button" className="person" onClick={() => { setClient(c.id); setSearch(''); }}><Avatar src={c.photo} name={c.name} size={30} /><span style={{ textAlign: 'left' }}>{c.name}<small>{fmtPhone(c.phone)}</small></span></button></li>)}</ul>}
          {search && !found.length && <p className="empty">Nenhum cliente. {p.canNew && <Link className="gold-t" href="/painel/clientes/novo?volta=atendimento">Cadastrar</Link>}</p>}
          {client ? (
            <div className="stack" style={{ marginTop: 14, gap: 9 }}>
              <div className="box row client-box" style={{ flexWrap: 'nowrap', gap: 15 }}>
                <Avatar src={client.photo} name={client.name} size={80} />
                <div className="grow" style={{ fontSize: 12.5 }}>
                  <div className="row"><b style={{ fontSize: 15 }}>{client.name}</b>{client.visits >= 5 && <Badge tone="amber">Cliente fiel</Badge>}</div>
                  <p className="row" style={{ margin: '5px 0', gap: 8 }}>{fmtPhone(client.phone)}<a className="green-t" href={`/painel/whatsapp/abrir?c=${client.id}&k=livre`} target="_blank" rel="noreferrer" aria-label="WhatsApp"><WhatsIcon size={15} /></a></p>
                  <p className="muted">{client.last ? `Último corte: ${fmtDate(client.last)} (há ${client.days} dias)` : 'Primeira visita'}</p>
                </div>
                {!p.init.appointmentId && <button type="button" className="icon-btn swap" title="Trocar cliente" aria-label="Trocar cliente" onClick={() => setClient(0)}><X size={14} /></button>}{p.canView && <Link href={`/painel/clientes/${client.id}`} aria-label="Abrir ficha" className="icon-btn"><ChevronRight size={18} /></Link>}
              </div>
              <div className="grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', gap: 6 }}>
                <div className="box"><small>Frequência</small><strong>{client.frequency ? `${client.frequency} dias` : 'sem dados'}</strong></div>
                <div className="box"><small>Total gasto</small><strong>{brl(client.spent)}</strong></div>
                <div className="box"><small>Ticket médio</small><strong>{brl(client.ticket)}</strong></div>
              </div>
              <div className="box obs"><small>Observações do cliente</small><p>{client.notes || '—'}</p>{p.canView && <Link className="icon-btn boxed" href={`/painel/clientes/${client.id}`} aria-label="Editar observações"><Pencil size={14} /></Link>}</div>
            </div>
          ) : <Empty>Sem cliente selecionado: o atendimento será registrado como avulso.</Empty>}
        </section>
        <section className="card" id="e2">
          {step(2, 'Serviço realizado', 'Selecione os serviços realizados neste atendimento.')}
          <div className="stack" style={{ gap: 8, maxHeight: 420, overflowY: 'auto' }}>
            {p.services.map((s) => (
              <label key={s.id} className="pick">
                <input type="checkbox" checked={svc.includes(s.id)} onChange={(e) => setSvc(e.target.checked ? [...svc, s.id] : svc.filter((i) => i !== s.id))} />
                {s.image ? <img src={s.image} alt="" /> : <span className="avatar ini" style={{ width: 58, height: 58, borderRadius: 5 }}><Scissors /></span>}
                <span className="grow">{s.name}<br /><span style={{ lineHeight: 2 }}>{brl(s.price)}</span></span>
                <span className="badge"><Clock size={12} />{s.duration} min</span>
              </label>
            ))}
            {!p.services.length && <Empty>Cadastre serviços para registrar atendimentos.</Empty>}
          </div>
        </section>
        <section className="card" id="e3">
          {step(3, 'Produtos adicionados', 'Adicione produtos vendidos neste atendimento.')}
          <div className="searchbar" style={{ maxWidth: 'none', marginBottom: 10 }}><Search size={16} /><input value={psearch} onChange={(e) => setPsearch(e.target.value)} placeholder="Buscar produto…" aria-label="Buscar produto" /></div>
          <div className="prods">
            {plist.map((x) => {
              const n = prod[x.id] || 0;
              return (
                <div key={x.id} title={`${x.qty} em estoque`} className={`prodpick ${n ? 'on' : ''}`}>
                  {x.image ? <img src={x.image} alt="" /> : <span className="avatar ini" style={{ width: 62, height: 92, borderRadius: 4 }}><ShoppingBag /></span>}
                  <div><b>{x.name}</b><p className="gold-t">{brl(x.price)}</p>{x.qty! <= 0 && <small className="red-t">sem estoque</small>}
                    <div className="qty"><button type="button" aria-label={`Menos ${x.name}`} onClick={() => setQty(x.id, n - 1)}><Minus size={13} /></button><b>{n}</b><button type="button" aria-label={`Mais ${x.name}`} onClick={() => setQty(x.id, n + 1)}><Plus size={13} /></button>{n > 0 && <button type="button" aria-label={`Remover ${x.name}`} onClick={() => setQty(x.id, 0)}><Trash2 size={13} className="gold-t" /></button>}</div>
                  </div>
                </div>
              );
            })}
          </div>
          {!plist.length && <Empty>Nenhum produto.</Empty>}
        </section>
        <section className="card" id="e4">
          {step(4, 'Valor do atendimento')}
          {lines.map((l) => <div key={l.kind + l.id} className="line-i"><span className="row">{l.kind === 'service' ? <Scissors size={15} className="gold-t" /> : <ShoppingBag size={15} className="gold-t" />}{l.name}{l.qty > 1 && ` x${l.qty}`}</span><span>{brl(l.qty * l.unit)}</span></div>)}
          <div className="line-i" style={{ border: 0, marginTop: 6 }}><b>Subtotal</b><b>{brl(subtotal)}</b></div>
          <div className="row" style={{ flexWrap: 'nowrap' }}><span className="grow">Desconto</span>
            <button type="button" className={`btn ${dtype === 'percent' ? 'gold' : ''}`} onClick={() => setDtype('percent')} aria-pressed={dtype === 'percent'}>%</button>
            <button type="button" className={`btn ${dtype === 'value' ? 'gold' : ''}`} onClick={() => setDtype('value')} aria-pressed={dtype === 'value'}>R$</button>
            <input value={dval} onChange={(e) => setDval(e.target.value)} inputMode="decimal" placeholder="0,00" aria-label="Valor do desconto" style={{ width: 100, textAlign: 'right' }} />
          </div>
          {bad && <p className="msg err">Desconto inválido.</p>}
          <div className="total" style={{ marginTop: 18 }}><span>Total</span><b>{brl(total)}</b></div>
        </section>
        <section className="card" id="e5">
          <header className="card-h"><i className="num-i">5</i><div><h2>Forma de pagamento</h2><p>Selecione a forma de pagamento.</p></div><label className="card-a c split" title="Dividir em mais de uma forma"><input type="checkbox" checked={split} onChange={(e) => { setSplit(e.target.checked); if (e.target.checked) setParts({ [method]: moneyInput(total) }); }} />Dividir</label></header>
          <div className="stack" style={{ gap: 8 }}>
            {p.methods.map((m) => split ? (
              <label key={m.id} className="row" style={{ flexWrap: 'nowrap' }}><span className="grow row">{icon(m.name)}{m.name}</span><input value={parts[m.id] || ''} onChange={(e) => setParts({ ...parts, [m.id]: e.target.value })} placeholder="0,00" inputMode="decimal" style={{ width: 110, textAlign: 'right' }} /></label>
            ) : (
              <button key={m.id} type="button" className={`pick ${method === m.id ? 'on' : ''}`} aria-pressed={method === m.id} onClick={() => setMethod(m.id)} style={{ minHeight: 40, padding: '5px 12px' }}><span className="gold-t">{icon(m.name)}</span><span className="grow">{m.name}</span>{method === m.id ? <Check size={16} /> : '›'}</button>
            ))}
          </div>
          {split && paid !== total && <p className="msg err">Pagamentos somam {brl(paid)}; total {brl(total)}.</p>}
        </section>
        <section className="card">
          <header className="card-h"><span className="ci"><ShoppingBag /></span><h2>Resumo do atendimento</h2><div className="card-a"><a className="btn sm" href="#e1" onClick={() => setAt(0)}><Pencil size={13} />Editar</a></div></header>
          <div className="line-i"><span className="muted">Cliente</span><span className="grow">{client?.name || 'Avulso'}</span></div>
          <div className="line-i inline-fields"><span className="muted">Profissional</span><select className="grow" aria-label="Profissional" value={barber} disabled={p.lockBarber} onChange={(e) => setBarber(Number(e.target.value))}>{p.barbers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select><input type="date" aria-label="Data" value={date} max={p.today} disabled={p.lockBarber} onChange={(e) => setDate(e.target.value)} /></div>
          {lines.map((l) => <div key={l.kind + l.id} className="line-i"><span className="muted">{l.kind === 'service' ? 'Serviço' : 'Produto'}</span><span className="grow">{l.name}{l.qty > 1 && ` x${l.qty}`}</span><span>{brl(l.qty * l.unit)}</span></div>)}
          <div className="line-i"><span className="muted">Desconto</span><span>{brl(off)}</span></div>
          <div className="total"><span>Total a pagar</span><b>{brl(total)}</b></div>
          {short.length > 0 && <p className="msg err">Estoque insuficiente: {short.map((s) => s.name).join(', ')}.</p>}
          {short.length > 0 && p.canNegative && <label className="c" style={{ marginTop: 8 }}><input type="checkbox" checked={negative} onChange={(e) => setNegative(e.target.checked)} />Autorizo deixar o estoque negativo</label>}
          <Form action={finishAttendance} quiet>
            <input type="hidden" name="payload" value={payload} />
            <fieldset disabled={!ready} style={{ border: 0, marginTop: 10 }}><Submit className="btn gold wide"><Check size={18} />Concluir atendimento</Submit></fieldset>
          </Form>
        </section>
      </div>
    </>
  );
}
