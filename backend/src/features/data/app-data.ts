import { DomainError } from '../../shared/domain-error';
import { isRecord, readArray } from '../../shared/parse';
import { type AssetPlans, defaultAssetPlans, parseAssetPlans } from '../goal/asset-plan';
import { defaultGoal, type Goal, legacyGoal, parseGoal } from '../goal/goal';
import { parseRecurringOverrides, type RecurringOverride } from '../dues/dues';
import { type PlannedEntry, parsePlannedEntry } from '../dues/planned-entry';
import { parseRecurringItem, type RecurringItem } from '../dues/recurring-item';
import { type InstallmentPurchase, parseInstallmentPurchase } from '../ledger/installment-purchase';
import { parseTransaction, type Transaction } from '../ledger/transaction';
import { defaultSettings, parseSettings, type Settings } from '../settings/settings';
import { defaultTripPlan, parseTripPlan, type TripPlan } from '../trip/trip-plan';

// Versão do formato salvo. Campos novos entram com valor padrão ao ler dados antigos,
// mas a versão sobe quando o formato ganha algo que o app antigo não conhece: assim uma
// versão velha do app (ainda em cache no celular) recusa os dados novos em vez de apagar o que não entende.
// - 1: primeira versão, só a viagem.
// - 2: tipo da meta (`goal`) e plano das metas que não são viagem (`asset`).
// - 3: categoria em lançamentos, previstas e fixos.
// - 4: moeda do destino (`settings.foreignCurrency`), com valores em dólar, libra etc., e destino da viagem.
// - 5: confirmação do plano da meta (`trip.confirmed` e `asset.confirmed`).
// - 6: um plano para cada tipo de bem (`assets.car`, `assets.property`, `assets.other`) no lugar
//   do plano único `asset`.
// - 7: tipo da meta opcional (`goal.type`): uma meta nova fica sem tipo até a pessoa escolher.
// - 8: prazo do plano de carro, imóvel e outra (`assets.<tipo>.deadline`), o mês em que a pessoa
//   quer ter batido a meta.
// - 9: compras parceladas (`installmentPurchases`).
export const APP_DATA_VERSION = 9;

// Primeira versão em que a meta pode estar sem tipo. Antes dela, sem tipo salvo era uma viagem.
const GOAL_TYPE_CHOICE_VERSION = 7;

// Tudo que o usuário cadastra fica aqui. É o que vai para o backup.
export type AppData = {
  readonly version: number;
  readonly settings: Settings;
  readonly transactions: readonly Transaction[];
  // Compras parceladas: as parcelas não ficam em `transactions`, são geradas a partir daqui
  readonly installmentPurchases: readonly InstallmentPurchase[];
  readonly plannedEntries: readonly PlannedEntry[];
  readonly recurringItems: readonly RecurringItem[];
  readonly recurringOverrides: Readonly<Record<string, RecurringOverride>>;
  // Para que serve o dinheiro guardado: decide qual dos planos abaixo vale
  readonly goal: Goal;
  // Plano da viagem (vale quando a meta é uma viagem)
  readonly trip: TripPlan;
  // Planos de carro, imóvel e outra, um para cada tipo (vale o do tipo escolhido)
  readonly assets: AssetPlans;
};

export function emptyAppData(): AppData {
  return {
    version: APP_DATA_VERSION,
    settings: defaultSettings,
    transactions: [],
    installmentPurchases: [],
    plannedEntries: [],
    recurringItems: [],
    recurringOverrides: {},
    goal: defaultGoal,
    trip: defaultTripPlan,
    assets: defaultAssetPlans,
  };
}

// Dados salvos por uma versão anterior do app, que precisam ser atualizados para o formato atual.
// Devolve a versão antiga, ou undefined quando os dados já estão no formato atual.
export function outdatedVersion(raw: unknown): number | undefined {
  if (isRecord(raw) && typeof raw.version === 'number' && raw.version < APP_DATA_VERSION) {
    return raw.version;
  }
  return undefined;
}

export function parseAppData(raw: unknown): AppData {
  if (!isRecord(raw)) {
    throw new DomainError('Os dados não estão no formato do MetaTrip.');
  }
  const version = raw.version ?? APP_DATA_VERSION;
  if (typeof version !== 'number' || version > APP_DATA_VERSION) {
    throw new DomainError('Os dados são de uma versão mais nova do MetaTrip. Atualize o app.');
  }
  return {
    version: APP_DATA_VERSION,
    settings: parseSettings(raw.settings),
    transactions: readArray(raw.transactions, 'transactions').map(parseTransaction),
    installmentPurchases: readArray(raw.installmentPurchases, 'installmentPurchases').map(
      parseInstallmentPurchase,
    ),
    plannedEntries: readArray(raw.plannedEntries, 'plannedEntries').map(parsePlannedEntry),
    recurringItems: readArray(raw.recurringItems, 'recurringItems').map(parseRecurringItem),
    recurringOverrides: parseRecurringOverrides(raw.recurringOverrides),
    // Dados antigos sem tipo de meta (a versão 1 nem tinha meta) viram uma viagem, como sempre foram
    goal: parseGoal(raw.goal, version < GOAL_TYPE_CHOICE_VERSION ? legacyGoal : defaultGoal),
    trip: parseTripPlan(raw.trip),
    assets: parseAssetPlans(raw.assets, raw.asset),
  };
}
