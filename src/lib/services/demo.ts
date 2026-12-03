// DADOS DE DEMONSTRAÇÃO (nomes e valores tirados das imagens de referência). Nada aqui é real.
import { all, one, run, tx, UserError } from '../db.ts';
import { addDays, stamp, today, weekday } from '../format.ts';
import { createAppointment } from './booking.ts';
import { saveClient } from './clients.ts';
import { checkout } from './sales.ts';
import { setSetting } from '../settings.ts';

export const hasDemo = () => !!one('SELECT 1 FROM clients WHERE is_demo = 1 UNION SELECT 1 FROM services WHERE is_demo = 1 LIMIT 1');

export function seedDemo() {
  if (one('SELECT 1 FROM clients LIMIT 1') || one('SELECT 1 FROM services LIMIT 1'))
    throw new UserError('Os dados de demonstração só podem ser carregados em um sistema ainda sem clientes e serviços.');
  const now = today();
  let seed = 7;
  const rnd = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
  tx(() => {
    setSetting('shop', { phone: '54999999999', email: 'contato@exemplo.com', address: 'Rua Exemplo, 123', city: 'Ibirubá - RS', instagram: 'molinarisbarber' });
    setSetting('booking', { slotStep: 45 });
    setSetting('finance', { goalRevenue: 1000000, goalAttendances: 220, goalProducts: 200000 });
    const barber = (name: string, photo: string, sort: number) =>
      run('INSERT INTO barbers (name, phone, photo, sort) VALUES (?,?,?,?)', name, '54999999999', photo, sort).id;
    const rafa = barber('Rafa', '/img/demo/rafa.jpg', 1);
    const lucas = barber('Lucas', '/img/demo/lucas-b.jpg', 2);

    const svc = (n: string, d: string, cat: string, price: number, min: number, img: string, sort: number) =>
      run('INSERT INTO services (name, description, category, price_cents, duration_min, image, sort) VALUES (?,?,?,?,?,?,?)', n, d, cat, price, min, img, sort).id;
    const S = {
      corte: svc('Corte', 'Estilo e personalidade em cada detalhe.', 'Corte', 4500, 45, '/img/serv-corte.jpg', 1),
      barba: svc('Barba', 'Cuidado e acabamento com precisão.', 'Barba', 3000, 30, '/img/serv-barba.jpg', 2),
      combo: svc('Corte + Barba', 'Visual completo para você sair no estilo.', 'Combo', 6500, 60, '/img/serv-combo.jpg', 3),
      sobr: svc('Sobrancelha', 'Acabamento que faz diferença.', 'Acabamento', 2000, 15, '', 4),
    };

    const prod = (n: string, cat: string, cost: number, price: number, qty: number, img: string, desc: string, pub: number, features = '', featured = 0) => {
      const id = run('INSERT INTO products (name, category, cost_cents, price_cents, qty, image, description, show_public, features, featured, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
        n, cat, cost, price, 500, img, desc, pub, features, featured, stamp()).id;
      return { id, qty };
    };
    const P = [
      prod('Pomada Matte', 'Cabelo', 1800, 3990, 3, '/img/prod-pomada.jpg', 'Fixação forte e efeito seco.', 1, 'Fixação forte\nEfeito seco', 1),
      prod('Shampoo', 'Cabelo', 1000, 4990, 15, '/img/prod-shampoo.jpg', 'Limpeza profunda e refrescante.', 1),
      prod('Óleo para Barba', 'Barba', 1400, 5990, 5, '/img/prod-oleo.jpg', 'Hidratação e brilho para sua barba.', 1),
      prod('Pomada Brilho', 'Cabelo', 1600, 5500, 8, '/img/demo/pomada-brilho.jpg', 'Brilho e fixação média.', 1),
      prod('Condicionador', 'Cabelo', 1200, 3500, 3, '/img/demo/condicionador.jpg', 'Maciez no dia a dia.', 1),
      prod('Balm para Barba', 'Barba', 1500, 5500, 20, '/img/demo/balm.jpg', 'Alinha e hidrata a barba.', 1),
      prod('Gel Fixador', 'Cabelo', 900, 3500, 0, '/img/demo/gel.jpg', 'Fixação duradoura.', 1),
      prod('Pente de Madeira', 'Acessórios', 500, 2000, 25, '/img/demo/pente.jpg', 'Pente de madeira.', 1),
      prod('Escova de Barba', 'Acessórios', 800, 3000, 18, '/img/demo/escova.jpg', 'Escova para barba.', 1),
    ];

    const camp = run("INSERT INTO campaigns (name, channel, start_date, cost_cents, notes) VALUES ('Cartões na região','Adesivos',?,15000,'Campanha de demonstração')", addDays(now, -90)).id;

    // [nome, telefone, foto, frequência, dias desde a última visita, nº de visitas, origem, indicado por, dias até o aniversário]
    const people: [string, string, string, number, number, number, string, string, number][] = [
      ['Carlos Eduardo', '54999123456', 'carlos', 21, 20, 12, 'Instagram', '', 1],
      ['João da Silva', '54999990001', 'joao-retrato', 21, 15, 14, 'Indicação', 'Carlos Eduardo', 0],
      ['Mateus Silva', '54999234567', 'mateus', 30, 41, 7, 'Google', '', 40],
      ['Bruno Alves', '54999456789', 'bruno', 14, 7, 16, 'Instagram', 'Carlos Eduardo', 0],
      ['Lucas Martins', '54999567890', 'lucas', 25, 30, 8, 'Indicação', 'Carlos Eduardo', 4],
      ['Thiago Rocha', '54999678901', 'thiago', 30, 52, 6, 'Adesivos', '', 90],
      ['Felipe Almeida', '54999890123', 'felipe', 28, 14, 9, 'Indicação', 'Bruno Alves', 5],
      ['Gustavo Lima', '54999901234', 'gustavo', 21, 42, 8, 'Instagram', '', 130],
      ['Renato Vieira', '54999334567', 'renato', 25, 12, 7, 'Passou na frente', '', 6],
      ['Diego Santos', '54999223456', 'diego', 50, 120, 4, 'Google', '', 200],
      ['Matheus Costa', '54999905678', 'matheus', 21, 6, 6, 'Instagram', '', 20],
      ['Leonardo Souza', '54999112345', 'leonardo', 32, 44, 5, 'Outros', '', 2],
      ['Juliana Costa', '54999000111', 'juliana', 28, 0, 6, 'Instagram', '', 12],
      ['Gabriel Martins', '54999000222', 'gabriel', 21, 10, 5, 'Google', '', 60],
      ['Marcos Oliveira', '54999000333', 'marcos', 30, 0, 9, 'Passou na frente', '', 75],
      ['Paulo Mendes', '54999000444', 'paulo', 35, 1, 1, 'Instagram', 'Juliana Costa', 150],
      ['Ricardo Alves', '54999000555', 'ricardo', 21, 21, 1, 'Adesivos', '', 250],
    ];
    const ids = new Map<string, number>();
    for (const [name, phone, photo, freq, since, visits, source, ref, bday] of people) {
      const b = addDays(now, bday);
      const birthday = `${1988 + rnd(15)}-${b.slice(5) === '02-29' ? '02-28' : b.slice(5)}`;
      const id = saveClient({ name, phone, birthday, source, city: 'Ibirubá - RS', instagram: name.toLowerCase().normalize('NFD').replace(/[^a-z]/g, ''),
        referred_by_id: ids.get(ref) ?? null, campaign_id: source === 'Adesivos' ? camp : null,
        notes: rnd(2) ? 'Prefere degradê baixo e costuma vir no final da tarde.' : '', tags: rnd(2) ? 'Degradê baixo, Final da tarde' : '' });
      ids.set(name, id);
      run('UPDATE clients SET photo = ?, created_at = ? WHERE id = ?', `/img/demo/${photo}.jpg`, addDays(now, -(since + freq * (visits - 1))) + 'T12:00:00.000Z', id);
      for (let v = visits - 1; v >= 0; v--) {
        const date = addDays(now, -(since + freq * v));
        const pick = [S.corte, S.corte, S.combo, S.barba][rnd(4)];
        const price = one('SELECT price_cents p FROM services WHERE id=?', pick)!.p as number;
        const pr = rnd(4) === 0 ? P[rnd(3)] : null;
        const total = price + (pr ? one('SELECT price_cents p FROM products WHERE id=?', pr.id)!.p : 0);
        checkout({ key: `demo-${id}-${v}`, clientId: id, barberId: rnd(3) ? rafa : lucas, date, services: [{ id: pick, qty: 1 }],
          products: pr ? [{ id: pr.id, qty: 1 }] : [], discount: { type: 'value', amount: 0 }, payments: [{ methodId: 1 + rnd(4), amount: total }] });
      }
    }
    for (const p of P) run('UPDATE products SET qty = ? WHERE id = ?', p.qty, p.id);

    const list = [...ids];
    let k = 0;
    const times = [480, 540, 615, 690, 810, 855, 930, 975, 1035, 1110];
    for (let d = 0; d <= 5; d++) {
      const date = addDays(now, d);
      if (weekday(date) === 0) continue;
      for (let n = 0; n < (d === 0 ? 8 : 3); n++) {
        const [name, id] = list[k++ % list.length];
        createAppointment({ clientId: id, guestName: name, barberId: rafa, date, start: times[d === 0 ? n : n * 3 + 1],
          serviceIds: [name === 'João da Silva' ? S.combo : [S.corte, S.barba][rnd(2)]], status: d === 0 && n < 5 ? 'confirmado' : 'agendado', force: true });
      }
    }
    createAppointment({ clientId: ids.get('João da Silva')!, guestName: 'João da Silva', barberId: lucas, date: addDays(now, 2), start: 975, serviceIds: [S.combo], force: true });

    for (const t of ['barbers', 'campaigns', 'clients', 'services', 'products', 'appointments', 'attendances', 'cash_entries', 'stock_movements', 'club_ledger', 'contacts'])
      run(`UPDATE ${t} SET is_demo = 1`);
  });
}

/** Remove os dados de demonstração. Cadastros que já foram usados por registros reais são apenas desativados. */
export function clearDemo(): { kept: number } {
  let kept = 0;
  tx(() => {
    for (const t of ['club_ledger', 'contacts', 'cash_entries', 'stock_movements']) run(`DELETE FROM ${t} WHERE is_demo = 1`);
    // lançamentos gerados depois a partir de atendimentos de demonstração
    for (const t of ['club_ledger', 'cash_entries', 'stock_movements']) run(`DELETE FROM ${t} WHERE attendance_id IN (SELECT id FROM attendances WHERE is_demo = 1)`);
    run('DELETE FROM attendances WHERE is_demo = 1');
    run('DELETE FROM appointments WHERE is_demo = 1 AND id NOT IN (SELECT appointment_id FROM attendances WHERE appointment_id IS NOT NULL)');
    run('UPDATE clients SET referred_by_id = NULL WHERE referred_by_id IN (SELECT id FROM clients WHERE is_demo = 1)');
    for (const t of ['clients', 'products', 'services', 'barbers', 'campaigns']) {
      for (const r of all(`SELECT id FROM ${t} WHERE is_demo = 1`)) {
        try {
          run(`DELETE FROM ${t} WHERE id = ?`, r.id);
        } catch {
          kept++;
          if (t !== 'campaigns') run(`UPDATE ${t} SET active = 0, is_demo = 0 WHERE id = ?`, r.id);
        }
      }
    }
  });
  return { kept };
}
