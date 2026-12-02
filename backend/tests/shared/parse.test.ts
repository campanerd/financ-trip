import { describe, expect, it } from 'vitest';
import { DomainError } from '../../src/shared/domain-error';
import { money } from '../../src/shared/money';
import { isRecord, readArray, readMoney, readNumber, readString } from '../../src/shared/parse';

describe('isRecord', () => {
  it('accepts plain objects only', () => {
    expect(isRecord({ a: 1 })).toBe(true);
    expect(isRecord(null)).toBe(false);
    expect(isRecord([])).toBe(false);
    expect(isRecord('x')).toBe(false);
  });
});

describe('readMoney', () => {
  it('reads a stored money value', () => {
    expect(readMoney({ cents: 500, currency: 'EUR' }, 'amount')).toEqual(money(500, 'EUR'));
  });

  it('reads values in the other foreign currencies', () => {
    expect(readMoney({ cents: 500, currency: 'USD' }, 'amount')).toEqual(money(500, 'USD'));
    expect(readMoney({ cents: 500, currency: 'GBP' }, 'amount')).toEqual(money(500, 'GBP'));
  });

  it('rejects an unknown currency, naming the field', () => {
    expect(() => readMoney({ cents: 500, currency: 'XYZ' }, 'amount')).toThrow('"amount"');
  });

  it('rejects cents that are not an integer', () => {
    expect(() => readMoney({ cents: 1.5, currency: 'BRL' }, 'amount')).toThrow(DomainError);
  });
});

describe('readString and readNumber', () => {
  it('return valid values', () => {
    expect(readString('ok', 'name')).toBe('ok');
    expect(readNumber(3, 'months')).toBe(3);
  });

  it('reject wrong types', () => {
    expect(() => readString(1, 'name')).toThrow(DomainError);
    expect(() => readNumber(Number.NaN, 'months')).toThrow(DomainError);
  });
});

describe('readArray', () => {
  it('turns a missing field into an empty list', () => {
    expect(readArray(undefined, 'items')).toEqual([]);
  });

  it('rejects anything that is not a list', () => {
    expect(() => readArray({}, 'items')).toThrow(DomainError);
  });
});
