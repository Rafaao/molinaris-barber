// Limites contra abuso, guardados no banco (sem dependência do Next, para poder testar).
import { one, run, tx, UserError } from '../db.ts';

/**
 * Endereço do visitante. O cabeçalho x-forwarded-for pode vir preenchido pelo próprio visitante;
 * só os itens acrescentados pelos seus proxies, no FIM da lista, são confiáveis.
 * PROXY_HOPS = quantos proxies seus existem na frente do sistema (padrão 1).
 */
export function clientIp(header: string | null, hops = Number(process.env.PROXY_HOPS) || 1): string {
  const list = (header || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!list.length) return 'local';
  return list[Math.max(0, list.length - Math.max(1, Math.floor(hops)))].slice(0, 60);
}

/** Conta um uso e recusa quando passa de `max` na janela. Continua valendo depois de reiniciar. */
export function hit(kind: string, key: string, max: number, windowMs: number, message: string, now = Date.now()) {
  tx(() => {
    run('DELETE FROM rate_hits WHERE at < ?', new Date(now - 24 * 3600e3).toISOString());
    const n = one('SELECT COUNT(*) n FROM rate_hits WHERE kind = ? AND key = ? AND at > ?', kind, key, new Date(now - windowMs).toISOString())!.n as number;
    if (n >= max) throw new UserError(message);
    run('INSERT INTO rate_hits (kind, key, at) VALUES (?,?,?)', kind, key, new Date(now).toISOString());
  });
}

/**
 * Muitas tentativas erradas nos últimos 15 minutos? Trava cedo quem erra o mesmo login do mesmo endereço,
 * limita o endereço que testa vários logins e só trava o login para todos com um número bem maior
 * (assim um estranho não bloqueia facilmente o acesso de outra pessoa).
 */
export function tooManyFailures(event: string, login: string, ip: string, perPair: number, now = Date.now()): boolean {
  const since = new Date(now - 15 * 60000).toISOString();
  const count = (where: string, ...p: string[]) => one(`SELECT COUNT(*) n FROM access_log WHERE event = ? AND at > ? AND ${where}`, event, since, ...p)!.n as number;
  return count('login = ? AND ip = ?', login, ip) >= perPair || count('ip = ?', ip) >= perPair * 5 || count('login = ?', login) >= perPair * 8;
}
