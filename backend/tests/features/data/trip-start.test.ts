import { beforeEach, describe, expect, it } from 'vitest';
import { type AppData, emptyAppData, parseAppData } from '../../../src/features/data/app-data';
import {
  isOpenGoal,
  reviewTripStart,
  startTrip,
  tripProgress,
  tripStartDue,
} from '../../../src/features/data/trip-start';
import { createRecurringItem } from '../../../src/features/dues/recurring-item';
import { goalBalance } from '../../../src/features/goal/goal-balance';
import { createGoalYield } from '../../../src/features/goal/goal-yield';
import { availableBalance } from '../../../src/features/ledger/month-summary';
import { createTransaction } from '../../../src/features/ledger/transaction';
import { changeCostFrom, createTripCost } from '../../../src/features/trip/trip-plan';
import { money } from '../../../src/shared/money';

const TODAY = '2027-02-01';
const brl = (cents: number) => money(cents, 'BRL');
const eur = (cents: number) => money(cents, 'EUR');

let count = 0;
const newId = () => `new-${++count}`;
beforeEach(() => {
  count = 0;
});

const recurring = (id: string, kind: 'income' | 'expense', startMonth: string, endMonth?: string) =>
  createRecurringItem({
    id,
    kind,
    amount: brl(10000),
    description: id,
    dayOfMonth: 5,
    startMonth,
    endMonth,
  });

const rent = changeCostFrom(
  createTripCost({ id: 'rent', name: 'Aluguel', amount: eur(45000) }),
  3,
  eur(50000),
);

// 4 meses em Bragança a partir de fevereiro de 2027
const data = (): AppData => ({
  ...emptyAppData(),
  goals: [{ id: 'trip', type: 'trip' }],
  transactions: [
    createTransaction({
      id: 's1',
      kind: 'saving',
      amount: brl(500000),
      date: '2026-12-01',
      goalId: 'trip',
    }),
    createTransaction({
      id: 's2',
      kind: 'saving',
      amount: eur(30000),
      date: '2026-12-01',
      goalId: 'trip',
    }),
  ],
  recurringItems: [
    recurring('home-rent', 'expense', '2026-01'),
    recurring('course', 'expense', '2026-01', '2026-12'),
    recurring('phone-abroad', 'expense', '2027-02'),
    recurring('salary', 'income', '2026-01'),
    recurring('scholarship', 'income', '2027-03'),
  ],
  trip: {
    ...emptyAppData().trip,
    months: 4,
    departureMonth: '2027-02',
    monthlyCosts: [
      rent,
      createTripCost({
        id: 'gym',
        name: 'Academia',
        amount: eur(3000),
        startMonth: 2,
        endMonth: 9,
      }),
    ],
    oneOffCosts: [
      { id: 'ticket', name: 'Passagem', amount: eur(70000) },
      { id: 'insurance', name: 'Seguro', amount: eur(18000) },
    ],
  },
});

const everything = {
  keptIncomeIds: ['salary', 'scholarship'],
  oneOffIds: ['ticket', 'insurance'],
};

describe('reviewing the start of the trip', () => {
  it('shows what goes back to the month, what ends and what begins', () => {
    const review = reviewTripStart(data(), TODAY)!;

    expect(review.fund).toEqual({ BRL: 500000, EUR: 30000 });
    expect(review.endingBills.map((item) => item.id)).toEqual(['home-rent']);
    expect(review.incomes.map((item) => item.id)).toEqual(['salary', 'scholarship']);
    // Um trecho por valor, só dentro dos 4 meses da estadia
    expect(review.newBills).toEqual([
      { name: 'Aluguel', amount: eur(45000), startMonth: '2027-02', endMonth: '2027-03' },
      { name: 'Aluguel', amount: eur(50000), startMonth: '2027-04', endMonth: '2027-05' },
      { name: 'Academia', amount: eur(3000), startMonth: '2027-03', endMonth: '2027-05' },
    ]);
  });

  it('has nothing to review without a trip, without a month or after it started', () => {
    expect(reviewTripStart({ ...data(), goals: [] }, TODAY)).toBeUndefined();
    const { departureMonth: _none, ...undated } = data().trip;
    expect(reviewTripStart({ ...data(), trip: undated }, TODAY)).toBeUndefined();
    const started = startTrip(data(), everything, TODAY, newId);
    expect(reviewTripStart(started, TODAY)).toBeUndefined();
    expect(() => startTrip(started, everything, TODAY, newId)).toThrow('mês da ida');
  });
});

describe('starting the trip', () => {
  it('empties the fund into the balance of the month', () => {
    const before = data();
    const after = startTrip(before, { ...everything, oneOffIds: [] }, TODAY, newId);

    expect(goalBalance(after.goals[0], after.transactions, TODAY).balance).toEqual({});
    expect(availableBalance(before.transactions)).toEqual({ BRL: -500000, EUR: -30000 });
    expect(availableBalance(after.transactions)).toEqual({});
  });

  it('gives back what was earned too, and the fund stops earning', () => {
    const start = data();
    const withYield: AppData = {
      ...start,
      goals: [{ id: 'trip', type: 'trip', yield: createGoalYield('annual', 12) }],
    };
    const after = startTrip(withYield, everything, TODAY, newId);

    const withdrawn = after.transactions.find(
      (item) => item.kind === 'withdrawal' && item.amount.currency === 'BRL',
    );
    expect(withdrawn!.amount.cents).toBeGreaterThan(500000);
    expect(after.goals[0].yield).toBeUndefined();
    expect(goalBalance(after.goals[0], after.transactions, '2030-01-01').balance).toEqual({});
  });

  it('ends the bills from home and begins the ones of the trip', () => {
    const after = startTrip(data(), everything, TODAY, newId);
    const months = after.recurringItems.map((item) => [
      item.description,
      item.startMonth,
      item.endMonth,
    ]);

    expect(months).toEqual([
      ['home-rent', '2026-01', '2027-01'],
      ['course', '2026-01', '2026-12'],
      ['phone-abroad', '2027-02', undefined],
      ['salary', '2026-01', undefined],
      ['scholarship', '2027-03', undefined],
      ['Aluguel', '2027-02', '2027-03'],
      ['Aluguel', '2027-04', '2027-05'],
      ['Academia', '2027-03', '2027-05'],
    ]);
  });

  it('ends only the incomes that were not kept', () => {
    const after = startTrip(data(), { keptIncomeIds: [], oneOffIds: [] }, TODAY, newId);
    const incomes = after.recurringItems.filter((item) => item.kind === 'income');
    expect(incomes.map((item) => [item.id, item.endMonth])).toEqual([['salary', '2027-01']]);
  });

  it('launches only the chosen one-off costs', () => {
    const after = startTrip(data(), { ...everything, oneOffIds: ['insurance'] }, TODAY, newId);
    const expenses = after.transactions.filter((item) => item.kind === 'expense');
    expect(expenses.map((item) => [item.description, item.date, item.amount])).toEqual([
      ['Seguro', TODAY, eur(18000)],
    ]);
  });

  it('keeps the installments and survives a backup', () => {
    const after = startTrip(data(), everything, TODAY, newId);
    expect(after.trip.startedAt).toBe(TODAY);
    expect(parseAppData(JSON.parse(JSON.stringify(after)))).toEqual(after);
  });
});

describe('the trip along the months', () => {
  it('is due from the departure month on, until it starts', () => {
    expect(tripStartDue(data(), '2027-01')).toBe(false);
    expect(tripStartDue(data(), '2027-02')).toBe(true);
    expect(tripStartDue(data(), '2027-04')).toBe(true);
    expect(tripStartDue({ ...data(), goals: [] }, '2027-02')).toBe(false);
    expect(tripStartDue(startTrip(data(), everything, TODAY, newId), '2027-02')).toBe(false);
  });

  it('tells the month of the stay', () => {
    const { trip } = startTrip(data(), everything, TODAY, newId);
    expect(tripProgress(data().trip, '2027-02')).toBeUndefined();
    expect(tripProgress(trip, '2027-01')).toEqual({ stage: 'upcoming', month: 0, months: 4 });
    expect(tripProgress(trip, '2027-02')).toEqual({ stage: 'ongoing', month: 1, months: 4 });
    expect(tripProgress(trip, '2027-05')).toEqual({ stage: 'ongoing', month: 4, months: 4 });
    expect(tripProgress(trip, '2027-06')).toEqual({ stage: 'finished', month: 4, months: 4 });
  });

  it('closes the fund of a started trip only', () => {
    const { trip, goals } = startTrip(data(), everything, TODAY, newId);
    expect(isOpenGoal(goals[0], data().trip)).toBe(true);
    expect(isOpenGoal(goals[0], trip)).toBe(false);
  });
});
