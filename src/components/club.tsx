import { clubStatus } from '@/lib/services/sales';
import { getSetting } from '@/lib/settings';

/** Arte do Molinari's Club com a barra de progresso calculada a partir do saldo real. */
export function ClubArt({ clientId }: { clientId: number }) {
  const cfg = getSetting('club');
  const s = clubStatus(clientId);
  const goal = s.next?.cost_points ?? 0;
  const have = Math.min(s.balance, goal);
  const segments = goal > 0 ? Math.min(goal, 10) : 10;
  const filled = goal > 0 ? Math.floor((have / goal) * segments) : 0;
  const missing = Math.max(0, goal - s.balance);
  const unit = missing === 1 && cfg.unit.endsWith('s') ? cfg.unit.slice(0, -1) : cfg.unit;
  return (
    <div className="club-art">
      <div className="club-bar" role="progressbar" aria-valuenow={have} aria-valuemax={goal} aria-label="Progresso no Molinari's Club">
        {Array.from({ length: segments }, (_, i) => <i key={i} className={i < filled ? 'on' : ''} />)}
      </div>
      <p className="club-n"><b>{goal ? have : s.balance}</b>{goal ? ` / ${goal}` : ''}</p>
      <p className="club-t">{!goal ? 'Nenhuma recompensa cadastrada no momento.' : missing ? <>{missing === 1 ? 'Falta ' : 'Faltam '}<b>{missing} {unit}</b> para<br />desbloquear sua recompensa.</> : <>Recompensa liberada: <b>{s.next!.name}</b>!<br />Saldo: {s.balance}. Resgate no balcão.</>}</p>
      <p className="club-f">CLIENTE • RESENHA • BENEFÍCIOS • SEMPRE COM VOCÊ</p>
    </div>
  );
}
