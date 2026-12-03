'use client';
// Peças interativas reutilizadas em todo o sistema.
import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Check, Copy, X } from 'lucide-react';
import type { State } from '@/lib/form';

export type Action = (prev: State, form: FormData) => Promise<State>;

const Pending = createContext(false);

export function Form({ action, children, className, reset, quiet, id }: { action: Action; children: ReactNode; className?: string; reset?: boolean; quiet?: boolean; id?: string }) {
  const [state, run, pending] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok && reset) ref.current?.reset(); }, [state, reset]);
  return (
    // `action` garante envio por POST mesmo antes de o JavaScript carregar (nunca expõe dados na URL).
    // Com JavaScript, o envio via transição evita que o React limpe os campos quando há erro.
    <form ref={ref} id={id} className={className} action={run} onSubmit={(e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
      startTransition(() => run(data));
    }}>
      <Pending.Provider value={pending}>{children}</Pending.Provider>
      {state.error && <p className="msg err" role="alert">{state.error}</p>}
      {state.ok && !quiet && <p className="msg ok" role="status">{state.ok}</p>}
    </form>
  );
}

export function Submit({ children, className = "btn gold", confirm, name, value, title }: { children: ReactNode; className?: string; confirm?: string; name?: string; value?: string; title?: string }) {
  const pending = useContext(Pending);
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending} name={name} value={value} title={title} aria-label={title}
      onClick={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}>
      {pending ? "Aguarde…" : children}
    </button>
  );
}

export function Modal({ trigger, title, children, className = 'btn', label }: { trigger: ReactNode; title: string; children: ReactNode; className?: string; label?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className={className} aria-label={label} onClick={() => ref.current?.showModal()}>{trigger}</button>
      <dialog ref={ref} className="modal" onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        <header><h2>{title}</h2><button type="button" className="icon-btn" aria-label="Fechar" onClick={() => ref.current?.close()}><X size={18} /></button></header>
        <div>{children}</div>
      </dialog>
    </>
  );
}

export function Menu({ trigger, children, label = 'Mais ações', className = 'icon-btn' }: { trigger: ReactNode; children: ReactNode; label?: string; className?: string }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  useEffect(() => { ref.current?.removeAttribute('open'); }, [path]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) ref.current?.removeAttribute('open'); };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);
  return <details className="menu" ref={ref}><summary className={className} aria-label={label}>{trigger}</summary><div className="menu-pop">{children}</div></details>;
}

export function CopyButton({ text, className = 'icon-btn' }: { text: string; className?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className={className} aria-label="Copiar" title="Copiar"
      onClick={async () => { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500); }}>
      {ok ? <Check size={16} /> : <Copy size={16} />}
    </button>
  );
}

/** Seletor que navega ao mudar (filtros por URL). */
export function Select({ param, value, options, label }: { param: string; value: string; options: [string, string][]; label: string }) {
  const router = useRouter();
  const path = usePathname();
  return (
    <select aria-label={label} value={value} onChange={(e) => {
      const q = new URLSearchParams(window.location.search);
      q.set(param, e.target.value); q.delete('pagina');
      router.push(`${path}?${q}`);
    }}>
      {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    </select>
  );
}

export function SelectAll({ name }: { name: string }) {
  return <input type="checkbox" aria-label="Selecionar todos" onChange={(e) => {
    document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`).forEach((c) => { c.checked = e.target.checked; });
  }} />;
}

export function Print() { return <button type="button" className="btn" onClick={() => window.print()}>Imprimir / PDF</button>; }

/** Caixa "Ativo": pede confirmação antes de desativar. */
export function ActiveCheck({ defaultChecked, confirm, children, className }: { defaultChecked: boolean; confirm: string; children: ReactNode; className?: string }) {
  return (
    <label className={`c ${className || ''}`}><input type="checkbox" name="active" className={className === 'toggle-f' ? 'toggle' : undefined} defaultChecked={defaultChecked}
      onChange={(e) => { if (!e.target.checked && !window.confirm(confirm)) e.target.checked = true; }} />{children}</label>
  );
}
