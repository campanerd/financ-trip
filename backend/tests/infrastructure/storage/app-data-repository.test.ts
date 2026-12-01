import { describe, expect, it } from 'vitest';
import { emptyAppData } from '../../../src/features/data/app-data';
import { withDisplayCurrency } from '../../../src/features/settings/settings';
import { AppDataRepository } from '../../../src/infrastructure/storage/app-data-repository';
import { MemoryStore } from '../../../src/infrastructure/storage/key-value-store';

const clock = () => new Date('2026-12-01T12:00:00.000Z');

describe('AppDataRepository', () => {
  it('returns empty data on the first run', () => {
    expect(new AppDataRepository(new MemoryStore(), clock).load()).toEqual(emptyAppData());
  });

  it('loads what was saved', () => {
    const store = new MemoryStore();
    const data = {
      ...emptyAppData(),
      settings: withDisplayCurrency(emptyAppData().settings, 'EUR'),
    };

    new AppDataRepository(store, clock).save(data);

    expect(new AppDataRepository(store, clock).load()).toEqual(data);
  });

  it('keeps a copy of unreadable data instead of throwing it away', () => {
    const store = new MemoryStore();
    store.setItem('metatrip:data', '{quebrado');

    const data = new AppDataRepository(store, clock).load();

    expect(data).toEqual(emptyAppData());
    expect(store.getItem('metatrip:corrupt:2026-12-01T12:00:00.000Z')).toBe('{quebrado');
  });
});
