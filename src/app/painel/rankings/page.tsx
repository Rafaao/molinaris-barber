import Link from 'next/link';
import { Crown, Heart, Share2, Scissors, Trophy, UserPlus, Users, BarChart3, Clock, PiggyBank, CreditCard } from '@/components/icons';
import { period, PeriodPicker, qs } from '@/components/painel/common';
import { Top } from '@/components/painel/top';
import { Avatar, Empty, Kpi, More, Tabs, Trend } from '@/components/ui';
import { staff } from '@/lib/auth';
import { one } from '@/lib/db';
import { brl, fmtDate } from '@/lib/format';
import { previous, ranking, summary } from '@/lib/services/stats';

const KINDS = {
  freq: ['Mais frequentes', 'Quem mais confia no nosso trabalho.', Scissors, Users, 'Clientes frequentes voltam porque confiam.'],
  spend: ['Maior faturamento', 'Quem mais investe no seu estilo.', PiggyBank, BarChart3, 'Clientes que valorizam qualidade impulsionam nosso crescimento.'],
  referrals: ['Mais indicações', 'Quem traz mais amigos.', UserPlus, Share2, 'A melhor propaganda é um cliente satisfeito.'],
  oldest: ['Clientes mais antigos', 'Aqui desde o início.', Clock, Heart, 'Histórias longas se constroem com bons cortes.'],
} as const;

export default async function Rankings({ searchParams }: { searchParams: Promise<{ aba?: string; periodo?: string; de?: string; ate?: string }> }) {
  await staff('reports.view');
  const q = await searchParams;
  const aba = q.aba && q.aba in KINDS ? (q.aba as keyof typeof KINDS) : 'geral';
  const p = period(q);
  const cur = summary(p.from, p.to), prev = summary(...previous(p.from, p.to));
  const refs = (a: string, b: string) => one('SELECT COUNT(*) n FROM clients WHERE referred_by_id IS NOT NULL AND substr(created_at,1,10) BETWEEN ? AND ?', a, b)!.n as number;
  const r = refs(p.from, p.to), rp = refs(...previous(p.from, p.to));
  const keys = (aba === 'geral' ? Object.keys(KINDS) : [aba]) as (keyof typeof KINDS)[];
  const vs = 'vs. período anterior';
  return (
    <main className="main chair pg-rank">
      <Top icon={<Trophy />} title="Rankings" sub="Reconhecendo quem faz parte dessa história." quote={'Clientes incríveis\nfazem uma barbearia\nmais forte.'} action={<PeriodPicker p={p} keep={{ aba }} />} />
      <div style={{ display: 'flex', marginBottom: 14 }}><Tabs active={aba} items={[['geral', 'Visão geral'], ...Object.entries(KINDS).map(([k, v]) => [k, v[0]])].map(([key, label]) => ({ key, label, href: qs(q as any, { aba: key }) }))} /></div>
      <div className="grid g4" style={{ marginBottom: 14 }}>
        <Kpi valueFirst icon={<Users />} value={cur.clients} label="Clientes únicos" foot={<Trend cur={cur.clients} prev={prev.clients} label={vs} />} />
        <Kpi valueFirst icon={<Crown />} value={brl(cur.revenue)} label="Faturamento total" foot={<Trend cur={cur.revenue} prev={prev.revenue} label={vs} />} />
        <Kpi valueFirst icon={<CreditCard />} value={brl(cur.ticket)} label="Ticket médio" foot={<Trend cur={cur.ticket} prev={prev.ticket} label={vs} />} />
        <Kpi valueFirst icon={<Heart />} value={r} label="Novas indicações" foot={<Trend cur={r} prev={rp} label={vs} />} />
      </div>
      <div className={aba === 'geral' ? 'grid g4 rank-cols' : 'grid'}>
        {keys.map((k) => {
          const [title, sub, Icon, NoteIcon, note] = KINDS[k];
          const rows = ranking(k, p.from, p.to, aba === 'geral' ? 5 : 50);
          return (
            <section key={k} className="card stack">
              <header className="card-h" style={{ margin: 0 }}><span className="ci"><Icon size={30} /></span><div className="grow"><h2>{title}</h2><p>{sub}</p></div>{aba === 'geral' && <More href={qs(q as any, { aba: k })} />}</header>
              <ol className="list medal grow">{rows.map((c, i) => (
                <li key={c.id} style={{ padding: '10px 2px', gap: 14 }}><i className={`rank r${i + 1}`}>{i + 1}</i><Avatar src={c.photo} name={c.name} size={50} />
                  <Link href={`/painel/clientes/${c.id}`}>{c.name}<small>{k === 'freq' ? `${c.value} atendimento(s)` : k === 'spend' ? brl(c.value) : k === 'referrals' ? `${c.value} indicação(ões)` : `Cliente desde ${fmtDate(c.since)}`}</small></Link></li>
              ))}</ol>
              {!rows.length && <Empty>Sem dados no período.</Empty>}
              <p className="note"><NoteIcon size={26} />{note}</p>
            </section>
          );
        })}
      </div>
      <p className="footline">Grandes clientes tornam<br />grandes histórias.</p>
    </main>
  );
}
