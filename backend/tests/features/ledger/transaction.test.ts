import { describe, expect, it } from 'vitest';
import {
  createTransaction,
  parseTransaction,
  removeTransaction,
  type TransactionInput,
  upsertTransaction,
} from '../../../src/features/ledger/transaction';
import { DomainError } from '../../../src/shared/domain-error';
import { money } from '../../../src/shared/money';

const input = (overrides: Partial<TransactionInput> = {}): TransactionInput => ({
  id: 't1',
  kind: 'expense',
  amount: money(5000, 'BRL'),
  date: '2026-12-07',
  description: 'Mercado',
  ...overrides,
});

describe('createTransaction', () => {
  it('creates a valid transaction', () => {
    expect(createTransaction(input())).toEqual({
      id: 't1',
      kind: 'expense',
      amount: money(5000, 'BRL'),
      date: '2026-12-07',
      description: 'Mercado',
    });
  });

  it('uses a default description when none is given', () => {
    expect(createTransaction(input({ description: '  ' })).description).toBe('Saída');
    expect(createTransaction(input({ kind: 'saving', description: '' })).description).toBe(
      'Guardado',
    );
  });

  it('names a withdrawal "Resgate" by default', () => {
    expect(createTransaction(input({ kind: 'withdrawal', description: '' })).description).toBe(
      'Resgate',
    );
  });

  it('keeps the goal only for savings and withdrawals', () => {
    expect(createTransaction(input({ kind: 'saving', goalId: 'g' })).goalId).toBe('g');
    expect(createTransaction(input({ kind: 'withdrawal', goalId: 'g' })).goalId).toBe('g');
    expect(createTransaction(input({ kind: 'expense', goalId: 'g' })).goalId).toBeUndefined();
    expect(
      parseTransaction({
        id: 'x',
        kind: 'saving',
        amount: { cents: 100, currency: 'BRL' },
        date: '2026-12-01',
        goalId: 'g',
      }).goalId,
    ).toBe('g');
  });

  it('keeps the external flag only for savings', () => {
    expect(createTransaction(input({ kind: 'saving', external: true })).external).toBe(true);
    expect(createTransaction(input({ kind: 'income', external: true })).external).toBeUndefined();
  });

  it('rejects zero, negative values and invalid dates', () => {
    expect(() => createTransaction(input({ amount: money(0, 'BRL') }))).toThrow(DomainError);
    expect(() => createTransaction(input({ amount: money(-1, 'BRL') }))).toThrow(DomainError);
    expect(() => createTransaction(input({ date: '2026-02-31' }))).toThrow('Data inválida');
  });
});

describe('parseTransaction', () => {
  it('reads a stored transaction', () => {
    const stored = JSON.parse(JSON.stringify(createTransaction(input({ sourceKey: 'bill:x' }))));

    expect(parseTransaction(stored)).toEqual(createTransaction(input({ sourceKey: 'bill:x' })));
  });

  it('rejects an unknown kind', () => {
    expect(() => parseTransaction({ ...input(), kind: 'gift' })).toThrow(DomainError);
  });
});

describe('upsertTransaction and removeTransaction', () => {
  const first = createTransaction(input());
  const second = createTransaction(input({ id: 't2', description: 'Aluguel' }));

  it('adds a new transaction at the end', () => {
    expect(upsertTransaction([first], second)).toEqual([first, second]);
  });

  it('replaces the transaction with the same id', () => {
    const edited = createTransaction(input({ description: 'Feira' }));

    expect(upsertTransaction([first, second], edited)).toEqual([edited, second]);
  });

  it('removes by id', () => {
    expect(removeTransaction([first, second], 't1')).toEqual([second]);
  });
});
