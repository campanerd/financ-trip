import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { readXlsx } from '../../../src/infrastructure/spreadsheet/xlsx-reader';
import { columnName, writeXlsx } from '../../../src/infrastructure/spreadsheet/xlsx-writer';
import { dateToSerial, serialToDate, type Sheet } from '../../../src/shared/spreadsheet';

const sheet: Sheet = {
  name: 'Lançamentos & cia',
  columns: [
    { title: 'Data', width: 12 },
    { title: 'Descrição', width: 30 },
    { title: 'Valor', width: 14 },
    { title: 'id', width: 10, hidden: true },
  ],
  rows: [
    [
      { value: '2026-12-28', format: 'date' },
      { value: 'Pão <b> & "café" _x0041_ 🥐', format: 'text' },
      { value: 1234.56, format: 'BRL' },
      { value: 't1', format: 'text' },
    ],
    [{ value: '2027-02', format: 'month' }, undefined, { value: 0.1, format: 'EUR' }],
  ],
};

const part = (bytes: Uint8Array, path: string) => strFromU8(unzipSync(bytes)[path]);

describe('xlsx file', () => {
  it('reads back exactly what was written', () => {
    const { sheets, dateOffset } = readXlsx(writeXlsx([sheet]));

    expect(dateOffset).toBe(0);
    expect(sheets).toEqual([
      {
        name: 'Lançamentos & cia',
        rows: [
          { number: 1, values: ['Data', 'Descrição', 'Valor', 'id'] },
          {
            number: 2,
            values: [dateToSerial('2026-12-28'), 'Pão <b> & "café" _x0041_ 🥐', 1234.56, 't1'],
          },
          { number: 3, values: [dateToSerial('2027-02-01'), undefined, 0.1] },
        ],
      },
    ]);
  });

  it('formats money, dates, widths and keeps the header in place', () => {
    const bytes = writeXlsx([sheet, { ...sheet, name: 'Técnico', hidden: true }]);
    const page = part(bytes, 'xl/worksheets/sheet1.xml');

    expect(page).toContain('ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"');
    expect(page).toContain('<col min="2" max="2" width="30" customWidth="1"/>');
    expect(page).toContain('<col min="4" max="4" width="10" customWidth="1" hidden="1"/>');
    expect(part(bytes, 'xl/styles.xml')).toContain('&quot;R$&quot; #,##0.00');
    expect(part(bytes, 'xl/styles.xml')).toContain('dd/mm/yyyy');
    expect(part(bytes, 'xl/workbook.xml')).toContain('name="Técnico" sheetId="2" state="hidden"');
  });

  it('counts dates like Excel', () => {
    expect(dateToSerial('2026-01-01')).toBe(46023);
    expect(serialToDate(46023)).toBe('2026-01-01');
    expect(serialToDate(46023.75)).toBe('2026-01-01');
  });

  it('names the columns after Z', () => {
    expect([0, 25, 26, 51, 52].map(columnName)).toEqual(['A', 'Z', 'AA', 'AZ', 'BA']);
  });

  it('reads a file saved by another program', () => {
    const bytes = zipSync({
      'xl/workbook.xml': strToU8(
        '<x:workbook xmlns:x="m" xmlns:r="r"><x:workbookPr date1904="1"/><x:sheets><x:sheet name="Metas" sheetId="7" r:id="rId9"/></x:sheets></x:workbook>',
      ),
      'xl/_rels/workbook.xml.rels': strToU8(
        '<Relationships><Relationship Target="/xl/worksheets/a.xml" Id="rId9" Type="t"/></Relationships>',
      ),
      'xl/sharedStrings.xml': strToU8(
        '<x:sst><x:si><x:r><x:t>Car</x:t></x:r><x:r><x:rPr/><x:t xml:space="preserve">ro </x:t></x:r><x:rPh sb="0" eb="1"><x:t>fonética</x:t></x:rPh></x:si></x:sst>',
      ),
      'xl/worksheets/a.xml': strToU8(
        `<x:worksheet><x:cols><x:col min="1" max="1"/></x:cols><x:sheetData><x:row r="3" spans="1:9"><x:c r="A3" t="s"><x:v>0</x:v></x:c><x:c r="C3" s="4"/><x:c r="D3" t="str"><x:f>A1&amp;"x"</x:f><x:v>a&amp;b</x:v></x:c><x:c r="E3" t="b"><x:v>1</x:v></x:c><x:c r="F3" t="e"><x:v>#REF!</x:v></x:c><x:c r="G3" t="inlineStr"><x:is><x:t>oi</x:t></x:is></x:c><x:c r="H3"><x:v>1.5E-1</x:v></x:c></x:row></x:sheetData></x:worksheet>`,
      ),
    });

    expect(readXlsx(bytes)).toEqual({
      dateOffset: 1462,
      sheets: [
        {
          name: 'Metas',
          rows: [
            {
              number: 3,
              values: ['Carro ', undefined, undefined, 'a&b', true, undefined, 'oi', 0.15],
            },
          ],
        },
      ],
    });
  });

  it('refuses what is not a spreadsheet', () => {
    expect(() => readXlsx(strToU8('{"app":"MetaTrip"}'))).toThrow('não é uma planilha');
    expect(() => readXlsx(zipSync({ 'a.txt': strToU8('oi') }))).toThrow('não é uma planilha');
  });
});
