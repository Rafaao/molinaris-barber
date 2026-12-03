// Gráficos em SVG/CSS alimentados apenas por dados recebidos do banco.
import { brl } from '@/lib/format';

const nice = (m: number) => {
  if (m <= 0) return 100;
  const p = 10 ** Math.floor(Math.log10(m));
  return [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => x >= m)!;
};
const axis = (v: number, money: boolean, compact = false) => (compact && money ? (v ? `R$ ${(v / 100000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k` : 'R$ 0') : money ? `R$ ${Math.round(v / 100).toLocaleString('pt-BR')}` : Math.round(v).toLocaleString('pt-BR'));

export function Bars({ data, money = true, height = 150, highlight, labelEvery = 1, compact, values }: { compact?: boolean; values?: boolean; data: { label: string; value: number; color?: string; tip?: string }[]; money?: boolean; height?: number; highlight?: number; labelEvery?: number }) {
  const top = nice(Math.max(money ? 10000 : 4, ...data.map((d) => d.value)));
  const hi = highlight ?? data.reduce((b, d, i) => (d.value > (data[b]?.value ?? -1) ? i : b), 0);
  return (
    <div className="chart" style={{ height: height + 24 }}>
      <div className="yax" style={{ height }}>{(compact ? [3, 2, 1, 0] : [4, 3, 2, 1, 0]).map((i) => <span key={i}>{axis((top * i) / (compact ? 3 : 4), money, compact)}</span>)}</div>
      <div className="plot">
        <div className="bars" style={{ height }}>
          {data.map((d, i) => (
            <div key={i} className="bw" title={`${d.tip ?? d.label}: ${money ? brl(d.value) : d.value}`}>
              <div className={`bar ${i === hi && d.value ? 'peak' : ''}`} style={{ height: `${(d.value / top) * 100}%`, background: d.color }}>
                {values && d.value > 0 && <em className="barv">{d.value}</em>}
                {!values && i === hi && d.value > 0 && <span className={`tip ${i > data.length * 0.75 ? 'l' : ''}`}><b>{money ? brl(d.value) : d.value}</b><small>{d.tip ?? d.label}</small></span>}
              </div>
            </div>
          ))}
        </div>
        <div className="xax">{data.map((d, i) => <span key={i}>{i % labelEvery === 0 ? d.label : ''}</span>)}</div>
      </div>
    </div>
  );
}

export function Lines({ labels, series, money = true, height = 150, area = true }: { labels: string[]; series: { name: string; values: number[]; color: string }[]; money?: boolean; height?: number; area?: boolean }) {
  const top = nice(Math.max(money ? 10000 : 4, ...series.flatMap((s) => s.values)));
  const n = Math.max(2, labels.length);
  const x = (i: number) => (i / (n - 1)) * 100;
  const y = (v: number) => 100 - (v / top) * 96;
  return (
    <div className="chart" style={{ height: height + 24 }}>
      <div className="yax" style={{ height }}>{[4, 3, 2, 1, 0].map((i) => <span key={i}>{axis((top * i) / 4, money)}</span>)}</div>
      <div className="plot">
        <div className="lines" style={{ height }}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={series.map((s) => s.name).join(' e ')}>
            {series.map((s, k) => {
              const pts = s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
              return (
                <g key={s.name}>
                  {area && k === 0 && <polygon points={`0,100 ${pts} ${x(s.values.length - 1)},100`} fill={s.color} opacity=".14" />}
                  <polyline points={pts} fill="none" stroke={s.color} strokeWidth="1.8" vectorEffect="non-scaling-stroke" />
                </g>
              );
            })}
          </svg>
          {series.map((s) => s.values.map((v, i) => <i key={s.name + i} className="dot" style={{ left: `${x(i)}%`, top: `${y(v)}%`, background: s.color }} title={`${s.name} ${labels[i]}: ${money ? brl(v) : v}`} />))}
        </div>
        <div className="xax spread">{labels.map((l, i) => <span key={i}>{l}</span>)}</div>
      </div>
    </div>
  );
}

export function Spark({ values, height = 56 }: { values: number[]; height?: number }) {
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 100},${38 - (v / max) * 34}`).join(' ');
  return <svg className="spark" viewBox="0 0 100 40" preserveAspectRatio="none" style={{ height }} aria-hidden><polyline points={pts} fill="none" stroke="var(--gold)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" /></svg>;
}
export const MiniBars = ({ values, color = 'var(--gold)' }: { values: number[]; color?: string }) => {
  const max = Math.max(1, ...values);
  return <div className="minibars" aria-hidden>{values.map((v, i) => <i key={i} style={{ height: `${Math.max(4, (v / max) * 100)}%`, background: color }} />)}</div>;
};

export const COLORS = ['#ff4d6a', '#ffa94d', '#4d94f5', '#45c46a', '#a9adb5', '#b98cff', '#e8b077'];
export function Donut({ data, center, sub, size = 170, colors = COLORS, money = false }: { data: { name: string; value: number }[]; center: string; sub: string; size?: number; colors?: string[]; money?: boolean }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  let acc = 0;
  const stops = data.map((d, i) => { const a = acc; acc += total ? (d.value / total) * 100 : 0; return `${colors[i % colors.length]} ${a}% ${acc}%`; });
  return (
    <div className="donut-wrap">
      <div className="donut" style={{ width: size, height: size, background: total ? `conic-gradient(${stops.join(',')})` : '#26262a' }}>
        <div><strong>{center}</strong><small>{sub}</small></div>
      </div>
      <ul className="legend">
        {data.map((d, i) => (
          <li key={d.name}><i style={{ background: colors[i % colors.length] }} /><span>{d.name}</span><b>{total ? Math.round((d.value / total) * 100) : 0}%</b><em>{money ? brl(d.value) : `(${d.value})`}</em></li>
        ))}
        {!data.length && <li><span>Sem dados no período</span></li>}
      </ul>
    </div>
  );
}

export function Meters({ rows, money = false, pctFirst }: { rows: { name: string; value: number; right?: string; image?: string }[]; money?: boolean; pctFirst?: boolean }) {
  const total = rows.reduce((s, r) => s + r.value, 0);
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <div className="empty">Sem vendas no período.</div>;
  return (
    <ol className={`meters ${pctFirst ? 'pf' : ''}`}>
      {rows.map((r, i) => (
        <li key={r.name}>
          {r.image !== undefined ? <img src={r.image || '/img/admin-top.jpg'} alt="" /> : <i className={`rank r${i + 1}`}>{i + 1}</i>}
          <span>{r.name}</span>
          <div className="track"><div style={{ width: `${(r.value / max) * 100}%` }} /></div>
          <b>{r.right ?? (money ? brl(r.value) : r.value)}</b>
          <em>{total ? Math.round((r.value / total) * 100) : 0}%</em>
        </li>
      ))}
    </ol>
  );
}
