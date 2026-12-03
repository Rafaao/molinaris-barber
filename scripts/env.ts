// Carrega .env.local e .env como o servidor faz, para os comandos usarem a mesma pasta de dados.
// Variáveis já definidas no ambiente têm prioridade.
for (const file of ['.env.local', '.env']) {
  try { process.loadEnvFile(file); } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e; }
}
