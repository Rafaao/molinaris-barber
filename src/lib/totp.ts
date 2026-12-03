// Verificação em duas etapas por aplicativo autenticador (RFC 6238, SHA-1, 6 dígitos, 30 s). Sem serviço externo.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function newSecret() {
  return [...randomBytes(32)].map((b) => ABC[b % 32]).join('');
}
function decode(s: string) {
  let bits = 0, value = 0;
  const out: number[] = [];
  for (const c of s.toUpperCase()) {
    const i = ABC.indexOf(c);
    if (i < 0) continue;
    value = ((value << 5) | i) & 0xffff; bits += 5;
    if (bits >= 8) { bits -= 8; out.push((value >> bits) & 255); }
  }
  return Buffer.from(out);
}
export function codeAt(secret: string, step: number) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac('sha1', decode(secret)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
/** Devolve o passo aceito (para impedir reutilizar o mesmo código) ou null. */
export function checkCode(secret: string, code: string, lastStep: number | null = null, now = Date.now()): number | null {
  const c = code.replace(/\D/g, '');
  if (c.length !== 6) return null;
  const step = Math.floor(now / 30000);
  for (const s of [step, step - 1, step + 1])
    if ((lastStep === null || s > lastStep) && timingSafeEqual(Buffer.from(codeAt(secret, s)), Buffer.from(c))) return s;
  return null;
}
export const otpUri = (secret: string, login: string, issuer: string) =>
  `otpauth://totp/${encodeURIComponent(`${issuer}:${login}`)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}`;
