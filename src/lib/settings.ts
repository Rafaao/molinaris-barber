import { one, run } from './db.ts';

export const DEFAULTS = {
  shop: {
    name: "Molinari's Barber", phone: '', email: '', address: '', city: 'Ibirubá - RS', instagram: '', logo: '',
    slogan: 'Corte. Estilo. Experiência.',
  },
  booking: {
    slotStep: 15, minAdvanceMin: 60, maxAdvanceDays: 60, cancelLimitHours: 3, rescheduleLimitHours: 3, maxUpcoming: 3,
  },
  recovery: { minVisits: 2, soonDays: 7, lateDays: 7, lostDays: 90 },
  stock: { defaultMin: 5 },
  finance: { goalRevenue: 0, goalAttendances: 0, goalProducts: 0 },
  club: { enabled: true, mode: 'visit' as 'visit' | 'spend', pointsPerVisit: 1, pointsPerReal: 1, minSpendCents: 0, productsCount: false, unit: 'cortes' },
  birthday: { discount: true, discountText: 'desconto especial', gift: false, giftText: 'um brinde', service: false, serviceText: 'um serviço gratuito', custom: false, customText: '' },
  notifications: { stock: true, birthdays: true, recovery: true },
  public: {
    showcase: ['Produtos de qualidade', 'Reserva pelo WhatsApp', 'Retirada na barbearia'],
  },
  meta: { lastBackup: '' },
};
export type Settings = typeof DEFAULTS;

export function getSetting<K extends keyof Settings>(key: K): Settings[K] {
  const row = one<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  const def = DEFAULTS[key] as Record<string, unknown>;
  return (row ? { ...def, ...JSON.parse(row.value) } : { ...def }) as Settings[K];
}
export function setSetting<K extends keyof Settings>(key: K, value: Partial<Settings[K]>) {
  run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key, JSON.stringify({ ...getSetting(key), ...value }));
}
