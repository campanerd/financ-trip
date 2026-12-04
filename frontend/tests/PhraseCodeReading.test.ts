import { readPhrase, type ReadItem } from '@financ-trip/backend';
import { describe, expect, it } from 'vitest';
import { SAMPLES, scoreCode, type Expected } from '../src/phrase/samples';

const read = (overrides: Partial<ReadItem> = {}): ReadItem => ({
  excerpt: 'trecho',
  cents: 4500,
  kind: 'expense',
  when: 'past',
  day: 'today',
  category: 'food',
  fuzzy: false,
  ...overrides,
});
const expected = (overrides: Partial<Expected> = {}): Expected => ({
  amount: 45,
  kind: 'expense',
  when: 'past',
  day: 'today',
  category: 'food',
  ...overrides,
});

describe('the code on the test battery', () => {
  it('reads every phrase of the battery right: amounts, kind, date and category', () => {
    for (const sample of SAMPLES) {
      const reading = scoreCode(readPhrase(sample.text), sample.items);

      expect({ id: sample.id, problems: reading.problems }).toEqual({
        id: sample.id,
        problems: [],
      });
      expect(reading.allRight).toBe(true);
    }
  });

  it('reads the amounts of the battery in cents, even the ones with typos or joined words', () => {
    const typo = readPhrase(SAMPLES.find((sample) => sample.id === 'typo-word')!.text);
    const joined = readPhrase(SAMPLES.find((sample) => sample.id === 'joined')!.text);

    expect(typo).toMatchObject([{ cents: 500, fuzzy: true }]);
    expect(joined).toMatchObject([{ cents: 3500, fuzzy: false }]);
  });
});

describe('scoring the code', () => {
  it('counts a reading as right when everything matches', () => {
    expect(scoreCode([read()], [expected()])).toEqual({
      countRight: true,
      amountsRight: true,
      allRight: true,
      problems: [],
    });
  });

  it('keeps the amounts right when only the kind, the date or the category is wrong', () => {
    const reading = scoreCode(
      [
        read({
          kind: 'income',
          day: 'yesterday',
          category: 'salary',
          when: 'future',
          week: 'next',
        }),
      ],
      [expected()],
    );

    expect(reading.amountsRight).toBe(true);
    expect(reading.allRight).toBe(false);
    expect(reading.problems).toHaveLength(5);
  });

  it('says so when the code did not find the kind', () => {
    const { kind: _kind, ...withoutKind } = read();

    expect(scoreCode([withoutKind], [expected()]).problems).toEqual([
      'R$ 45: tipo nenhum em vez de expense',
    ]);
  });

  it('fails the amounts when one is wrong, missing or invented', () => {
    expect(scoreCode([read({ cents: 5400 })], [expected()]).problems).toEqual([
      'R$ 45: o código não achou esse valor',
      'O código inventou um valor de R$ 54',
    ]);
    expect(scoreCode([], [expected()]).amountsRight).toBe(false);
    expect(scoreCode([read(), read({ cents: 700 })], [expected()]).countRight).toBe(false);
  });

  it('matches the items by amount, whatever the order', () => {
    const reading = scoreCode(
      [read({ cents: 2500 }), read({ cents: 4000, category: 'leisure' })],
      [expected({ amount: 40, category: 'leisure' }), expected({ amount: 25 })],
    );

    expect(reading.allRight).toBe(true);
  });

  it('does not check the category when the battery does not name one', () => {
    expect(
      scoreCode([read({ category: 'leisure' })], [expected({ category: undefined })]).allRight,
    ).toBe(true);
  });

  it('is right about a phrase with no money only when the code finds nothing', () => {
    expect(scoreCode([], []).allRight).toBe(true);
    expect(scoreCode([read()], []).allRight).toBe(false);
  });
});
