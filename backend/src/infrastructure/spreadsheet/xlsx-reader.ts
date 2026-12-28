import { strFromU8, unzipSync } from 'fflate';
import { DomainError } from '../../shared/domain-error';
import type { CellValue, SheetContent, SheetRow } from '../../shared/spreadsheet';

// Lê um .xlsx, gravado pelo app ou salvo de novo pelo Excel, Google Planilhas ou LibreOffice. Só o
// valor de cada célula: formatos, fórmulas (vale o último resultado) e gráficos ficam de fora.

const NOT_A_SPREADSHEET = 'O arquivo não é uma planilha do Excel (.xlsx).';

// Um arquivo do app tem poucos KB: um XML deste tamanho não é dele e travaria o celular
const MAX_FILE_BYTES = 50 * 1024 * 1024;

// O Excel antigo do Mac conta as datas a partir de 1904: 1462 dias de diferença
const DAYS_TO_1904 = 1462;

const entities: Record<string, string> = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' };

function decodeXml(text: string): string {
  return text
    .replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (whole, hex, decimal, name) => {
      if (name) {
        return entities[name] ?? whole;
      }
      const code = hex ? parseInt(hex, 16) : Number(decimal);
      return code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/_x([0-9A-Fa-f]{4})_/g, (_, code) => String.fromCharCode(parseInt(code, 16)));
}

// Todos os elementos com esse nome, com ou sem prefixo de namespace (`<c>` ou `<x:c>`)
function elements(xml: string, name: string): { attributes: string; content: string }[] {
  const pattern = new RegExp(
    `<(?:\\w+:)?${name}(?=[\\s/>])((?:[^>"']|"[^"]*"|'[^']*')*?)(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${name}\\s*>)`,
    'g',
  );
  return [...xml.matchAll(pattern)].map((match) => ({
    attributes: match[1] ?? '',
    content: match[2] ?? '',
  }));
}

function attribute(attributes: string, name: string): string | undefined {
  const match = attributes.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`));
  return match ? decodeXml(match[1] ?? match[2] ?? '') : undefined;
}

// Um texto pode vir em pedaços com formatos diferentes; a pronúncia (rPh) não faz parte dele
function textOf(xml: string): string {
  const visible = xml.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, '');
  return elements(visible, 't')
    .map((item) => decodeXml(item.content))
    .join('');
}

// "C7" -> 2
function columnIndex(reference: string): number {
  const letters = reference.match(/^[A-Z]+/)?.[0] ?? '';
  return [...letters].reduce((index, letter) => index * 26 + letter.charCodeAt(0) - 64, 0) - 1;
}

const MAX_COLUMNS = 200;

function cellValue(attributes: string, content: string, strings: readonly string[]): CellValue {
  const type = attribute(attributes, 't') ?? 'n';
  if (type === 'inlineStr') {
    return textOf(content);
  }
  const raw = elements(content, 'v')[0]?.content;
  if (raw === undefined || type === 'e') {
    return undefined;
  }
  if (type === 's') {
    return strings[Number(raw)];
  }
  if (type === 'b') {
    return raw.trim() === '1';
  }
  if (type === 'str' || type === 'd') {
    return decodeXml(raw);
  }
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}

function rowsOf(xml: string, strings: readonly string[]): SheetRow[] {
  let previous = 0;
  return elements(xml, 'row').map((row) => {
    const number = Number(attribute(row.attributes, 'r') ?? previous + 1);
    previous = number;
    const values: CellValue[] = [];
    let last = -1;
    for (const cell of elements(row.content, 'c')) {
      const reference = attribute(cell.attributes, 'r');
      last = reference ? columnIndex(reference) : last + 1;
      if (last >= 0 && last < MAX_COLUMNS) {
        values[last] = cellValue(cell.attributes, cell.content, strings);
      }
    }
    return { number, values: Array.from(values) };
  });
}

// Caminho dentro do zip: "worksheets/sheet1.xml" é relativo a xl/, "/xl/..." é a partir da raiz
function resolvePath(target: string): string {
  return target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;
}

export type SpreadsheetContent = {
  readonly sheets: readonly SheetContent[];
  // Dias a somar às datas do arquivo para contá-las a partir de 1899
  readonly dateOffset: number;
};

export function readXlsx(bytes: Uint8Array): SpreadsheetContent {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: (file) => /\.(xml|rels)$/.test(file.name) && file.originalSize <= MAX_FILE_BYTES,
    });
  } catch {
    throw new DomainError(NOT_A_SPREADSHEET);
  }
  const text = (path: string) => (files[path] ? strFromU8(files[path]) : undefined);
  const workbook = text('xl/workbook.xml');
  const relations = text('xl/_rels/workbook.xml.rels');
  if (!workbook || !relations) {
    throw new DomainError(NOT_A_SPREADSHEET);
  }
  const targets = new Map(
    elements(relations, 'Relationship').map(({ attributes }) => [
      attribute(attributes, 'Id'),
      resolvePath(attribute(attributes, 'Target') ?? ''),
    ]),
  );
  const strings = elements(text('xl/sharedStrings.xml') ?? '', 'si').map((item) =>
    textOf(item.content),
  );
  const sheets = elements(workbook, 'sheet').map(({ attributes }) => ({
    name: attribute(attributes, 'name') ?? '',
    rows: rowsOf(text(targets.get(attribute(attributes, '\\w+:id')) ?? '') ?? '', strings),
  }));
  const from1904 = attribute(elements(workbook, 'workbookPr')[0]?.attributes ?? '', 'date1904');
  return {
    sheets,
    dateOffset: from1904 === '1' || from1904 === 'true' ? DAYS_TO_1904 : 0,
  };
}
