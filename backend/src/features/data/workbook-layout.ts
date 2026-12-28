import type { SheetColumn } from '../../shared/spreadsheet';
import { isAssetGoal, type Goal, type GoalType } from '../goal/goal';
import type { TransactionKind } from '../ledger/transaction';

// As abas e colunas da planilha, num lugar só: quem exporta e quem importa usam os mesmos nomes

export const SHEETS = {
  summary: 'Resumo',
  transactions: 'Lançamentos',
  installments: 'Parceladas',
  planned: 'Previsões',
  recurring: 'Fixos',
  goals: 'Metas',
  trip: 'Viagem',
  costs: 'Planos',
  settings: 'Ajustes',
  technical: 'Técnico',
} as const;

const column = (title: string, width: number): SheetColumn => ({ title, width });
// Identificadores do app: ficam escondidos, e uma linha nova pode deixá-los em branco
const hidden = (title: string): SheetColumn => ({ title, width: 20, hidden: true });

export const COLUMNS = {
  summary: [
    column('Item', 32),
    column('Total', 18),
    column('Caixinha', 18),
    column('Rendeu', 16),
    column('Falta', 18),
    column('% juntado', 12),
  ],
  transactions: [
    column('Data', 12),
    column('Tipo', 12),
    column('Descrição', 34),
    column('Categoria', 14),
    column('Valor', 16),
    column('Moeda', 9),
    column('Meta', 24),
    column('Já tinha guardado', 18),
    hidden('id'),
    hidden('id da meta'),
    hidden('origem'),
  ],
  installments: [
    column('1ª parcela', 12),
    column('Descrição', 34),
    column('Categoria', 14),
    column('Valor total', 16),
    column('Moeda', 9),
    column('Parcelas', 10),
    hidden('id'),
  ],
  planned: [
    column('Data', 12),
    column('Tipo', 12),
    column('Descrição', 34),
    column('Categoria', 14),
    column('Valor', 16),
    column('Moeda', 9),
    hidden('id'),
  ],
  recurring: [
    column('Tipo', 12),
    column('Descrição', 34),
    column('Categoria', 14),
    column('Valor', 16),
    column('Moeda', 9),
    column('Dia', 7),
    column('Início', 10),
    column('Fim', 10),
    hidden('id'),
  ],
  goals: [
    column('Nome', 24),
    column('Tipo', 12),
    column('Principal', 10),
    column('Valor', 16),
    column('Moeda', 9),
    column('Entrada (%)', 12),
    column('Reserva (valor)', 16),
    column('Moeda da reserva', 17),
    column('Reserva (%)', 12),
    column('Prazo', 10),
    column('Rendimento', 12),
    column('Taxa (%)', 10),
    column('Confirmado', 12),
    hidden('id'),
  ],
  trip: [column('Campo', 24), column('Valor', 24)],
  costs: [
    column('Meta', 24),
    column('Gasto', 10),
    column('Nome', 34),
    column('Valor', 16),
    column('Moeda', 9),
    column('A partir do mês', 16),
    column('Primeiro mês', 13),
    column('Último mês', 12),
    hidden('id'),
    hidden('id da meta'),
  ],
  settings: [column('Campo', 24), column('Valor', 24)],
  technical: [
    column('Tipo', 14),
    column('Chave', 40),
    column('Data', 12),
    column('Centavos', 12),
    column('Moeda', 9),
  ],
} satisfies Record<keyof typeof SHEETS, readonly SheetColumn[]>;

export const KIND_LABELS: Readonly<Record<TransactionKind, string>> = {
  income: 'Entrada',
  expense: 'Saída',
  saving: 'Guardar',
  withdrawal: 'Resgatar',
};

export const GOAL_TYPE_LABELS: Readonly<Record<GoalType, string>> = {
  trip: 'Viagem',
  car: 'Carro',
  property: 'Imóvel',
  other: 'Outra',
};

export const YIELD_LABELS = { cdi: '% do CDI', annual: '% ao ano' } as const;

export const COST_LABELS = { monthly: 'Mensal', oneOff: 'Único', extra: 'Extra' } as const;

// Linhas das abas Viagem e Ajustes, que são uma lista de campo e valor
export const TRIP_FIELDS = {
  destination: 'Destino',
  months: 'Meses de estadia',
  departureMonth: 'Mês da ida',
  reserveAmount: 'Reserva (valor)',
  reserveCurrency: 'Moeda da reserva',
  reservePercent: 'Reserva (%)',
  confirmed: 'Confirmado',
  startedAt: 'Começou em',
} as const;

export const SETTINGS_FIELDS = {
  displayCurrency: 'Moeda de exibição',
  foreignCurrency: 'Moeda do destino',
  feePercent: 'Taxa de câmbio (%)',
  lastBackupAt: 'Último backup',
  version: 'Versão dos dados',
} as const;

export const TECHNICAL_KINDS = {
  skipped: 'cancelada',
  postponed: 'adiada',
  settled: 'apurado',
} as const;

export const YES = 'Sim';
export const NO = 'Não';

// O nome da meta nas abas: só a meta livre tem um nome próprio
export function goalSheetName(goal: Goal): string {
  return isAssetGoal(goal) && goal.name !== undefined ? goal.name : GOAL_TYPE_LABELS[goal.type];
}
