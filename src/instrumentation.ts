// Executado uma vez quando o servidor liga.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    // abre o banco já na partida: erro de pasta ou migração aparece nos registros na hora
    const { db } = await import('./lib/db.ts');
    db();
    const { startAutoBackup } = await import('./lib/services/backup.ts');
    startAutoBackup();
    const { startSheetSync } = await import('./lib/services/sheets.ts');
    startSheetSync();
  }
}
