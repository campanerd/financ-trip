import { DomainError } from '../../shared/domain-error';
import { isIsoDate, isYearMonth, type IsoDate, type YearMonth } from '../../shared/iso-date';
import { type Currency, type Money, money } from '../../shared/money';
import { parseAmount } from '../../shared/money-input';
import { isCurrency } from '../../shared/parse';
import {
  type CellValue,
  type SheetContent,
  type SheetRow,
  serialToDate,
} from '../../shared/spreadsheet';
import type { RecurringOverride } from '../dues/dues';
import { createPlannedEntry, type DueKind } from '../dues/planned-entry';
import { createRecurringItem } from '../dues/recurring-item';
import { addGoal, findGoal, type Goal, type GoalType, parseGoal } from '../goal/goal';
import { type Category, CATEGORY_LABELS, categoriesFor } from '../ledger/category';
import { createInstallmentPurchase } from '../ledger/installment-purchase';
import { createTransaction, movesGoalFund, type TransactionKind } from '../ledger/transaction';
import { createOneOffCost, type OneOffCost, type Reserve } from '../trip/trip-plan';
import { type AppData, parseAppData } from './app-data';
import {
  COST_LABELS,
  GOAL_TYPE_LABELS,
  goalSheetName,
  KIND_LABELS,
  SETTINGS_FIELDS,
  SHEETS,
  TECHNICAL_KINDS,
  TRIP_FIELDS,
  YES,
  YIELD_LABELS,
} from './workbook-layout';

// Lê a planilha exportada pelo app, também depois de mexida no Excel: linhas novas, apagadas,
// copiadas ou fora de ordem. Um erro diz a aba e a linha.

const NOT_FROM_APP = 'A planilha não é uma exportação do MetaTrip.';

// "Saída", "saida" e " SAÍDA " são a mesma coisa
const normalized = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

const isBlank = (value: CellValue) =>
  value === undefined || (typeof value === 'string' && value.trim() === '');

function toDate(value: CellValue, dateOffset: number): IsoDate | undefined {
  if (typeof value === 'number') {
    return serialToDate(value + dateOffset);
  }
  // Data digitada como texto: 28/12/2026 ou 2026-12-28
  const typed = String(value).trim();
  const [, day, month, year] = typed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/) ?? [];
  const iso = year ? `${year}-${month!.padStart(2, '0')}-${day!.padStart(2, '0')}` : typed;
  return isIsoDate(iso) ? iso : undefined;
}

function toMonth(value: CellValue, dateOffset: number): YearMonth | undefined {
  if (typeof value === 'string') {
    const typed = value.trim();
    const [, month, year] = typed.match(/^(\d{1,2})\/(\d{4})$/) ?? [];
    const iso = year ? `${year}-${month!.padStart(2, '0')}` : typed;
    if (isYearMonth(iso)) {
      return iso;
    }
  }
  return toDate(value, dateOffset)?.slice(0, 7);
}

function toNumber(value: CellValue): number | undefined {
  const parsed =
    typeof value === 'string' ? Number(value.replace('%', '').trim().replace(',', '.')) : value;
  return typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : undefined;
}

function toCents(value: CellValue): number {
  return typeof value === 'number' ? Math.round(value * 100) : parseAmount(String(value));
}

// Uma linha, com as células pelo nome da coluna (ou, nas abas de campo e valor, pelo campo)
class Fields {
  private readonly values: ReadonlyMap<string, CellValue>;
  private readonly dateOffset: number;

  constructor(values: ReadonlyMap<string, CellValue>, dateOffset: number) {
    this.values = values;
    this.dateOffset = dateOffset;
  }

  private get(title: string): CellValue {
    const value = this.values.get(normalized(title));
    return isBlank(value) ? undefined : value;
  }

  private read<T>(title: string, convert: (value: CellValue) => T | undefined): T | undefined {
    const value = this.get(title);
    if (value === undefined) {
      return undefined;
    }
    const converted = convert(value);
    if (converted === undefined) {
      throw new DomainError(`"${String(value)}" não serve em "${title}".`);
    }
    return converted;
  }

  required<T>(title: string, value: T | undefined): T {
    if (value === undefined) {
      throw new DomainError(`Falta preencher "${title}".`);
    }
    return value;
  }

  text(title: string): string | undefined {
    const value = this.get(title);
    return value === undefined ? undefined : String(value).trim();
  }

  number(title: string): number | undefined {
    return this.read(title, toNumber);
  }

  date(title: string): IsoDate | undefined {
    return this.read(title, (value) => toDate(value, this.dateOffset));
  }

  month(title: string): YearMonth | undefined {
    return this.read(title, (value) => toMonth(value, this.dateOffset));
  }

  yes(title: string): boolean {
    const value = this.get(title);
    return value === true || normalized(String(value ?? '')) === normalized(YES);
  }

  // Um dos textos de `labels`; devolve a chave dele
  choice<T extends string>(title: string, labels: Readonly<Record<T, string>>): T | undefined {
    return this.read(title, (value) =>
      (Object.keys(labels) as T[]).find(
        (key) => normalized(labels[key]) === normalized(String(value)),
      ),
    );
  }

  currency(title: string): Currency | undefined {
    return this.read(title, (value) => {
      const code = String(value).trim().toUpperCase();
      return isCurrency(code) ? code : undefined;
    });
  }

  // Valor e moeda; sem moeda, vale o real
  amount(title = 'Valor', currencyTitle = 'Moeda'): Money | undefined {
    const value = this.get(title);
    return value === undefined
      ? undefined
      : money(toCents(value), this.currency(currencyTitle) ?? 'BRL');
  }

  category(kind: TransactionKind): Category | undefined {
    const options = Object.fromEntries(
      categoriesFor(kind).map((option) => [option, CATEGORY_LABELS[option]]),
    ) as Record<Category, string>;
    return this.choice('Categoria', options);
  }

  reserve(): Reserve {
    const amount = this.amount('Reserva (valor)', 'Moeda da reserva');
    if (amount) {
      return { kind: 'fixed', amount };
    }
    const percent = this.number('Reserva (%)');
    return percent ? { kind: 'percent', percent } : { kind: 'none' };
  }
}

export type WorkbookContent = {
  readonly sheets: readonly SheetContent[];
  // Dias a somar às datas do arquivo (planilhas que contam a partir de 1904)
  readonly dateOffset: number;
};

export function importWorkbook(content: WorkbookContent, createId: () => string): AppData {
  const { dateOffset } = content;
  const rowsOf = (name: string): readonly SheetRow[] | undefined =>
    content.sheets.find((sheet) => normalized(sheet.name) === normalized(name))?.rows;

  // Roda `read` em cada linha preenchida de uma aba com cabeçalho
  const eachRow = <T>(name: string, read: (fields: Fields) => T): T[] => {
    const [header, ...rows] = rowsOf(name) ?? [];
    const titles = (header?.values ?? []).map((title) => normalized(String(title ?? '')));
    return rows
      .filter((row) => !row.values.every(isBlank))
      .map((row) => {
        try {
          return read(
            new Fields(new Map(titles.map((title, i) => [title, row.values[i]])), dateOffset),
          );
        } catch (failure) {
          if (failure instanceof DomainError) {
            throw new DomainError(`Aba ${name}, linha ${row.number}: ${failure.message}`);
          }
          throw failure;
        }
      });
  };

  // Aba de campo e valor: cada linha é um campo
  const fieldList = <T>(name: string, read: (fields: Fields) => T): T => {
    const fields = new Fields(
      new Map(
        (rowsOf(name) ?? []).map((row) => [normalized(String(row.values[0] ?? '')), row.values[1]]),
      ),
      dateOffset,
    );
    try {
      return read(fields);
    } catch (failure) {
      if (failure instanceof DomainError) {
        throw new DomainError(`Aba ${name}: ${failure.message}`);
      }
      throw failure;
    }
  };

  const version = fieldList(SHEETS.settings, (fields) => fields.number(SETTINGS_FIELDS.version));
  if (version === undefined || !rowsOf(SHEETS.transactions) || !rowsOf(SHEETS.goals)) {
    throw new DomainError(NOT_FROM_APP);
  }

  // Quem copia uma linha no Excel copia junto o id escondido: a cópia ganha um novo
  const uniqueIds = () => {
    const used = new Set<string>();
    return (id: string | undefined): { id: string; isNew: boolean } => {
      const isNew = id === undefined || used.has(id);
      const chosen = isNew ? createId() : id;
      used.add(chosen);
      return { id: chosen, isNew };
    };
  };

  // O que o app sabe e não aparece nas abas: contas canceladas ou adiadas e rendimento apurado
  const overrides: Record<string, RecurringOverride> = {};
  const settled = new Map<string, { date: IsoDate; earned: Money[] }>();
  eachRow(SHEETS.technical, (fields) => {
    const key = fields.required('Chave', fields.text('Chave'));
    const kind = fields.required('Tipo', fields.choice('Tipo', TECHNICAL_KINDS));
    if (kind === 'skipped') {
      overrides[key] = { skipped: true };
      return;
    }
    const date = fields.required('Data', fields.date('Data'));
    if (kind === 'postponed') {
      overrides[key] = { postponedTo: date };
      return;
    }
    const current = settled.get(key) ?? { date, earned: [] };
    const cents = fields.number('Centavos');
    if (cents !== undefined) {
      current.earned.push(money(cents, fields.required('Moeda', fields.currency('Moeda'))));
    }
    settled.set(key, current);
  });

  let mainGoalId: string | undefined;
  let goals: Goal[] = [];
  const goalId = uniqueIds();
  eachRow(SHEETS.goals, (fields) => {
    const type = fields.required('Tipo', fields.choice<GoalType>('Tipo', GOAL_TYPE_LABELS));
    const { id } = goalId(fields.text('id'));
    const yieldKind = fields.choice('Rendimento', YIELD_LABELS);
    const down = fields.number('Entrada (%)');
    const goal = parseGoal({
      id,
      type,
      name: fields.text('Nome'),
      plan: {
        value: fields.amount(),
        payment: down ? { kind: 'down', percent: down } : { kind: 'full' },
        reserve: fields.reserve(),
        deadline: fields.month('Prazo'),
        confirmed: fields.yes('Confirmado'),
      },
      ...(yieldKind
        ? {
            yield: {
              kind: yieldKind,
              percent: fields.required('Taxa (%)', fields.number('Taxa (%)')),
            },
          }
        : {}),
      settled: settled.get(id),
    });
    goals = addGoal(goals, goal);
    if (mainGoalId === undefined && fields.yes('Principal')) {
      mainGoalId = id;
    }
  });

  // A meta de uma linha: vale o nome que aparece; o id escondido só desempata nomes iguais
  const goalOf = (fields: Fields): string | undefined => {
    const name = fields.text('Meta');
    if (name === undefined) {
      return undefined;
    }
    const named = goals.filter((goal) => normalized(goalSheetName(goal)) === normalized(name));
    const goal = findGoal(named, fields.text('id da meta')) ?? named[0];
    if (!goal) {
      throw new DomainError(`A meta "${name}" não está na aba ${SHEETS.goals}.`);
    }
    return goal.id;
  };

  const transactionId = uniqueIds();
  const transactions = eachRow(SHEETS.transactions, (fields) => {
    const kind = fields.required('Tipo', fields.choice('Tipo', KIND_LABELS));
    const { id, isNew } = transactionId(fields.text('id'));
    return createTransaction({
      id,
      kind,
      amount: fields.required('Valor', fields.amount()),
      date: fields.required('Data', fields.date('Data')),
      description: fields.text('Descrição'),
      category: fields.category(kind),
      external: fields.yes('Já tinha guardado'),
      goalId: movesGoalFund(kind) ? goalOf(fields) : undefined,
      // Uma cópia não confirma de novo a mesma conta fixa
      sourceKey: isNew ? undefined : fields.text('origem'),
    });
  });

  const dueKind = (fields: Fields): DueKind =>
    fields.required(
      'Tipo',
      fields.choice<DueKind>('Tipo', {
        income: KIND_LABELS.income,
        expense: KIND_LABELS.expense,
      }),
    );

  const installmentId = uniqueIds();
  const installmentPurchases = eachRow(SHEETS.installments, (fields) =>
    createInstallmentPurchase({
      id: installmentId(fields.text('id')).id,
      amount: fields.required('Valor total', fields.amount('Valor total')),
      count: fields.required('Parcelas', fields.number('Parcelas')),
      firstDate: fields.required('1ª parcela', fields.date('1ª parcela')),
      description: fields.text('Descrição'),
      category: fields.category('expense'),
    }),
  );

  const plannedId = uniqueIds();
  const plannedEntries = eachRow(SHEETS.planned, (fields) => {
    const kind = dueKind(fields);
    return createPlannedEntry({
      id: plannedId(fields.text('id')).id,
      kind,
      amount: fields.required('Valor', fields.amount()),
      dueDate: fields.required('Data', fields.date('Data')),
      description: fields.text('Descrição'),
      category: fields.category(kind),
    });
  });

  const recurringId = uniqueIds();
  const recurringItems = eachRow(SHEETS.recurring, (fields) => {
    const kind = dueKind(fields);
    return createRecurringItem({
      id: recurringId(fields.text('id')).id,
      kind,
      amount: fields.required('Valor', fields.amount()),
      description: fields.text('Descrição'),
      category: fields.category(kind),
      dayOfMonth: fields.required('Dia', fields.number('Dia')),
      startMonth: fields.required('Início', fields.month('Início')),
      endMonth: fields.month('Fim'),
    });
  });

  // Um gasto mensal que muda de valor ocupa uma linha por valor, todas com o mesmo id e nome
  type MonthlyRow = {
    id: string;
    name: string;
    versions: { fromMonth: number; amount: Money }[];
    startMonth: number;
    endMonth?: number;
  };
  const monthlyCosts: MonthlyRow[] = [];
  const oneOffCosts: OneOffCost[] = [];
  const extraCosts = new Map<string, OneOffCost[]>();
  const costId = uniqueIds();
  eachRow(SHEETS.costs, (fields) => {
    const kind = fields.required('Gasto', fields.choice('Gasto', COST_LABELS));
    const name = fields.required('Nome', fields.text('Nome'));
    const amount = fields.required('Valor', fields.amount());
    const rawId = fields.text('id');
    if (kind !== 'monthly') {
      const cost = createOneOffCost({ id: costId(rawId).id, name, amount });
      if (kind === 'oneOff') {
        oneOffCosts.push(cost);
      } else {
        const owner = fields.required('Meta', goalOf(fields));
        extraCosts.set(owner, [...(extraCosts.get(owner) ?? []), cost]);
      }
      return;
    }
    const startMonth = fields.number('Primeiro mês') ?? 1;
    const fromMonth = fields.number('A partir do mês') ?? startMonth;
    const known = monthlyCosts.find(
      (cost) =>
        cost.id === rawId &&
        cost.name === name &&
        !cost.versions.some((version) => version.fromMonth === fromMonth),
    );
    if (known) {
      known.versions.push({ fromMonth, amount });
      known.versions.sort((a, b) => a.fromMonth - b.fromMonth);
      return;
    }
    monthlyCosts.push({
      id: costId(rawId).id,
      name,
      versions: [{ fromMonth, amount }],
      startMonth,
      endMonth: fields.number('Último mês'),
    });
  });

  const trip = fieldList(SHEETS.trip, (fields) => ({
    destination: fields.text(TRIP_FIELDS.destination),
    months: fields.number(TRIP_FIELDS.months),
    departureMonth: fields.month(TRIP_FIELDS.departureMonth),
    reserve: fields.reserve(),
    confirmed: fields.yes(TRIP_FIELDS.confirmed),
    startedAt: fields.date(TRIP_FIELDS.startedAt),
  }));
  const settings = fieldList(SHEETS.settings, (fields) => ({
    displayCurrency: fields.currency(SETTINGS_FIELDS.displayCurrency),
    foreignCurrency: fields.currency(SETTINGS_FIELDS.foreignCurrency),
    feePercent: fields.number(SETTINGS_FIELDS.feePercent),
    lastBackupAt: fields.date(SETTINGS_FIELDS.lastBackupAt),
  }));

  // Passa pela mesma leitura do backup, que confere o conjunto e a versão
  return parseAppData({
    version,
    settings,
    transactions,
    installmentPurchases,
    plannedEntries,
    recurringItems,
    recurringOverrides: overrides,
    goals: goals.map((goal) =>
      goal.type === 'trip'
        ? goal
        : { ...goal, plan: { ...goal.plan, extraCosts: extraCosts.get(goal.id) ?? [] } },
    ),
    mainGoalId,
    trip: { ...trip, monthlyCosts, oneOffCosts },
  });
}
