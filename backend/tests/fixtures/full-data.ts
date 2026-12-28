import { APP_DATA_VERSION, type AppData, parseAppData } from '../../src/features/data/app-data';

const brl = (cents: number) => ({ cents, currency: 'BRL' });
const eur = (cents: number) => ({ cents, currency: 'EUR' });

// Dados com um pouco de tudo que o app guarda, para conferir idas e voltas (planilha, backup)
export function fullData(): AppData {
  return parseAppData({
    version: APP_DATA_VERSION,
    settings: {
      displayCurrency: 'EUR',
      foreignCurrency: 'EUR',
      feePercent: 1.15,
      lastBackupAt: '2026-12-20',
    },
    transactions: [
      {
        id: 't1',
        kind: 'income',
        amount: brl(980000),
        date: '2026-12-05',
        description: 'Salário & bônus',
        category: 'salary',
      },
      { id: 't2', kind: 'expense', amount: brl(12345), date: '2026-12-08', category: 'food' },
      {
        id: 't3',
        kind: 'saving',
        amount: brl(900000),
        date: '2026-03-06',
        goalId: 'trip',
        external: true,
      },
      { id: 't4', kind: 'saving', amount: eur(30050), date: '2026-08-06', goalId: 'car' },
      { id: 't5', kind: 'withdrawal', amount: brl(5000), date: '2026-11-20', goalId: 'free-2' },
      { id: 't6', kind: 'saving', amount: brl(100), date: '2026-01-31' },
      {
        id: 't7',
        kind: 'expense',
        amount: brl(11990),
        date: '2026-11-30',
        description: 'Internet',
        category: 'bills',
        sourceKey: 'recurring:r1:2026-11',
      },
    ],
    installmentPurchases: [
      {
        id: 'p1',
        amount: brl(480000),
        count: 8,
        firstDate: '2026-09-15',
        description: 'Notebook',
        category: 'other',
      },
    ],
    plannedEntries: [
      {
        id: 'e1',
        kind: 'income',
        amount: brl(20000),
        dueDate: '2027-01-07',
        description: 'Freela',
        category: 'freelance',
      },
    ],
    recurringItems: [
      {
        id: 'r1',
        kind: 'expense',
        amount: brl(11990),
        description: 'Internet',
        category: 'bills',
        dayOfMonth: 31,
        startMonth: '2026-11',
        endMonth: '2027-01',
      },
      { id: 'r2', kind: 'income', amount: brl(980000), dayOfMonth: 5, startMonth: '2027-01' },
    ],
    recurringOverrides: {
      'recurring:r1:2026-12': { postponedTo: '2027-01-03' },
      'recurring:r2:2027-01': { skipped: true },
    },
    goals: [
      { id: 'trip', type: 'trip', yield: { kind: 'cdi', percent: 102.5 } },
      {
        id: 'car',
        type: 'car',
        plan: {
          value: brl(8000000),
          payment: { kind: 'down', percent: 20 },
          extraCosts: [{ id: 'x1', name: 'Documentação', amount: brl(150000) }],
          reserve: { kind: 'percent', percent: 7.5 },
          deadline: '2027-12',
          confirmed: true,
        },
        yield: { kind: 'annual', percent: 12 },
        settled: { date: '2026-12-01', earned: [eur(-120), brl(3000)] },
      },
      // Duas metas livres com o mesmo nome: só o id diz qual é qual
      { id: 'free-1', type: 'other', name: 'Reserva', plan: { confirmed: false } },
      {
        id: 'free-2',
        type: 'other',
        name: 'Reserva',
        plan: { reserve: { kind: 'fixed', amount: brl(99) }, confirmed: false },
        settled: { date: '2026-12-02', earned: [] },
      },
    ],
    mainGoalId: 'car',
    trip: {
      destination: 'Bragança',
      months: 6,
      departureMonth: '2027-02',
      reserve: { kind: 'fixed', amount: eur(100000) },
      confirmed: true,
      startedAt: '2027-02-01',
      monthlyCosts: [
        {
          id: 'm1',
          name: 'Aluguel',
          versions: [
            { fromMonth: 1, amount: eur(45000) },
            { fromMonth: 4, amount: eur(50000) },
          ],
          startMonth: 1,
          endMonth: 5,
        },
        {
          id: 'm2',
          name: 'Mercado',
          versions: [{ fromMonth: 2, amount: eur(25000) }],
          startMonth: 2,
        },
      ],
      oneOffCosts: [{ id: 'o1', name: 'Passagem', amount: eur(70000) }],
    },
  });
}
