import './env.ts';
import { makeBackup } from '../src/lib/services/backup.ts';
console.log('Backup salvo em', makeBackup());
