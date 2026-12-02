// Dados como a primeira versão do app salvava: sem meta e sem plano de bem
export const dataFromVersion1 = {
  version: 1,
  settings: { displayCurrency: 'EUR', feePercent: 2 },
  transactions: [
    {
      id: 't1',
      kind: 'saving',
      amount: { cents: 50000, currency: 'BRL' },
      date: '2026-12-01',
      description: 'Guardado',
    },
  ],
  plannedEntries: [],
  recurringItems: [],
  recurringOverrides: {},
  trip: {
    months: 8,
    monthlyCosts: [
      {
        id: 'c1',
        name: 'Aluguel',
        startMonth: 1,
        versions: [{ fromMonth: 1, amount: { cents: 45000, currency: 'EUR' } }],
      },
    ],
    oneOffCosts: [{ id: 'o1', name: 'Passagem', amount: { cents: 80000, currency: 'EUR' } }],
    reserve: { kind: 'percent', percent: 10 },
  },
};
