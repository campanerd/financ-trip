import { type IsoDate, yearMonthOf } from '../../shared/iso-date';
import type { Money } from '../../shared/money';
import type { Cell, CellFormat, Sheet } from '../../shared/spreadsheet';
import { assetGoal } from '../goal/asset-plan';
import { findGoal, type Goal, isAssetGoal, mainGoalOf } from '../goal/goal';
import { goalBalance } from '../goal/goal-balance';
import { CATEGORY_LABELS, type Category } from '../ledger/category';
import { withInstallments } from '../ledger/installment-purchase';
import { availableBalance, summarizeMonth } from '../ledger/month-summary';
import type { CdiHistory } from '../rates/cdi';
import type { RateSource } from '../rates/exchange-rate';
import { type Totals, totalsIn } from '../rates/totals';
import { tripGoal, tripStatus } from '../trip/trip-goal';
import type { Reserve } from '../trip/trip-plan';
import type { AppData } from './app-data';
import { isOpenGoal } from './trip-start';
import {
  COLUMNS,
  COST_LABELS,
  goalSheetName,
  GOAL_TYPE_LABELS,
  KIND_LABELS,
  NO,
  SETTINGS_FIELDS,
  SHEETS,
  TECHNICAL_KINDS,
  TRIP_FIELDS,
  YES,
  YIELD_LABELS,
} from './workbook-layout';

// Monta a planilha com tudo que está no app, uma aba por assunto. A aba Resumo é só para ler; as
// outras têm tudo que é preciso para importar de volta.

type Row = (Cell | undefined)[];

const cell = (value: string | number | undefined, format: CellFormat): Cell | undefined =>
  value === undefined || value === '' ? undefined : { value, format };
const text = (value: string | undefined) => cell(value, 'text');
const integer = (value: number | undefined) => cell(value, 'integer');
const percent = (value: number | undefined) => cell(value, 'percent');
const date = (value: string | undefined) => cell(value, 'date');
const month = (value: string | undefined) => cell(value, 'month');
const yesNo = (value: boolean) => text(value ? YES : NO);
const category = (value: Category | undefined) => text(value && CATEGORY_LABELS[value]);

// Valor e moeda, em duas colunas: a moeda também aparece no formato do valor
const amount = (value: Money | undefined): Row => [
  value && cell(value.cents / 100, value.currency),
  text(value?.currency),
];

const reserve = (value: Reserve): Row => [
  ...amount(value.kind === 'fixed' ? value.amount : undefined),
  percent(value.kind === 'percent' ? value.percent : undefined),
];

export type WorkbookContext = {
  readonly today: IsoDate;
  readonly rates?: RateSource;
  readonly cdi?: CdiHistory;
};

function summaryRows(data: AppData, { today, rates, cdi }: WorkbookContext): Row[] {
  const { displayCurrency, feePercent } = data.settings;
  // Sem cotação para converter, a célula fica vazia
  const inDisplay = (totals: Totals) => {
    const value = totalsIn(totals, displayCurrency, rates, feePercent);
    return value && cell(value.cents / 100, value.currency);
  };
  const thisMonth = yearMonthOf(today);
  const ledger = withInstallments(data.transactions, data.installmentPurchases, thisMonth);
  const goalRow = (goal: Goal): Row => {
    const total = isAssetGoal(goal) ? assetGoal(goal.plan).total : tripGoal(data.trip).total;
    const { balance, earned } = goalBalance(goal, data.transactions, today, cdi);
    const status = isOpenGoal(goal, data.trip)
      ? tripStatus(total, balance, displayCurrency, rates, feePercent)
      : undefined;
    return [
      text(goalSheetName(goal)),
      inDisplay(total),
      inDisplay(balance),
      inDisplay(earned),
      status && cell(status.missing.cents / 100, status.missing.currency),
      status && status.goal.cents > 0 ? percent(Math.round(status.progress * 100)) : undefined,
    ];
  };
  return [
    [text('Saldo disponível'), inDisplay(availableBalance(ledger))],
    [text('Sobrou este mês'), inDisplay(summarizeMonth(ledger, thisMonth).result)],
    ...data.goals.map(goalRow),
  ];
}

function goalRows(data: AppData): Row[] {
  const main = mainGoalOf(data.goals, data.mainGoalId);
  return data.goals.map((goal) => {
    const plan = isAssetGoal(goal) ? goal.plan : undefined;
    return [
      text(goalSheetName(goal)),
      text(GOAL_TYPE_LABELS[goal.type]),
      yesNo(goal.id === main?.id),
      ...amount(plan?.value),
      percent(plan?.payment.kind === 'down' ? plan.payment.percent : undefined),
      ...reserve(plan?.reserve ?? { kind: 'none' }),
      month(plan?.deadline),
      text(goal.yield && YIELD_LABELS[goal.yield.kind]),
      percent(goal.yield?.percent),
      // A confirmação da viagem fica na aba dela
      plan && yesNo(plan.confirmed),
      text(goal.id),
    ];
  });
}

function costRows(data: AppData): Row[] {
  const trip = GOAL_TYPE_LABELS.trip;
  return [
    ...data.trip.monthlyCosts.flatMap((cost) =>
      cost.versions.map((version) => [
        text(trip),
        text(COST_LABELS.monthly),
        text(cost.name),
        ...amount(version.amount),
        integer(version.fromMonth),
        integer(cost.startMonth),
        integer(cost.endMonth),
        text(cost.id),
      ]),
    ),
    ...data.trip.oneOffCosts.map((cost) => [
      text(trip),
      text(COST_LABELS.oneOff),
      text(cost.name),
      ...amount(cost.amount),
      undefined,
      undefined,
      undefined,
      text(cost.id),
    ]),
    ...data.goals
      .filter(isAssetGoal)
      .flatMap((goal) =>
        goal.plan.extraCosts.map((cost) => [
          text(goalSheetName(goal)),
          text(COST_LABELS.extra),
          text(cost.name),
          ...amount(cost.amount),
          undefined,
          undefined,
          undefined,
          text(cost.id),
          text(goal.id),
        ]),
      ),
  ];
}

function technicalRows(data: AppData): Row[] {
  return [
    ...Object.entries(data.recurringOverrides).map(([key, override]) =>
      override.skipped
        ? [text(TECHNICAL_KINDS.skipped), text(key)]
        : [text(TECHNICAL_KINDS.postponed), text(key), date(override.postponedTo)],
    ),
    ...data.goals.flatMap(({ id, settled }) => {
      if (!settled) {
        return [];
      }
      const start = [text(TECHNICAL_KINDS.settled), text(id), date(settled.date)];
      // Sem rendimento nenhum, o dia apurado ainda importa: vai numa linha sem valor
      return settled.earned.length === 0
        ? [start]
        : settled.earned.map((earned) => [...start, integer(earned.cents), text(earned.currency)]);
    }),
  ];
}

export function buildWorkbook(data: AppData, context: WorkbookContext): Sheet[] {
  const { trip, settings } = data;
  const fixed = trip.reserve.kind === 'fixed' ? trip.reserve.amount : undefined;
  const nameOf = (goalId: string | undefined) => {
    const goal = findGoal(data.goals, goalId);
    return goal && goalSheetName(goal);
  };
  const sheet = (key: keyof typeof SHEETS, rows: Row[], hidden = false): Sheet => ({
    name: SHEETS[key],
    columns: COLUMNS[key],
    rows,
    ...(hidden ? { hidden } : {}),
  });

  return [
    sheet('summary', summaryRows(data, context)),
    sheet(
      'transactions',
      [...data.transactions]
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((item) => [
          date(item.date),
          text(KIND_LABELS[item.kind]),
          text(item.description),
          category(item.category),
          ...amount(item.amount),
          text(nameOf(item.goalId)),
          item.external ? yesNo(true) : undefined,
          text(item.id),
          text(item.goalId),
          text(item.sourceKey),
        ]),
    ),
    sheet(
      'installments',
      data.installmentPurchases.map((item) => [
        date(item.firstDate),
        text(item.description),
        category(item.category),
        ...amount(item.amount),
        integer(item.count),
        text(item.id),
      ]),
    ),
    sheet(
      'planned',
      data.plannedEntries.map((item) => [
        date(item.dueDate),
        text(KIND_LABELS[item.kind]),
        text(item.description),
        category(item.category),
        ...amount(item.amount),
        text(item.id),
      ]),
    ),
    sheet(
      'recurring',
      data.recurringItems.map((item) => [
        text(KIND_LABELS[item.kind]),
        text(item.description),
        category(item.category),
        ...amount(item.amount),
        integer(item.dayOfMonth),
        month(item.startMonth),
        month(item.endMonth),
        text(item.id),
      ]),
    ),
    sheet('goals', goalRows(data)),
    sheet('trip', [
      [text(TRIP_FIELDS.destination), text(trip.destination)],
      [text(TRIP_FIELDS.months), integer(trip.months)],
      [text(TRIP_FIELDS.departureMonth), month(trip.departureMonth)],
      [text(TRIP_FIELDS.reserveAmount), amount(fixed)[0]],
      [text(TRIP_FIELDS.reserveCurrency), text(fixed?.currency)],
      [
        text(TRIP_FIELDS.reservePercent),
        percent(trip.reserve.kind === 'percent' ? trip.reserve.percent : undefined),
      ],
      [text(TRIP_FIELDS.confirmed), yesNo(trip.confirmed)],
      [text(TRIP_FIELDS.startedAt), date(trip.startedAt)],
    ]),
    sheet('costs', costRows(data)),
    sheet('settings', [
      [text(SETTINGS_FIELDS.displayCurrency), text(settings.displayCurrency)],
      [text(SETTINGS_FIELDS.foreignCurrency), text(settings.foreignCurrency)],
      [text(SETTINGS_FIELDS.feePercent), percent(settings.feePercent)],
      [text(SETTINGS_FIELDS.lastBackupAt), date(settings.lastBackupAt)],
      [text(SETTINGS_FIELDS.version), integer(data.version)],
    ]),
    sheet('technical', technicalRows(data), true),
  ];
}
