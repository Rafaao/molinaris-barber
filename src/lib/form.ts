import 'server-only';
import { unstable_rethrow } from 'next/navigation';
import { UserError } from './db.ts';

export type State = { ok?: string; error?: string; data?: any };

/** Executa uma ação de formulário e converte erros esperados em mensagens para o usuário. */
export async function guard(fn: () => Promise<State | void> | State | void): Promise<State> {
  try {
    return (await fn()) || { ok: 'Salvo com sucesso.' };
  } catch (e) {
    unstable_rethrow(e); // redirecionamentos do Next
    if (e instanceof UserError) return { error: e.message };
    console.error(e);
    return { error: 'Não foi possível concluir a ação. Tente novamente.' };
  }
}
export const str = (f: FormData, k: string, max = 2000) => String(f.get(k) ?? '').trim().slice(0, max);
export const int = (f: FormData, k: string) => {
  const s = str(f, k);
  return /^-?\d+$/.test(s) ? Number(s) : 0;
};
export const bool = (f: FormData, k: string) => f.get(k) != null && f.get(k) !== '0';
export const ints = (f: FormData, k: string) => f.getAll(k).map(Number).filter((n) => Number.isInteger(n) && n > 0);
