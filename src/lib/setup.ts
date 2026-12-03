import 'server-only';
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { dataDir } from './db.ts';
import { newToken } from './security.ts';

export const setupCodeFile = () => path.join(dataDir(), 'codigo-instalacao.txt');
/** Só quem tem acesso aos arquivos do computador consegue criar o primeiro administrador. */
export function ensureSetupCode() {
  if (!existsSync(setupCodeFile())) writeFileSync(setupCodeFile(), newToken(9));
}
