// Cenário usado SOMENTE para comparar as telas com as imagens de referência (pasta data-ref, relógio fixo em 23/09/2027).
// Todos os nomes e números aqui são exemplos tirados das imagens.
import { all, one, run, tx } from '../src/lib/db.ts';
import { addDays, addMonths } from '../src/lib/format.ts';
import { setSetting } from '../src/lib/settings.ts';
import { hashPassword, newToken } from '../src/lib/security.ts';

export const HOJE = '2027-09-23';
const T = (d: string, h = 12) => `${d}T${String(h).padStart(2, '0')}:00:00.000Z`;
const br = (s: string) => `2027-${s.slice(3, 5)}-${s.slice(0, 2)}`;

export function cenario() {
  tx(() => {
    setSetting('shop', { name: "Molinari's Barber", phone: '54999999999', email: 'contato@molinarisbarber.com', address: 'Rua Exemplo, 123', city: 'Ibirubá - RS', instagram: 'molinarisbarber' });
    setSetting('booking', { slotStep: 45 });
    setSetting('recovery', { soonDays: 14 });
    setSetting('finance', { goalRevenue: 1000000, goalAttendances: 220, goalProducts: 200000 });
    setSetting('meta', { lastBackup: '2027-09-23T05:15:00.000Z' });
    setSetting('birthday', { discount: true, discountText: 'um presente especial' });

    const rafa = run("INSERT INTO barbers (name, phone, photo, sort) VALUES ('Rafa','54999999999','/img/demo/rafa.jpg',1)").id;
    const lucas = run("INSERT INTO barbers (name, phone, photo, sort) VALUES ('Lucas','54999999999','/img/demo/lucas-b.jpg',2)").id;
    // horários da tela de Configurações já vêm da migração

    const svc = (n: string, d: string, c: string, p: number, m: number, img: string, i: number) =>
      run('INSERT INTO services (name, description, category, price_cents, duration_min, image, sort) VALUES (?,?,?,?,?,?,?)', n, d, c, p, m, img, i).id;
    const S: Record<string, number> = {
      'Corte': svc('Corte', 'Corte masculino', 'Corte', 7000, 30, '/img/serv-corte.jpg', 1),
      'Barba': svc('Barba', 'Barba completa', 'Barba', 4000, 20, '/img/serv-barba.jpg', 2),
      'Corte + Barba': svc('Corte + Barba', 'Corte masculino + barba', 'Combo', 10000, 45, '/img/serv-combo.jpg', 3),
      'Sobrancelha': svc('Sobrancelha', 'Acabamento', 'Acabamento', 2000, 15, '/img/serv-sobrancelha.jpg', 4),
    };

    const P: number[] = [];
    const prods: [string, string, number, number, number, number, string, string][] = [
      ['Pomada Matte', 'Modeladores', 12, 1800, 6000, 48, '/img/prod-pomada.jpg', 'Fixação forte e efeito seco.'],
      ['Pomada Brilho', 'Modeladores', 8, 1600, 5500, 36, '/img/demo/pomada-brilho.jpg', 'Brilho e fixação média.'],
      ['Óleo para Barba', 'Barba', 5, 1400, 5000, 28, '/img/prod-oleo.jpg', 'Hidratação e brilho para sua barba.'],
      ['Shampoo', 'Higiene', 15, 1000, 4000, 52, '/img/prod-shampoo.jpg', 'Limpeza profunda e refrescante.'],
      ['Condicionador', 'Higiene', 3, 1200, 3500, 18, '/img/demo/condicionador.jpg', 'Maciez no dia a dia.'],
      ['Balm para Barba', 'Barba', 20, 1500, 5500, 31, '/img/demo/balm.jpg', 'Alinha e hidrata.'],
      ['Gel Fixador', 'Modeladores', 0, 900, 3500, 22, '/img/demo/gel.jpg', 'Fixação duradoura.'],
      ['Pente de Madeira', 'Acessórios', 25, 500, 2000, 40, '/img/demo/pente.jpg', 'Pente de madeira.'],
      ['Escova de Barba', 'Acessórios', 18, 800, 3000, 26, '/img/demo/escova.jpg', 'Escova para barba.'],
      ['Spray Texturizador', 'Modeladores', 6, 2000, 7000, 19, '/img/demo/spray.jpg', 'Textura e volume.'],
    ];
    for (const [i, [n, c, q, cost, price, , img, d]] of prods.entries())
      P.push(run('INSERT INTO products (name, category, qty, cost_cents, price_cents, image, description, features, featured, show_public, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
        n, c, q, cost, price, img, d, i === 0 ? 'Fixação forte\nEfeito seco' : '', i === 0 ? 1 : 0, 1, T('2027-01-01')).id);
    const extra = ['Modeladores', 'Modeladores', 'Modeladores', 'Modeladores', 'Modeladores', 'Barba', 'Barba', 'Barba', 'Higiene', 'Higiene', 'Acessórios', 'Acessórios', 'Outros', 'Outros'];
    extra.forEach((c, i) => run('INSERT INTO products (name, category, qty, cost_cents, price_cents, show_public, created_at) VALUES (?,?,?,?,?,0,?)', `Produto ${i + 11}`, c, 30, 1000, 3000, T('2027-01-01')));

    let tel = 54999000000;
    const client = (name: string, o: { phone?: string; photo?: string; source?: string; birthday?: string; since?: string; ref?: number; notes?: string; tags?: string; insta?: string } = {}) =>
      run('INSERT INTO clients (name, phone, birthday, instagram, city, source, referred_by_id, notes, tags, photo, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
        name, o.phone ?? String(++tel), o.birthday ?? null, o.insta ?? '', 'Ibirubá - RS', o.source ?? '', o.ref ?? null, o.notes ?? '', o.tags ?? '',
        o.photo ? `/img/demo/${o.photo}.jpg` : '', T(o.since ?? '2027-02-14')).id;

    let key = 0;
    const att = (cid: number | null, date: string, items: [string, number, string?][], method: number, barber = rafa, min = 600) => {
      const total = items.reduce((s, i) => s + i[1], 0);
      const id = run('INSERT INTO attendances (client_id, barber_id, date, time_min, subtotal_cents, total_cents, idempotency_key, created_at) VALUES (?,?,?,?,?,?,?,?)',
        cid, barber, date, min, total, total, `ref-${++key}`, T(date)).id;
      for (const [n, v] of items) {
        const pi = prods.findIndex((p) => p[0] === n);
        run('INSERT INTO attendance_items (attendance_id, kind, ref_id, name, qty, unit_price_cents, unit_cost_cents, total_cents, net_cents) VALUES (?,?,?,?,1,?,?,?,?)',
          id, pi >= 0 ? 'product' : 'service', pi >= 0 ? P[pi] : S[n], n, v, pi >= 0 ? prods[pi][3] : 0, v, v);
      }
      const m = one('SELECT name FROM payment_methods WHERE id=?', method)!.name as string;
      run('INSERT INTO payments (attendance_id, method_id, method_name, amount_cents) VALUES (?,?,?,?)', id, method, m, total);
      const who = cid ? (one('SELECT name FROM clients WHERE id=?', cid)!.name as string).split(' ')[0] : 'Avulso';
      run("INSERT INTO cash_entries (date, time_min, kind, origin, category, description, amount_cents, method_name, attendance_id, created_at) VALUES (?,?,'entrada','atendimento','Atendimento',?,?,?,?,?)",
        date, min, `${items.map((i) => i[0]).join(' + ')} - ${who}`, total, m, id, T(date));
      return id;
    };
    /** visitas igualmente espaçadas, terminando em `last` */
    const history = (cid: number, last: string, freq: number, n: number, spent: number) => {
      const each = Math.floor(spent / n / 100) * 100;
      for (let i = n - 1; i >= 0; i--) att(cid, addDays(last, -freq * i), [[i % 3 === 1 ? 'Corte + Barba' : i % 5 === 3 ? 'Barba' : 'Corte', i === 0 ? spent - each * (n - 1) : each]], 1 + (i % 4), i % 6 === 5 ? lucas : rafa, 960);
    };

    // clientes das telas (CRM, recuperação, agenda)
    const joao = client('João Pedro', { phone: '54999789012', photo: 'joao-pedro', birthday: '1998-12-30', source: 'Instagram', insta: 'joaopedro', notes: 'Gosta de degrade baixo. Prefere horário no final da tarde.\nCliente tranquilo e sempre pontual.' });
    const carlos = client('Carlos Eduardo', { notes: 'Degrade alto, sempre finaliza com pomada.\nPrefere horários após as 17h.', phone: '54999123456', photo: 'carlos', source: 'Instagram', birthday: '1998-09-24' });
    run('UPDATE clients SET referred_by_id=? WHERE id=?', carlos, joao);
    history(joao, br('02/09'), 14, 14, 128000);
    const named: [string, string, string, string, number, number, number, string, string?][] = [
      // nome, telefone, foto, última visita, frequência, visitas, gasto, origem, aniversário
      ['Mateus Silva', '54999234567', 'mateus', '06/09', 21, 7, 75000, 'Google'],
      ['Bruno Alves', '54999456789', 'bruno', '07/09', 28, 8, 156000, 'Instagram'],
      ['Lucas Martins', '54999567890', 'lucas', '07/09', 25, 8, 64000, 'Indicação'],
      ['Thiago Rocha', '54999678901', 'thiago', '08/09', 21, 6, 43000, 'Adesivos'],
      ['Felipe Almeida', '54999890123', 'felipe', '09/09', 28, 9, 112000, 'Indicação'],
      ['Gustavo Lima', '54999901234', 'gustavo', '10/09', 21, 8, 69000, 'Instagram'],
      ['Renato Vieira', '54999334567', 'renato', '11/09', 25, 7, 87000, 'Google', '1993-09-28'],
      ['Diego Santos', '54999223456', 'diego', '15/05', 50, 4, 39000, 'Google', '1996-09-25'],
      ['Matheus Costa', '54999905678', 'matheus', '17/08', 21, 8, 98000, 'Instagram'],
      ['Leonardo Souza', '54999112345', 'leonardo', '01/08', 32, 5, 52000, 'Outros'],
      ['Rafael Lima', '54999345678', 'gabriel', '12/09', 30, 4, 28000, 'Instagram'],
    ];
    const ids: Record<string, number> = { 'Carlos Eduardo': carlos, 'João Pedro': joao };
    history(carlos, br('03/09'), 21, 12, 98000);
    for (const [n, phone, photo, last, f, v, spent, source, birthday] of named) {
      ids[n] = client(n, { phone, photo, source, birthday, ref: /Lucas M|Felipe/.test(n) ? carlos : undefined });
      history(ids[n], br(last), f, v, spent);
    }
    // aniversariantes, rankings e club
    const more: [string, string, string, string][] = [
      ['Bruno Almeida', 'bruno', '2000-09-23', '12/09'], ['Lucas Ferreira', 'lucas', '1995-09-23', '05/09'], ['Matheus Rocha', 'matheus', '2003-09-23', '28/08'],
      ['Felipe Lima', 'felipe', '2001-09-27', '15/09'], ['Juliana Costa', 'juliana', '1997-09-04', '20/09'], ['Gabriel Martins', 'gabriel', '1992-09-12', '18/09'],
      ['Ana Paula', 'ana', '1999-09-15', '19/09'], ['Marcos Oliveira', 'marcos', '1990-09-06', '16/09'], ['Paulo Mendes', 'paulo', '1989-09-08', '14/09'],
      ['Ricardo Alves', 'ricardo', '1991-09-10', '13/09'],
    ];
    more.forEach(([n, photo, b, last], i) => {
      ids[n] = client(n, { photo, birthday: b, source: ['Instagram', 'Indicação', 'Google'][i % 3], since: `2022-${String(3 + i % 6).padStart(2, '0')}-12`, ref: i > 5 ? ids['Bruno Almeida'] : undefined });
      history(ids[n], br(last), 21, 3 + (i % 5), (3 + (i % 5)) * 7000);
    });

    // base extra: completa as listas de recuperação e o total de clientes
    let z = 0;
    const FN = ['André', 'Caio', 'Daniel', 'Eduardo', 'Fábio', 'Guilherme', 'Henrique', 'Igor', 'Júlio', 'Kauã', 'Luan', 'Murilo', 'Nicolas', 'Otávio', 'Pedro', 'Rodrigo', 'Samuel', 'Tiago', 'Vinícius', 'William'];
    const LN = ['Barbosa', 'Cardoso', 'Dias', 'Esteves', 'Freitas', 'Garcia', 'Herrmann', 'Klein', 'Lopes', 'Moraes', 'Nunes', 'Oliveira', 'Pires', 'Ramos', 'Schmidt', 'Teixeira', 'Weber'];
    const filler = (o: { source?: string; since?: string; birthday?: string; ref?: number } = {}) => { const n = z++; o = { ...o, source: o.source ?? ['Instagram', 'Indicação', 'Google', 'Adesivos'][n % 4] }; return client(`${FN[n % FN.length]} ${LN[(n * 7) % LN.length]}${n >= 340 ? ' ' + n : ''}`, o); };
    const rec = (count: number, daysLeft: (i: number) => number) => {
      for (let i = 0; i < count; i++) { const c = filler({ since: '2027-03-01' }); const f = 40; history(c, addDays(HOJE, daysLeft(i) - f), f, 2, 9000); }
    };
    rec(10, () => 14); rec(8, (i) => -2 - (i % 5)); rec(9, (i) => -18 - (i % 8)); rec(12, (i) => -33 - i);
    const back = (c: number, date: string, gap: number) => { for (const d of [gap + 28, gap + 14, gap]) att(c, addDays(date, -d), [['Corte', 3500]], 2); att(c, date, [['Corte', 3500]], 2); };
    back(client('Rafael Costa', { photo: 'gabriel' }), '2027-09-20', 42); back(client('Diego Moraes', { photo: 'diego' }), '2027-09-18', 35); back(client('Matheus Lima', { photo: 'matheus' }), '2027-09-16', 28);
    for (let i = 0; i < 28; i++) back(filler({ since: '2027-04-01' }), addDays(HOJE, -4 - (i % 12)), 45);
    // novos cadastros do mês (86) com a origem das telas de Marketing
    const quando = [1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 6, 7, 7, 7, 7, 8, 8, 8, 8, 8];
    const origem = (i: number) => (i < 33 ? 'Instagram' : i < 57 ? 'Indicação' : i < 72 ? 'Google' : i < 80 ? 'Adesivos' : 'Outros');
    const padrinhos: number[] = [];
    for (const [n, q] of [['Bruno Almeida', 12], ['Renato Vieira', 9], ['Diego Santos', 7], ['Lucas Ferreira', 6], ['Carlos Eduardo', 5]] as const) for (let i = 0; i < q; i++) padrinhos.push(ids[n] ?? 0);
    const novos = Array.from({ length: 83 }, (_, i) => filler({ since: addDays('2027-09-01', i % 22), source: origem((i * 37) % 86), ref: padrinhos[i] || undefined }));
    // clientes antigos que voltam este mês (uma visita anterior, sem entrar na recuperação)
    const antigos = Array.from({ length: 128 }, (_, i) => { const c = filler({ since: `2027-${String(quando[(i * 5) % quando.length]).padStart(2, '0')}-10`, source: ['Instagram', 'Instagram', 'Indicação', 'Google', 'Adesivos'][i % 5], birthday: i < 5 ? `1994-09-${String(2 + i * 2).padStart(2, '0')}` : undefined }); att(c, `2027-03-${String(1 + (i % 27)).padStart(2, '0')}`, [['Corte', 4000]], 2); return c; });
    // meses anteriores completam os gráficos anuais
    let turn = 0;
    const METODOS = [2, 2, 2, 2, 2, 1, 1, 3, 3, 4];
    const fill = (dates: string[], total: number, count: number, products = false, who: () => number | null = () => null) => {
      let left = total;
      for (let i = 0; i < count && left > 0; i++) {
        const v = i === count - 1 ? left : Math.min(left, Math.max(1000, Math.round(left / (count - i) / 100) * 100));
        left -= v;
        const name = products && turn % 4 === 0 ? prods[[0, 0, 3, 0, 2, 3, 1][turn % 7]][0] : ['Corte', 'Corte', 'Corte + Barba', 'Corte', 'Barba', 'Corte + Barba', 'Sobrancelha'][turn % 7];
        att(who(), dates[i % dates.length], [[name, v]], METODOS[turn % 10], turn % 5 === 4 ? lucas : rafa, 540 + (turn % 18) * 30);
        turn++;
      }
    };
    const monthSum = (m: string) => one('SELECT COALESCE(SUM(total_cents),0) v, COUNT(*) n FROM attendances WHERE substr(date,1,7)=?', m)!;
    [300000, 480000, 580000, 510000, 600000, 590000, 740000, 714000].forEach((v, i) => { const m = `2027-${String(i + 1).padStart(2, '0')}`; const cur = monthSum(m); fill([3, 6, 10, 13, 17, 20, 24, 27].map((d) => `${m}-${String(d).padStart(2, '0')}`), v - cur.v, Math.max(10, (i === 7 ? 163 : Math.round(v / 4800)) - cur.n), true); });
    [420000, 450000, 500000, 540000, 610000, 600000, 680000, 710000, 760000].forEach((v, i) => fill([`2026-${String(i + 1).padStart(2, '0')}-15`], v, 20));
    // setembro: 181 atendimentos, R$ 8.430,00 (R$ 485,00 hoje)
    const gente = [...novos.slice(0, 20), ...antigos];
    let g = 0;
    const quem = () => gente[g++ % gente.length];
    const sep = monthSum('2027-09'), hoje0 = one('SELECT COALESCE(SUM(total_cents),0) v, COUNT(*) n FROM attendances WHERE date=?', HOJE)!;
    const resto = 843000 - sep.v - (48500 - hoje0.v), restoN = 181 - sep.n - (8 - hoje0.n);
    const shape = [35, 58, 85, 26, 50, 50, 78, 52, 109, 153, 40, 76, 51, 93, 50, 33, 76, 41, 85, 118, 184, 110];
    const soma = shape.reduce((x, y) => x + y, 0);
    let usado = 0, usadoN = 0;
    shape.forEach((w, i) => { const v = i === 21 ? resto - usado : Math.round((resto * w) / soma / 100) * 100; const n = i === 21 ? restoN - usadoN : Math.max(1, Math.round((restoN * w) / soma)); usado += v; usadoN += n; fill([`2027-09-${String(i + 1).padStart(2, '0')}`], v, Math.max(1, n), true, quem); });
    if (hoje0.v < 48500) fill([HOJE], 48500 - hoje0.v, Math.max(1, 8 - hoje0.n), false, quem);
    // completa o total de 312 clientes
    const total = one('SELECT COUNT(*) n FROM clients')!.n as number;
    const meses = [1, 2, 2, 3, 3, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 7, 8, 8, 8, 8, 8];
    for (let i = total; i < 311; i++) filler({ since: `2027-${String(meses[i % meses.length]).padStart(2, '0')}-10` });
    // clientes mais antigos (Rankings)
    for (const [n, d] of [['Marcos Oliveira', '2022-03-12'], ['Paulo Mendes', '2022-05-18'], ['Ricardo Alves', '2022-06-27']] as const) att(ids[n], d, [['Corte', 3500]], 1);
    att(client('André Souza', { photo: 'leonardo', since: '2022-08-14' }), '2022-08-14', [['Corte', 3500]], 1);
    // perfil da imagem "ficha do cliente"
    const silva = run('INSERT INTO clients (name, phone, birthday, instagram, city, source, referral_note, notes, tags, photo, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      'João da Silva', '54999999999', '1998-04-22', 'joaodasilva', 'Ibirubá - RS', 'Indicação', 'Carlos Baia', 'Prefere degradê baixo e costuma vir no final da tarde.', 'Degradê baixo, Máquina 1 na lateral, Final da tarde, Gosta de resenha', '/img/demo/joao-retrato.jpg', T('2026-12-01')).id;
    ['2027-09-02', '2027-08-12', '2027-07-22', '2027-07-01', '2027-06-10', '2027-05-18', '2027-04-26', '2027-04-05', '2027-03-15', '2027-02-22', '2027-02-14', '2027-01-24', '2027-01-03', '2026-12-01'].forEach((d, i) => att(silva, d, [[i % 3 === 0 ? 'Corte + Barba' : 'Corte', i === 0 ? 6500 : i === 3 ? 8200 : i === 5 ? 3000 : 4500]], 2));

    // caixa: saldo inicial de R$ 200,00 e R$ 50,00 de saída hoje
    const antes = one("SELECT COALESCE(SUM(CASE WHEN kind='entrada' THEN amount_cents ELSE -amount_cents END),0) v FROM cash_entries WHERE date < ?", HOJE)!.v as number;
    const saida = (d: string, v: number, t: string) => run("INSERT INTO cash_entries (date, time_min, kind, origin, category, description, amount_cents, method_name, created_at) VALUES (?,600,'saida','manual','Exemplo',?,?,'Dinheiro',?)", d, t, v, T(d));
    saida('2027-09-22', antes - 20000, 'Retirada (exemplo)'); saida(HOJE, 5000, 'Material de limpeza');
    // agenda de hoje
    const appt = (name: string, hm: string, service: string, status: string, date = HOJE) => {
      const [h, m] = hm.split(':').map(Number), s = h * 60 + m, d = service === 'Barba' ? 30 : 45;
      const price = one('SELECT price_cents p FROM services WHERE id=?', S[service])!.p as number;
      const id = run('INSERT INTO appointments (client_id, barber_id, date, start_min, end_min, status, token, guest_name, price_cents, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
        ids[name], rafa, date, s, s + d, status, newToken(18), name, price, T(date), T(date)).id;
      run('INSERT INTO appointment_services VALUES (?,?,?,?,?)', id, S[service], service, price, d);
    };
    for (const [n, h, s, st] of [['Carlos Eduardo', '08:00', 'Corte', 'confirmado'], ['Mateus Silva', '08:45', 'Corte + Barba', 'confirmado'], ['Rafael Lima', '09:30', 'Corte', 'confirmado'],
      ['Bruno Alves', '10:15', 'Barba', 'confirmado'], ['Lucas Martins', '11:00', 'Corte + Barba', 'confirmado'], ['Thiago Rocha', '13:30', 'Corte', 'confirmado'],
      ['João Pedro', '14:15', 'Corte + Barba', 'em_andamento'], ['Gustavo Lima', '15:00', 'Corte', 'confirmado'], ['Matheus Costa', '16:15', 'Corte', 'agendado'],
      ['Felipe Almeida', '17:00', 'Barba', 'agendado'], ['Diego Santos', '17:45', 'Corte + Barba', 'agendado'], ['Renato Vieira', '18:30', 'Corte', 'agendado']]) appt(n, h, s, st);
    appt('João Pedro', '16:15', 'Corte + Barba', 'agendado', '2027-09-24');
    appt('Carlos Eduardo', '10:15', 'Corte', 'agendado', '2027-09-24');

    // Molinari's Club: saldo exibido nas telas
    const pts = (c: number, p: number, kind: string, d: string, date: string) => run('INSERT INTO club_ledger (client_id, points, kind, description, created_at) VALUES (?,?,?,?,?)', c, p, kind, d, T(date));
    for (const [n, earned, bal] of [['Carlos Eduardo', 17, 7], ['Lucas Ferreira', 8, 4], ['Matheus Rocha', 2, 2], ['Diego Santos', 9, 8], ['Felipe Lima', 21, 11], ['João Pedro', 18, 8]] as const) {
      pts(ids[n], earned, 'ganho', 'Visitas', '2027-08-01');
      if (earned > bal) pts(ids[n], -(earned - bal), 'resgate', 'Corte gratuito', '2027-07-20');
    }
    for (const [n, what, d] of [['Ana Paula', 'Corte gratuito', '2027-09-20'], ['Bruno Almeida', '1 Pomada Matte', '2027-09-18'], ['Renato Vieira', 'Desconto de 15%', '2027-09-16'], ['Juliana Costa', 'Brinde de aniversário', '2027-09-14'], ['Gabriel Martins', 'Corte + Barba gratuito', '2027-09-12']]) { pts(ids[n], 11, 'ganho', 'Visitas', '2027-06-01'); pts(ids[n], -10, 'resgate', what, d); }
    antigos.slice(0, 75).forEach((c, i) => pts(c, 1 + (i % 9), 'ganho', 'Visitas', '2027-05-01'));

    // contatos registrados
    for (const [n, kind, at, rep] of [['Mateus Silva', 'recuperacao', '2027-09-19T13:23', 1], ['Bruno Alves', 'recuperacao', '2027-09-18T19:41', 0], ['Lucas Martins', 'lembrete', '2027-09-17T17:12', 1],
      ['Thiago Rocha', 'recuperacao', '2027-09-15T14:08', 0], ['Carlos Eduardo', 'confirmacao', '2027-09-23T17:32', 1], ['Juliana Costa', 'confirmacao', '2027-09-23T16:15', 1],
      ['Lucas Ferreira', 'lembrete', '2027-09-23T14:48', 1], ['Matheus Rocha', 'pos', '2027-09-23T13:21', 0], ['Diego Santos', 'recuperacao', '2027-09-23T12:54', 1], ['Ana Paula', 'lembrete', '2027-09-23T12:12', 0]] as const)
      run('INSERT INTO contacts (client_id, kind, body, created_at, replied) VALUES (?,?,?,?,?)', ids[n], kind, ({ confirmacao: 'Seu horário está confirmado. Te esperamos!', lembrete: 'Passando para lembrar do seu horário.', recuperacao: 'Faz um tempo que não te vejo por aqui.', pos: 'Valeu pelo corte, curtiu o resultado?' } as Record<string, string>)[kind], `${at}:00.000Z`, rep);

    run("INSERT INTO campaigns (name, channel, start_date, cost_cents) VALUES ('Adesivos e cartões','Adesivos','2027-07-01',15000)");
    run("INSERT INTO campaigns (name, channel, start_date, cost_cents) VALUES ('Google Meu Negócio','Google','2027-06-01',0)");
    run("INSERT INTO campaigns (name, channel, start_date, cost_cents) VALUES ('Instagram','Instagram','2027-05-01',20000)");

    const user = (name: string, login: string, role: string, photo: string, barber: number | null = null, clientId: number | null = null) =>
      run('INSERT INTO users (name, login, password_hash, role, photo, barber_id, client_id, created_at) VALUES (?,?,?,?,?,?,?,?)', name, login, hashPassword(newToken(18)), role, photo, barber, clientId, T('2027-01-01'));
    user('Rafa Molinari', 'rafa@exemplo.test', 'admin', '/img/demo/rafa-molinari.jpg');
    user('Lucas Silva', 'lucas@exemplo.test', 'manager', '/img/demo/lucas-b.jpg');
    user('João Pedro', 'joao@exemplo.test', 'barber', '/img/demo/joao.jpg', lucas);
    user('Ana Clara', 'ana@exemplo.test', 'reception', '/img/demo/ana.jpg');
    user('João Silva', '54999789012', 'client', '', null, joao);
    // produtos vendidos exibidos na coluna "Vendas"
    prods.forEach((p, i) => {
      const sold = one("SELECT COALESCE(SUM(qty),0) n FROM attendance_items WHERE kind='product' AND ref_id=?", P[i])!.n as number;
      if (p[5] > sold) { const id = att(null, '2027-04-10', [[p[0], 0]], 1); run('UPDATE attendance_items SET qty=? WHERE attendance_id=?', p[5] - sold, id); }
    });
    for (const t of all("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('barbers','clients','services','products','appointments','attendances','campaigns')")) run(`UPDATE ${t.name} SET is_demo = 1`);
  });
}
