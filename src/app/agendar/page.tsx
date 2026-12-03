import { Clock, Tag, ArrowRight } from 'lucide-react';
import { Phone, Sign } from '@/components/mobile';
import { Empty } from '@/components/ui';
import { brl } from '@/lib/format';
import { activeServices } from '@/lib/services/booking';

export default async function Agendar({ searchParams }: { searchParams: Promise<{ s?: string | string[]; erro?: string }> }) {
  const q = await searchParams;
  const sel = [q.s || []].flat().map(Number);
  const list = activeServices();
  return (
    <Phone className="fx-esc" back="/" bg="/img/telas/escolha.jpg">
      <div className="dash-top" />
      <h1 className="ms caps pick-title" style={{ letterSpacing: '.34em' }}>O que <b className="gold-t">vamos fazer?</b></h1>
      <p className="ms caps" style={{ color: '#bbb', marginBottom: 'calc(var(--u) * 26)' }}>Escolha o serviço e continue</p>
      {q.erro && <p className="msg err" role="alert">Selecione pelo menos um serviço.</p>}
      {!list.length && <Empty>Nenhum serviço disponível no momento.</Empty>}
      <form action="/agendar/data" style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {list.map((s, i) => (
          <label key={s.id} className="svc-card">
            <span className="mark"><input type="checkbox" name="s" value={s.id} defaultChecked={sel.length ? sel.includes(s.id) : false} /></span>
            <span className="tx">
              <h3>{s.name}</h3>
              <span className="info"><span><Clock />{s.duration_min} min</span><b style={{ fontFamily: 'var(--head)' }}><Tag size={14} />{brl(s.price_cents).replace(',00', '')}</b></span>
              <p>{s.description}</p>
            </span>
            {s.image && <img className="ph" src={s.image} alt="" />}
          </label>
        ))}
        {list.length > 0 && <button className="cta narrow" type="submit" style={{ marginTop: 'calc(var(--u) * 46)' }}><span>Continuar</span><ArrowRight /></button>}
      </form>
      <div className="sign-wrap" style={{ width: 'calc(100% + var(--u) * 114)', marginTop: 'auto', marginBottom: 'calc(var(--u) * -50)' }}><Sign bare /></div>
    </Phone>
  );
}
