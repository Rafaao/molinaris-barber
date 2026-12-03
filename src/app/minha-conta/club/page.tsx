import { notFound } from 'next/navigation';
import { ClubArt } from '@/components/club';
import { BottomNav, Phone, ProfileLink } from '@/components/mobile';
import { Badge } from '@/components/ui';
import { clientUser } from '@/lib/auth';
import { all } from '@/lib/db';
import { fmtDate } from '@/lib/format';
import { clubStatus } from '@/lib/services/sales';
import { getSetting } from '@/lib/settings';

export default async function Club() {
  const u = await clientUser('/minha-conta/club');
  const cfg = getSetting('club');
  if (!cfg.enabled) notFound();
  const s = clubStatus(u.client_id);
  const rewards = all('SELECT * FROM club_rewards WHERE active = 1 ORDER BY cost_points');
  const ledger = all('SELECT * FROM club_ledger WHERE client_id = ? ORDER BY created_at DESC, id DESC LIMIT 20', u.client_id);
  return (
    <Phone back="/minha-conta" right={<ProfileLink />} nav={<BottomNav />}>
      <div style={{ width: 'calc(100% + var(--u) * 114)' }}><ClubArt clientId={u.client_id} /></div>
      <section className="panel card-m">
        <h2>Recompensas {s.level && <Badge tone="amber">Nível {s.level.name}</Badge>}</h2>
        <ul className="list">{rewards.map((r) => <li key={r.id}><span className="grow"><b>{r.name}</b><small>{r.description}</small></span><Badge tone={s.balance >= r.cost_points && s.earned >= r.min_level_points ? 'green' : ''}>{r.cost_points} {cfg.unit}</Badge></li>)}</ul>
        <p className="muted">O resgate é feito no balcão da barbearia.</p>
      </section>
      <section className="panel card-m">
        <h2>Histórico</h2>
        <ul className="list">{ledger.map((l) => <li key={l.id}><span className="grow">{l.description}<small>{fmtDate(l.created_at)}</small></span><b className={l.points > 0 ? 'green-t' : 'red-t'}>{l.points > 0 ? '+' : ''}{l.points}</b></li>)}</ul>
        {!ledger.length && <p className="empty">Sem movimentações ainda.</p>}
      </section>
    </Phone>
  );
}
