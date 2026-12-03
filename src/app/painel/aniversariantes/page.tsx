import Link from 'next/link';
import { Cake, CalendarDays, Gift, MessageSquare, Pencil, Star } from '@/components/icons';
import { saveBirthday, toggleBirthday } from '@/app/actions/admin';
import { CopyButton, Form, Modal, SelectAll, Submit } from '@/components/client';
import { Bulk } from '@/components/painel/bulk';
import { WaButton } from '@/components/painel/common';
import { Top } from '@/components/painel/top';
import { Avatar, Badge, Card, Empty, Kpi, More, Tabs } from '@/components/ui';
import { can, staff } from '@/lib/auth';
import { addDays, fmtDate, fmtDM, fmtPhone, monthEnd, monthStart, pct, today, weekStart } from '@/lib/format';
import { birthdays, clientStats } from '@/lib/services/clients';
import { benefitText, templateFor } from '@/lib/services/messages';
import { getSetting, type Settings } from '@/lib/settings';

type B = ReturnType<typeof birthdays>[number];
const OPTIONS = [['discount', 'Desconto especial', 'discountText'], ['gift', 'Brinde (ex: pomada, shampoo)', 'giftText'], ['service', 'Serviço gratuito (ex: barba)', 'serviceText'], ['custom', 'Mensagem personalizada', 'customText']] as const;
const BenefitForm = ({ b }: { b: Settings['birthday'] }) => (
  <Form action={saveBirthday} className="stack">
    {OPTIONS.map(([k, l, tk]) => <div key={k} className="stack" style={{ gap: 6 }}><label className="c"><input type="checkbox" name={k} defaultChecked={b[k]} />{l}</label><input name={tk} defaultValue={b[tk]} aria-label={`Texto: ${l}`} /></div>)}
    <p className="muted" style={{ fontSize: 12 }}>O texto marcado substitui {'{beneficio}'} na mensagem.</p><Submit>Salvar benefício</Submit>
  </Form>
);
function Table({ rows }: { rows: B[] }) {
  return (
    <div className="tw"><table>
      <thead><tr><th><SelectAll name="sel" /></th><th>Cliente</th><th>Data</th><th>Idade</th><th>Último corte</th><th>Status</th><th>Ação</th></tr></thead>
      <tbody>{rows.map((c) => (
        <tr key={c.id}>
          <td><input type="checkbox" name="sel" value={c.id} aria-label={`Selecionar ${c.name}`} /></td>
          <td><Link href={`/painel/clientes/${c.id}`} className="person"><Avatar src={c.photo} name={c.name} size={46} /><span>{c.name}<small>{fmtPhone(c.phone)}</small></span></Link></td>
          <td>{fmtDM(c.next)}</td><td>{c.age} anos</td><td>{fmtDate(c.last)}</td>
          <td>{c.daysSince === null ? <Badge>Sem visitas</Badge> : c.daysSince < 20 ? <Badge tone="green">Cliente ativo</Badge> : <Badge tone="amber">Há {c.daysSince} dias</Badge>}</td>
          <td><WaButton id={c.id} kind="aniversario">Parabenizar</WaButton></td>
        </tr>
      ))}</tbody>
    </table>{!rows.length && <Empty>Nenhum aniversariante.</Empty>}</div>
  );
}

export default async function Aniversariantes({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const u = await staff('recovery.view');
  const aba = ['semana', 'mes'].includes((await searchParams).aba || '') ? (await searchParams).aba! : 'hoje';
  const t = today();
  const hoje = birthdays(t, t);
  const semana = birthdays(weekStart(t), addDays(weekStart(t), 6));
  const mes = birthdays(monthStart(t), monthEnd(t));
  const withB = clientStats('AND c.birthday IS NOT NULL').filter((c) => c.visits > 0);
  const retorno = pct(withB.filter((c) => c.visits > 1).length, withB.length);
  const main = aba === 'hoje' ? hoje : aba === 'semana' ? semana : mes;
  const next = birthdays(addDays(t, 1), addDays(t, 7));
  const b = getSetting('birthday');
  const tpl = templateFor('aniversario').replace(/\{barbearia\}/g, getSetting('shop').name).replace('{beneficio}', benefitText()).replace(/\n{3,}/g, '\n\n');
  const label = aba === 'hoje' ? 'de hoje' : aba === 'semana' ? 'desta semana' : 'deste mês';
  const edit = can(u, 'messages.manage', 'settings.manage');
  const options = OPTIONS;
  return (
    <main className="main pg-ani">
      <Top icon={<Gift />} title="Aniversariantes" sub="Valorize quem faz parte da sua história." quote={'Cliente especial\no ano todo.'} />
      <div className="grid cols-360" style={{ gridTemplateColumns: undefined }}>
        <div className="stack">
          <Tabs className="big" active={aba} items={[['hoje', `Hoje (${hoje.length})`], ['semana', `Esta semana (${semana.length})`], ['mes', `Este mês (${mes.length})`]].map(([key, l]) => ({ key, label: l, href: `?aba=${key}` }))} />
          <div className="grid g4">
            <Kpi valueFirst icon={<Gift />} value={hoje.length} label="Hoje" foot={hoje.length ? 'Parabéns hoje! 🎉' : 'Nenhum hoje'} />
            <Kpi valueFirst icon={<CalendarDays />} value={semana.length} label="Esta semana" foot="Prepare as mensagens" />
            <Kpi valueFirst icon={<Cake />} value={mes.length} label="Este mês" foot="Mais clientes especiais" />
            <Kpi valueFirst icon={<Star />} value={withB.length ? `${retorno}%` : '—'} label="Taxa de retorno" foot="Aniversariantes que voltaram" />
          </div>
          <section className="card">
            <div className="row between" style={{ marginBottom: 12 }}>
              <div><h2 style={{ fontSize: 18 }}>Aniversariantes {label} <span className="count">({main.length})</span></h2><p className="muted" style={{ fontSize: 12.5, marginTop: 6 }}>Envie uma mensagem e faça o dia dele mais especial.</p></div>
              <Bulk kind="aniversario" body={templateFor('aniversario')} label="Enviar mensagens em massa" names={Object.fromEntries([...main, ...next].map((c) => [c.id, c.name]))} />
            </div>
            <Table rows={main} />
          </section>
          {aba === 'hoje' && <Card icon={<CalendarDays />} title="Próximos aniversariantes (7 dias)" action={<><span className="muted">{next.length} cliente(s)</span><More href="?aba=mes" /></>}><Table rows={next} /></Card>}
        </div>
        <div className="stack">
          <div className="promo" style={{ backgroundImage: 'linear-gradient(90deg,#0d0c0b 45%,transparent),url(/img/presente-card.jpg)', backgroundSize: 'auto 100%', minHeight: 220 }}><h3>Pequenos gestos, grandes clientes.</h3><p>Aniversários são oportunidades de gerar conexão e fidelidade.</p></div>
          <Card icon={<Gift />} title="Presente/Benefício" sub="Defina o que será oferecido aos aniversariantes."
            action={edit && <Modal title="Benefício de aniversário" className="btn sm" trigger={<><Pencil size={13} />Editar</>}>
              <BenefitForm b={b} /></Modal>}>
            <ul className="list benefits">{options.map(([k, l]) => <li key={k}>{edit ? <Form action={toggleBirthday} quiet><input type="hidden" name="key" value={k} /><Submit className={`chk big ${b[k] ? 'on' : ''}`} title={`${b[k] ? 'Desativar' : 'Ativar'}: ${l}`}>{b[k] ? '✓' : ''}</Submit></Form> : <span className={`chk big ${b[k] ? 'on' : ''}`} aria-label={b[k] ? 'ativo' : 'inativo'}>{b[k] ? '✓' : ''}</span>}<span className="grow">{l}</span>{edit && <Modal title="Benefício de aniversário" className="icon-btn" label={`Editar: ${l}`} trigger={<Pencil size={14} />}><BenefitForm b={b} /></Modal>}</li>)}</ul>
          </Card>
          <Card icon={<MessageSquare />} title="Modelos de mensagem" action={<More href="/painel/whatsapp?aba=modelos" />}>
            <p className="quote-box" style={{ fontSize: 12.5 }}>{tpl}</p>
            <div className="row" style={{ marginTop: 10, flexWrap: 'nowrap' }}>{main[0] ? <WaButton id={main[0].id} kind="aniversario" className="btn green wide">Usar este modelo</WaButton> : <Link className="btn green wide" href="/painel/whatsapp?aba=modelos">Editar modelo</Link>}<CopyButton text={tpl} className="icon-btn boxed" /></div>
          </Card>
        </div>
      </div>
    </main>
  );
}
