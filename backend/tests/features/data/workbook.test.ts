import { describe, expect, it } from 'vitest';
import { APP_DATA_VERSION, type AppData, emptyAppData } from '../../../src/features/data/app-data';
import { buildWorkbook } from '../../../src/features/data/workbook-export';
import { importWorkbook } from '../../../src/features/data/workbook-import';
import { readXlsx } from '../../../src/infrastructure/spreadsheet/xlsx-reader';
import { writeXlsx } from '../../../src/infrastructure/spreadsheet/xlsx-writer';
import type { CellValue } from '../../../src/shared/spreadsheet';
import { fullData } from '../../fixtures/full-data';

const today = '2026-12-28';
let count = 0;
const newId = () => `new-${++count}`;

// O arquivo de verdade, gravado e lido de novo, com as linhas soltas para o teste mexer
function exported(data: AppData) {
  const { sheets, dateOffset } = readXlsx(writeXlsx(buildWorkbook(data, { today })));
  const editable = sheets.map((sheet) => ({
    name: sheet.name,
    rows: sheet.rows.map((row) => ({ number: row.number, values: [...row.values] })),
  }));
  const rows = (name: string) => editable.find((sheet) => sheet.name === name)!.rows;
  return {
    sheets: editable,
    dateOffset,
    rows,
    add: (name: string, values: CellValue[]) =>
      rows(name).push({ number: rows(name).length + 1, values }),
    set: (name: string, row: number, title: string, value: CellValue) => {
      const index = rows(name)[0].values.indexOf(title);
      rows(name)[row - 1].values[index] = value;
    },
  };
}

const byId = (data: AppData): AppData => ({
  ...data,
  transactions: [...data.transactions].sort((a, b) => a.id.localeCompare(b.id)),
});

describe('data workbook', () => {
  it('brings everything back from the file', () => {
    expect(byId(importWorkbook(exported(fullData()), newId))).toEqual(byId(fullData()));
    expect(importWorkbook(exported(emptyAppData()), newId)).toEqual(emptyAppData());
  });

  it('has one tab per subject, with a summary only for reading', () => {
    const sheets = buildWorkbook(fullData(), { today });
    expect(sheets.map((sheet) => sheet.name)).toEqual([
      'Resumo',
      'Lançamentos',
      'Parceladas',
      'Previsões',
      'Fixos',
      'Metas',
      'Viagem',
      'Planos',
      'Ajustes',
      'Técnico',
    ]);
    expect(sheets.filter((sheet) => sheet.hidden).map((sheet) => sheet.name)).toEqual(['Técnico']);

    const summary = buildWorkbook(
      { ...fullData(), settings: emptyAppData().settings },
      { today, rates: { currency: 'EUR', toBrl: 6, source: 'x', fetchedAt: today } as never },
    )[0];
    const car = summary.rows.find((row) => row[0]?.value === 'Carro')!;
    // Entrada de 20% de 80.000 + 1.500, mais 7,5% de reserva
    expect(car[1]).toEqual({ value: 18812.5, format: 'BRL' });
  });

  it('takes a new row without the hidden columns, typed by hand', () => {
    const file = exported(emptyAppData());
    file.add('Metas', ['Moto', 'outra', 'sim', '15.000,00']);
    file.add('Lançamentos', ['28/12/2026', 'guardar', 'Primeiro', , '1.234,5', 'brl', 'moto']);
    file.add('Lançamentos', [46384, 'saida', 'Café', 'comida', 12.3]);

    const data = importWorkbook(file, newId);
    expect(data.goals[0]).toMatchObject({ type: 'other', name: 'Moto' });
    expect(data.mainGoalId).toBe(data.goals[0].id);
    expect(data.transactions).toMatchObject([
      { date: '2026-12-28', amount: { cents: 123450, currency: 'BRL' }, goalId: data.goals[0].id },
      { date: '2026-12-28', kind: 'expense', category: 'food', amount: { cents: 1230 } },
    ]);
  });

  it('gives a new id to a copied row, which no longer confirms the same bill', () => {
    const file = exported(fullData());
    const confirmed = file.rows('Lançamentos').find((row) => row.values.includes('t7'))!;
    file.add('Lançamentos', [...confirmed.values]);

    const copies = importWorkbook(file, newId).transactions.filter(
      (item) => item.description === 'Internet',
    );
    expect(copies).toHaveLength(2);
    expect(copies[0]).toMatchObject({ id: 't7', sourceKey: 'recurring:r1:2026-11' });
    expect(copies[1].id).toMatch(/^new-/);
    expect(copies[1].sourceKey).toBeUndefined();
  });

  it('follows the goal typed in the row, not the hidden id', () => {
    const file = exported(fullData());
    const row = file.rows('Lançamentos').find((item) => item.values.includes('t4'))!;
    file.set('Lançamentos', row.number, 'Meta', 'Viagem');
    const moved = importWorkbook(file, newId).transactions.find((item) => item.id === 't4');
    expect(moved?.goalId).toBe('trip');
  });

  it('ignores empty rows and does not care about the order of the columns', () => {
    const file = exported(fullData());
    for (const row of file.rows('Fixos')) {
      row.values.length = 9;
      row.values.reverse();
    }
    file.add('Fixos', [undefined, ' ', undefined]);
    expect(importWorkbook(file, newId).recurringItems).toEqual(fullData().recurringItems);
  });

  it('reads the dates of a file that counts from 1904', () => {
    const file = exported(fullData());
    for (const { rows } of file.sheets) {
      for (const row of rows) {
        row.values.forEach((value, index) => {
          if (typeof value === 'number' && value > 40000 && value < 50000) {
            row.values[index] = value - 1462;
          }
        });
      }
    }
    const data = importWorkbook({ ...file, dateOffset: 1462 }, newId);
    expect(data.plannedEntries).toEqual(fullData().plannedEntries);
  });
});

describe('errors in the workbook', () => {
  it('tells the tab and the row', () => {
    const wrong = (title: string, value: CellValue) => {
      const file = exported(fullData());
      file.set('Lançamentos', 3, title, value);
      return () => importWorkbook(file, newId);
    };
    expect(wrong('Tipo', 'Gasto')).toThrow('Aba Lançamentos, linha 3: "Gasto" não serve em "Tipo"');
    expect(wrong('Data', '31/02/2026')).toThrow('Aba Lançamentos, linha 3');
    expect(wrong('Valor', undefined)).toThrow('linha 3: Falta preencher "Valor"');
    expect(wrong('Valor', -5)).toThrow('linha 3: O valor precisa ser maior que zero');
    expect(wrong('Moeda', 'JPY')).toThrow('"JPY" não serve em "Moeda"');
  });

  it('refuses a goal that is not in the goals tab', () => {
    const file = exported(fullData());
    const row = file.rows('Lançamentos').find((item) => item.values.includes('t4'))!;
    file.set('Lançamentos', row.number, 'Meta', 'Barco');
    expect(() => importWorkbook(file, newId)).toThrow('A meta "Barco" não está na aba Metas');
  });

  it('refuses another spreadsheet, or one from a newer version', () => {
    const other = { sheets: [{ name: 'Plan1', rows: [] }], dateOffset: 0 };
    expect(() => importWorkbook(other, newId)).toThrow('não é uma exportação do MetaTrip');

    const newer = exported(fullData());
    newer.rows('Ajustes').find((row) => row.values[0] === 'Versão dos dados')!.values[1] =
      APP_DATA_VERSION + 1;
    expect(() => importWorkbook(newer, newId)).toThrow('versão mais nova');
  });
});
