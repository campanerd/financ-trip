// Tudo que o frontend pode usar do backend sai por aqui
export { systemClock } from './shared/clock';
export type { Clock } from './shared/clock';
export { DomainError } from './shared/domain-error';
export {
  addDays,
  addMonths,
  dateInMonth,
  daysInMonth,
  isIsoDate,
  monthsBetween,
  todayIso,
  weekdayOf,
  yearMonthOf,
} from './shared/iso-date';
export type { IsoDate, YearMonth } from './shared/iso-date';
export {
  add,
  FOREIGN_CURRENCIES,
  format,
  isForeignCurrency,
  money,
  subtract,
  zero,
} from './shared/money';
export type { Currency, ForeignCurrency, Money } from './shared/money';
export { amountToInput, maskAmount, maskPastedAmount, parseAmount } from './shared/money-input';

export { canConvert, convert, effectiveRate, ratesFrom } from './features/rates/exchange-rate';
export type { ExchangeRate, Rates, RateSource } from './features/rates/exchange-rate';
export { RateService } from './features/rates/rate-service';
export type { RateResult } from './features/rates/rate-service';
export type { FetchJson, RateCache, RateProvider } from './features/rates/rate-provider';
export { cdiPeriods, latestCdi } from './features/rates/cdi';
export type { CdiCache, CdiHistory, CdiPoint, CdiProvider } from './features/rates/cdi';
export { CdiService } from './features/rates/cdi-service';
export {
  addToTotals,
  amountIn,
  combineTotals,
  emptyTotals,
  isZeroTotals,
  sumMoney,
  totalsIn,
} from './features/rates/totals';
export type { Totals } from './features/rates/totals';

export {
  createTransaction,
  movesGoalFund,
  removeTransaction,
  upsertTransaction,
} from './features/ledger/transaction';
export type { Transaction, TransactionInput, TransactionKind } from './features/ledger/transaction';
export {
  createInstallmentPurchase,
  installmentAmounts,
  installmentKey,
  installmentOf,
  installmentTransactions,
  lastInstallmentMonth,
  MAX_INSTALLMENTS,
  MIN_INSTALLMENTS,
  withInstallments,
} from './features/ledger/installment-purchase';
export type {
  InstallmentPurchase,
  InstallmentPurchaseInput,
} from './features/ledger/installment-purchase';
export {
  CATEGORY_LABELS,
  categoriesFor,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  isCategoryOf,
} from './features/ledger/category';
export type { Category, ExpenseCategory, IncomeCategory } from './features/ledger/category';
export {
  availableBalance,
  categoryTotals,
  summarizeMonth,
  transactionsOfMonth,
  claimUnassignedSavings,
  goalFund,
  moveGoalFund,
} from './features/ledger/month-summary';
export type { CategoryTotal, MonthSummary } from './features/ledger/month-summary';

export { phraseDate } from './features/phrase/phrase-date';
export { readPhrase } from './features/phrase/phrase-reader';
export type { PhraseDay, PhraseWeek, PhraseWhen, ReadItem } from './features/phrase/phrase-reader';

export { removeById, upsertById } from './shared/collections';
export { createPlannedEntry } from './features/dues/planned-entry';
export type { DueKind, PlannedEntry, PlannedEntryInput } from './features/dues/planned-entry';
export { createRecurringItem } from './features/dues/recurring-item';
export type { RecurringItem, RecurringItemInput } from './features/dues/recurring-item';
export {
  confirmDue,
  dismissDue,
  duesOfMonth,
  emptyDues,
  expectedTotals,
  pendingDues,
  postponeDue,
} from './features/dues/dues';
export type { DueItem, DuesState, RecurringOverride } from './features/dues/dues';

export {
  changeCostFrom,
  costForMonth,
  createOneOffCost,
  createTripCost,
  defaultTripPlan,
  MAX_TRIP_MONTHS,
  renameTripCost,
  tripPlanFilled,
  withDepartureMonth,
  withDestination,
  withMonths,
  withReserve,
} from './features/trip/trip-plan';
export type {
  CostVersion,
  OneOffCost,
  Reserve,
  TripCost,
  TripCostInput,
  TripPlan,
} from './features/trip/trip-plan';
export { monthTotals, tripGoal, tripSchedule, tripStatus } from './features/trip/trip-goal';
export type { TripGoal, TripMonth, TripStatus } from './features/trip/trip-goal';
export { simulateTrip } from './features/trip/trip-simulation';
export type { TripSimulation } from './features/trip/trip-simulation';

export {
  addGoal,
  ASSET_GOAL_TYPES,
  availableGoalTypes,
  createGoal,
  findGoal,
  GOAL_TYPES,
  isAssetGoal,
  isGoalType,
  mainGoalOf,
  MAX_GOAL_NAME_LENGTH,
  removeGoal,
  renameGoal,
  SINGLE_GOAL_TYPES,
  updateGoalPlan,
} from './features/goal/goal';
export type {
  AssetGoalItem,
  AssetGoalType,
  Goal,
  GoalType,
  NewGoal,
  TripGoalItem,
} from './features/goal/goal';
export {
  assetGoal,
  assetPlanFilled,
  defaultAssetPlan,
  defaultAssetPlans,
  withAssetDeadline,
  withAssetValue,
  withPayment,
} from './features/goal/asset-plan';
export { buildWorkbook } from './features/data/workbook-export';
export { importWorkbook } from './features/data/workbook-import';
export {
  isOpenGoal,
  reviewTripStart,
  startTrip,
  tripProgress,
  tripStartDue,
} from './features/data/trip-start';
export type {
  TripBill,
  TripProgress,
  TripStartChoices,
  TripStartReview,
} from './features/data/trip-start';
export {
  annualPercent,
  createGoalYield,
  growthBetween,
  MAX_ANNUAL_PERCENT,
  MAX_CDI_PERCENT,
  monthlyGrowth,
} from './features/goal/goal-yield';
export type { GoalYield } from './features/goal/goal-yield';
export {
  adjustGoalBalance,
  changeGoalYield,
  goalBalance,
  transferGoalFund,
  withdrawalsOf,
} from './features/goal/goal-balance';
export type { GoalBalance, SettledYield } from './features/goal/goal-balance';
export { monthlySaving } from './features/goal/monthly-saving';
export type { MonthlySaving } from './features/goal/monthly-saving';
export {
  averageSaving,
  MAX_PROJECTED_MONTHS,
  projectBalance,
  projectGoal,
  savingHistory,
} from './features/goal/projection';
export type { FundGrowth, Projection, SavingHistory } from './features/goal/projection';
export { confirmPlan, unconfirmPlan } from './features/goal/plan-confirmation';
export type { ConfirmablePlan } from './features/goal/plan-confirmation';
export type { AssetGoal, AssetPlan, AssetPlans, Payment } from './features/goal/asset-plan';

export {
  defaultSettings,
  withDisplayCurrency,
  withFeePercent,
  withForeignCurrency,
  withLastBackup,
} from './features/settings/settings';
export {
  countForeignValues,
  crossRate,
  switchForeignCurrency,
} from './features/data/foreign-currency';
export type { CurrencySwitch } from './features/data/foreign-currency';
export type { Settings } from './features/settings/settings';
export { APP_DATA_VERSION, emptyAppData } from './features/data/app-data';
export type { AppData } from './features/data/app-data';
export {
  BACKUP_REMINDER_DAYS,
  backupFileName,
  backupOverdue,
  daysWithoutBackup,
  exportBackup,
  importBackup,
  spreadsheetFileName,
} from './features/data/backup';

export { AwesomeApiRateProvider } from './infrastructure/rates/awesome-api-rate-provider';
export { BcbCdiProvider } from './infrastructure/rates/bcb-cdi-provider';
export { FallbackRateProvider } from './infrastructure/rates/fallback-rate-provider';
export { FrankfurterRateProvider } from './infrastructure/rates/frankfurter-rate-provider';
export { AppDataRepository } from './infrastructure/storage/app-data-repository';
export { readXlsx } from './infrastructure/spreadsheet/xlsx-reader';
export type { SpreadsheetContent } from './infrastructure/spreadsheet/xlsx-reader';
export { writeXlsx } from './infrastructure/spreadsheet/xlsx-writer';
export { KeyValueCdiCache } from './infrastructure/storage/key-value-cdi-cache';
export { KeyValueRateCache } from './infrastructure/storage/key-value-rate-cache';
export { MemoryStore } from './infrastructure/storage/key-value-store';
export type { KeyValueStore } from './infrastructure/storage/key-value-store';
