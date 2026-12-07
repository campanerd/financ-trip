import { describe, expect, it } from 'vitest';
import {
  createInstallmentPurchase,
  installmentAmounts,
  installmentOf,
  installmentTransactions,
  lastInstallmentMonth,
  parseInstallmentPurchase,
  withInstallments,
} from '../../../src/features/ledger/installment-purchase';
import { createTransaction } from '../../../src/features/ledger/transaction';
import { DomainError } from '../../../src/shared/domain-error';
import { money } from '../../../src/shared/money';

const fridge = createInstallmentPurchase({
  id: 'fridge',
  amount: money(120000, 'BRL'),
  count: 6,
  firstDate: '2026-12-15',
  description: 'Geladeira',
  category: 'housing',
});

describe('installment purchase', () => {
  it('keeps the total, the number of installments and the date of the first one', () => {
    expect(fridge).toEqual({
      id: 'fridge',
      amount: money(120000, 'BRL'),
      count: 6,
      firstDate: '2026-12-15',
      description: 'Geladeira',
      category: 'housing',
    });
  });

  it('uses the category, or "Compra parcelada", when there is no description', () => {
    const base = { id: 'a', amount: money(1000, 'BRL'), count: 2, firstDate: '2026-12-01' };

    expect(createInstallmentPurchase({ ...base, category: 'leisure' }).description).toBe('Lazer');
    expect(createInstallmentPurchase(base).description).toBe('Compra parcelada');
  });

  it('rejects what does not make a purchase in installments', () => {
    const base = { id: 'a', amount: money(1000, 'BRL'), count: 2, firstDate: '2026-12-01' };

    expect(() => createInstallmentPurchase({ ...base, id: '' })).toThrow(DomainError);
    expect(() => createInstallmentPurchase({ ...base, amount: money(0, 'BRL') })).toThrow(
      DomainError,
    );
    expect(() => createInstallmentPurchase({ ...base, count: 1 })).toThrow(DomainError);
    expect(() => createInstallmentPurchase({ ...base, count: 49 })).toThrow(DomainError);
    expect(() => createInstallmentPurchase({ ...base, count: 2.5 })).toThrow(DomainError);
    expect(() => createInstallmentPurchase({ ...base, amount: money(3, 'BRL'), count: 4 })).toThrow(
      DomainError,
    );
    expect(() => createInstallmentPurchase({ ...base, firstDate: '2026-02-30' })).toThrow(
      DomainError,
    );
    expect(() => createInstallmentPurchase({ ...base, category: 'salary' })).toThrow(DomainError);
  });

  it('accepts 48 installments at most', () => {
    expect(
      createInstallmentPurchase({
        id: 'car',
        amount: money(4800000, 'BRL'),
        count: 48,
        firstDate: '2026-12-01',
      }).count,
    ).toBe(48);
  });

  it('is read back from what was saved, and rejects broken data', () => {
    expect(parseInstallmentPurchase(JSON.parse(JSON.stringify(fridge)))).toEqual(fridge);
    expect(() => parseInstallmentPurchase({ ...fridge, count: '6' })).toThrow(DomainError);
    expect(() => parseInstallmentPurchase('geladeira')).toThrow(DomainError);
  });

  it('knows the month of the last installment', () => {
    expect(lastInstallmentMonth(fridge)).toBe('2027-05');
  });
});

describe('installment amounts', () => {
  it('splits an exact total in equal installments', () => {
    expect(installmentAmounts(120000, 6)).toEqual([20000, 20000, 20000, 20000, 20000, 20000]);
  });

  it('puts the cents left over on the first installments, so they add up to the total', () => {
    const amounts = installmentAmounts(1000, 3);

    expect(amounts).toEqual([334, 333, 333]);
    expect(amounts.reduce((sum, cents) => sum + cents, 0)).toBe(1000);
    expect(installmentAmounts(1001, 4)).toEqual([251, 250, 250, 250]);
  });
});

describe('installments as expenses', () => {
  it('turns each installment into an expense of its month, on the same day', () => {
    const items = installmentTransactions(fridge);

    expect(items).toHaveLength(6);
    expect(items.map((item) => item.date)).toEqual([
      '2026-12-15',
      '2027-01-15',
      '2027-02-15',
      '2027-03-15',
      '2027-04-15',
      '2027-05-15',
    ]);
    expect(items[1]).toEqual({
      id: 'installment:fridge:2',
      kind: 'expense',
      amount: money(20000, 'BRL'),
      date: '2027-01-15',
      description: 'Geladeira (2/6)',
      category: 'housing',
      sourceKey: 'installment:fridge:2',
    });
  });

  it('falls on the last day of shorter months', () => {
    const phone = createInstallmentPurchase({
      id: 'phone',
      amount: money(300000, 'BRL'),
      count: 3,
      firstDate: '2027-01-31',
    });

    expect(installmentTransactions(phone).map((item) => item.date)).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
    ]);
  });

  it('keeps the currency of the purchase', () => {
    const ticket = createInstallmentPurchase({
      id: 'ticket',
      amount: money(90000, 'EUR'),
      count: 3,
      firstDate: '2026-12-01',
    });

    expect(installmentTransactions(ticket)[0]!.amount).toEqual(money(30000, 'EUR'));
  });

  it('tells which purchase and installment an expense came from', () => {
    const [, second] = installmentTransactions(fridge);
    const common = createTransaction({
      id: 't',
      kind: 'expense',
      amount: money(100, 'BRL'),
      date: '2026-12-01',
    });

    expect(installmentOf(second!)).toEqual({ purchaseId: 'fridge', number: 2 });
    expect(installmentOf(common)).toBeUndefined();
  });

  it('adds the installments to the other transactions, up to a month when asked', () => {
    const lunch = createTransaction({
      id: 'lunch',
      kind: 'expense',
      amount: money(3000, 'BRL'),
      date: '2026-12-10',
    });

    expect(withInstallments([lunch], [fridge])).toHaveLength(7);
    // Dezembro e janeiro: as duas primeiras parcelas
    const untilJanuary = withInstallments([lunch], [fridge], '2027-01');
    expect(untilJanuary.map((item) => item.id)).toEqual([
      'lunch',
      'installment:fridge:1',
      'installment:fridge:2',
    ]);
    expect(withInstallments([lunch], [fridge], '2026-11')).toEqual([lunch]);
  });
});
