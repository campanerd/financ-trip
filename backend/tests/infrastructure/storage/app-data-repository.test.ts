import { describe, expect, it } from 'vitest';
import { APP_DATA_VERSION, emptyAppData } from '../../../src/features/data/app-data';
import { dataFromVersion1 } from '../../fixtures/data-from-version-1';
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

  it('tells whether anything was saved on this device yet', () => {
    const store = new MemoryStore();
    const repository = new AppDataRepository(store, clock);
    repository.load();

    expect(repository.hasSavedData()).toBe(false);

    repository.save(emptyAppData());

    expect(repository.hasSavedData()).toBe(true);
  });

  describe('data saved by an earlier version', () => {
    const oldText = JSON.stringify(dataFromVersion1);
    const storeWith = (text: string) => {
      const store = new MemoryStore();
      store.setItem('metatrip:data', text);
      return store;
    };

    it('upgrades the data and keeps a copy exactly as it was', () => {
      const store = storeWith(oldText);

      const data = new AppDataRepository(store, clock).load();

      expect(data.version).toBe(APP_DATA_VERSION);
      expect(data.goals.map((goal) => goal.type)).toEqual(['trip']);
      expect(data.trip.months).toBe(8);
      expect(store.getItem('metatrip:data:v1')).toBe(oldText);
      expect(JSON.parse(store.getItem('metatrip:data')!).version).toBe(APP_DATA_VERSION);
      expect(store.keys().some((key) => key.startsWith('metatrip:corrupt:'))).toBe(false);
    });

    it('upgrades data from version 2 keeping a copy under its own version', () => {
      const v2 = JSON.stringify({ ...emptyAppData(), version: 2 });
      const store = storeWith(v2);

      const data = new AppDataRepository(store, clock).load();

      expect(data.version).toBe(APP_DATA_VERSION);
      expect(store.getItem('metatrip:data:v2')).toBe(v2);
    });

    it('upgrades data from version 7, before the asset deadline, keeping a copy', () => {
      const v7 = JSON.stringify({ ...emptyAppData(), version: 7 });
      const store = storeWith(v7);

      const data = new AppDataRepository(store, clock).load();

      expect(data.version).toBe(APP_DATA_VERSION);
      expect(store.getItem('metatrip:data:v7')).toBe(v7);
      expect(JSON.parse(store.getItem('metatrip:data')!).version).toBe(APP_DATA_VERSION);
    });

    it('upgrades only once', () => {
      const store = storeWith(oldText);

      const first = new AppDataRepository(store, clock).load();
      const savedAfterUpgrade = store.getItem('metatrip:data');
      const second = new AppDataRepository(store, clock).load();

      expect(second).toEqual(first);
      expect(store.getItem('metatrip:data')).toBe(savedAfterUpgrade);
      expect(store.getItem('metatrip:data:v1')).toBe(oldText);
    });

    it('never overwrites a copy that was already kept', () => {
      const store = storeWith(oldText);
      store.setItem('metatrip:data:v1', 'a primeira cópia');

      new AppDataRepository(store, clock).load();

      expect(store.getItem('metatrip:data:v1')).toBe('a primeira cópia');
    });

    it('keeps the old data in place and still opens when the copy cannot be stored', () => {
      const store = storeWith(oldText);
      store.setItem = () => {
        throw new Error('sem espaço');
      };

      const data = new AppDataRepository(store, clock).load();

      expect(data.trip.months).toBe(8);
      expect(store.getItem('metatrip:data')).toBe(oldText);
    });
  });

  it('keeps a copy of unreadable data instead of throwing it away', () => {
    const store = new MemoryStore();
    store.setItem('metatrip:data', '{quebrado');

    const data = new AppDataRepository(store, clock).load();

    expect(data).toEqual(emptyAppData());
    expect(store.getItem('metatrip:corrupt:2026-12-01T12:00:00.000Z')).toBe('{quebrado');
  });
});

describe('copy from before an import', () => {
  const clock = () => new Date(2026, 11, 28);

  it('keeps only the last one, until it is discarded', () => {
    const repository = new AppDataRepository(new MemoryStore(), clock);
    expect(repository.loadBeforeImport()).toBeUndefined();

    const trip = { ...emptyAppData(), goals: [{ id: 'g1', type: 'trip' as const }] };
    repository.keepBeforeImport(emptyAppData());
    repository.keepBeforeImport(trip);
    expect(repository.loadBeforeImport()).toEqual(trip);

    repository.discardBeforeImport();
    expect(repository.loadBeforeImport()).toBeUndefined();
  });

  it('fails when there is no room for the copy', () => {
    const store = new MemoryStore();
    store.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    expect(() => new AppDataRepository(store, clock).keepBeforeImport(emptyAppData())).toThrow(
      'nada foi importado',
    );
  });
});
