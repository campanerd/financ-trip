import { describe, expect, it } from 'vitest';
import {
  createPlannedEntry,
  type PlannedEntryInput,
  parsePlannedEntry,
} from '../../../src/features/dues/planned-entry';
import { DomainError } from '../../../src/shared/domain-error';
import { money } from '../../../src/shared/money';

const input = (overrides: Partial<PlannedEntryInput> = {}): PlannedEntryInput => ({
  id: 'p1',
  kind: 'income',
  amount: money(20000, 'BRL'),
  dueDate: '2026-12-07',
  description: 'Freela',
  ...overrides,
});

describe('createPlannedEntry', () => {
  it('creates a planned entry', () => {
    expect(createPlannedEntry(input())).toEqual({
      id: 'p1',
      kind: 'income',
      amount: money(20000, 'BRL'),
      dueDate: '2026-12-07',
      description: 'Freela',
    });
  });

  it('uses a default description', () => {
    expect(createPlannedEntry(input({ description: '' })).description).toBe('Entrada prevista');
  });

  it('rejects zero values and invalid dates', () => {
    expect(() => createPlannedEntry(input({ amount: money(0, 'BRL') }))).toThrow(DomainError);
    expect(() => createPlannedEntry(input({ dueDate: '2026-12-32' }))).toThrow(DomainError);
  });

  it('reads a stored entry', () => {
    expect(parsePlannedEntry(JSON.parse(JSON.stringify(createPlannedEntry(input()))))).toEqual(
      createPlannedEntry(input()),
    );
  });
});
