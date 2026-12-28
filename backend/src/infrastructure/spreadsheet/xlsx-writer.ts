import { strToU8, zipSync } from 'fflate';
import { type Currency, FOREIGN_CURRENCIES } from '../../shared/money';
import {
  type Cell,
  type CellFormat,
  dateToSerial,
  type Sheet,
  type SheetColumn,
} from '../../shared/spreadsheet';

// Grava um .xlsx: um zip com alguns arquivos XML (padrão OOXML), só com o que o app usa. Cabeçalho
// em negrito que não rola, larguras de coluna e formatos de moeda e de data.

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const RELATIONS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';

const currencySymbols: Record<Currency, string> = {
  BRL: 'R$',
  EUR: '€',
  USD: 'US$',
  GBP: '£',
  CAD: 'CA$',
  AUD: 'AU$',
  CHF: 'CHF',
};

const moneyFormat = (currency: Currency) => `"${currencySymbols[currency]}" #,##0.00`;

// O formato do Excel para cada tipo de célula. A ordem é a dos estilos em styles.xml, depois do
// estilo comum (0) e do cabeçalho (1).
const numberFormats: readonly [CellFormat, string][] = [
  ['integer', '0'],
  ['percent', '0.00"%"'],
  ['date', 'dd/mm/yyyy'],
  ['month', 'mm/yyyy'],
  ...(['BRL', ...FOREIGN_CURRENCIES] as const).map((currency): [CellFormat, string] => [
    currency,
    moneyFormat(currency),
  ]),
];

const HEADER_STYLE = 1;
const FIRST_FORMAT_STYLE = 2;
// Os formatos próprios começam no 164; abaixo disso são os que já vêm com o Excel
const FIRST_FORMAT_ID = 164;

function styleOf(format: CellFormat): number {
  const index = numberFormats.findIndex(([name]) => name === format);
  return index < 0 ? 0 : FIRST_FORMAT_STYLE + index;
}

function escapeXml(text: string): string {
  return (
    text
      // Caracteres de controle não existem em XML
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
      // O Excel lê "_x0041_" como um caractere escapado
      .replace(/_(?=x[0-9A-Fa-f]{4}_)/g, '_x005F_')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  );
}

// 0 -> "A", 25 -> "Z", 26 -> "AA"
export function columnName(index: number): string {
  const rest = Math.floor(index / 26);
  return (rest > 0 ? columnName(rest - 1) : '') + String.fromCharCode(65 + (index % 26));
}

// Cada texto diferente é gravado uma vez só, e as células apontam para ele
class SharedStrings {
  private readonly indexes = new Map<string, number>();
  private count = 0;

  indexOf(text: string): number {
    this.count++;
    const known = this.indexes.get(text);
    if (known !== undefined) {
      return known;
    }
    this.indexes.set(text, this.indexes.size);
    return this.indexes.size - 1;
  }

  toXml(): string {
    const items = [...this.indexes.keys()]
      .map((text) => `<si><t xml:space="preserve">${escapeXml(text)}</t></si>`)
      .join('');
    return `${XML}<sst xmlns="${MAIN}" count="${this.count}" uniqueCount="${this.indexes.size}">${items}</sst>`;
  }
}

function cellXml(cell: Cell | undefined, reference: string, strings: SharedStrings): string {
  if (cell === undefined) {
    return '';
  }
  const style = styleOf(cell.format);
  if (cell.format === 'date' || cell.format === 'month') {
    const date = cell.format === 'month' ? `${cell.value}-01` : String(cell.value);
    return `<c r="${reference}" s="${style}"><v>${dateToSerial(date)}</v></c>`;
  }
  return typeof cell.value === 'number'
    ? `<c r="${reference}" s="${style}"><v>${cell.value}</v></c>`
    : `<c r="${reference}" s="${style}" t="s"><v>${strings.indexOf(cell.value)}</v></c>`;
}

function columnXml(column: SheetColumn, index: number): string {
  const hidden = column.hidden ? ' hidden="1"' : '';
  return `<col min="${index + 1}" max="${index + 1}" width="${column.width}" customWidth="1"${hidden}/>`;
}

function sheetXml(sheet: Sheet, selected: boolean, strings: SharedStrings): string {
  const header = sheet.columns
    .map(
      (column, index) =>
        `<c r="${columnName(index)}1" s="${HEADER_STYLE}" t="s"><v>${strings.indexOf(column.title)}</v></c>`,
    )
    .join('');
  const rows = sheet.rows
    .map((row, index) => {
      const number = index + 2;
      const cells = row.map((cell, column) =>
        cellXml(cell, `${columnName(column)}${number}`, strings),
      );
      return `<row r="${number}">${cells.join('')}</row>`;
    })
    .join('');
  return (
    `${XML}<worksheet xmlns="${MAIN}">` +
    `<sheetViews><sheetView${selected ? ' tabSelected="1"' : ''} workbookViewId="0">` +
    '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' +
    '<selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>' +
    `<cols>${sheet.columns.map(columnXml).join('')}</cols>` +
    `<sheetData><row r="1">${header}</row>${rows}</sheetData></worksheet>`
  );
}

function stylesXml(): string {
  const formats = numberFormats
    .map(
      ([, code], index) =>
        `<numFmt numFmtId="${FIRST_FORMAT_ID + index}" formatCode="${escapeXml(code)}"/>`,
    )
    .join('');
  const cells = numberFormats
    .map(
      (_, index) =>
        `<xf numFmtId="${FIRST_FORMAT_ID + index}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>`,
    )
    .join('');
  return (
    `${XML}<styleSheet xmlns="${MAIN}">` +
    `<numFmts count="${numberFormats.length}">${formats}</numFmts>` +
    '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>' +
    // Os dois primeiros preenchimentos são reservados pelo Excel
    '<fills count="3"><fill><patternFill patternType="none"/></fill>' +
    '<fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FF1F4FBF"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    `<cellXfs count="${FIRST_FORMAT_STYLE + numberFormats.length}">` +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>' +
    `${cells}</cellXfs>` +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
  );
}

export function writeXlsx(sheets: readonly Sheet[]): Uint8Array {
  const strings = new SharedStrings();
  const pages = sheets.map((sheet, index) => sheetXml(sheet, index === 0, strings));
  const office = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const relation = (id: number, type: string, target: string) =>
    `<Relationship Id="rId${id}" Type="${RELATIONS}/${type}" Target="${target}"/>`;

  const files: Record<string, string> = {
    '[Content_Types].xml':
      `${XML}<Types xmlns="${PACKAGE}/content-types">` +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      `<Override PartName="/xl/workbook.xml" ContentType="${office}.sheet.main+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="${office}.styles+xml"/>` +
      `<Override PartName="/xl/sharedStrings.xml" ContentType="${office}.sharedStrings+xml"/>` +
      sheets
        .map(
          (_, index) =>
            `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="${office}.worksheet+xml"/>`,
        )
        .join('') +
      '</Types>',
    '_rels/.rels': `${XML}<Relationships xmlns="${PACKAGE}/relationships">${relation(1, 'officeDocument', 'xl/workbook.xml')}</Relationships>`,
    'xl/workbook.xml':
      `${XML}<workbook xmlns="${MAIN}" xmlns:r="${RELATIONS}"><sheets>` +
      sheets
        .map(
          (sheet, index) =>
            `<sheet name="${escapeXml(sheet.name)}" sheetId="${index + 1}"${sheet.hidden ? ' state="hidden"' : ''} r:id="rId${index + 1}"/>`,
        )
        .join('') +
      '</sheets></workbook>',
    'xl/_rels/workbook.xml.rels':
      `${XML}<Relationships xmlns="${PACKAGE}/relationships">` +
      sheets
        .map((_, index) => relation(index + 1, 'worksheet', `worksheets/sheet${index + 1}.xml`))
        .join('') +
      relation(sheets.length + 1, 'styles', 'styles.xml') +
      relation(sheets.length + 2, 'sharedStrings', 'sharedStrings.xml') +
      '</Relationships>',
    'xl/styles.xml': stylesXml(),
    'xl/sharedStrings.xml': strings.toXml(),
  };
  pages.forEach((page, index) => {
    files[`xl/worksheets/sheet${index + 1}.xml`] = page;
  });
  return zipSync(
    Object.fromEntries(Object.entries(files).map(([path, text]) => [path, strToU8(text)])),
  );
}
