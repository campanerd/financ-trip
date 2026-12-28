import { DomainError } from '../../shared/domain-error';
import { type IsoDate, isIsoDate } from '../../shared/iso-date';
import { type Currency, type Money, money } from '../../shared/money';
import { isRecord, readArray, readMoney } from '../../shared/parse';
import { moveGoalFund } from '../ledger/month-summary';
import { createTransaction, movesGoalFund, type Transaction } from '../ledger/transaction';
import type { CdiHistory } from '../rates/cdi';
import { addToTotals, amountIn, combineTotals, emptyTotals, type Totals } from '../rates/totals';
import type { Goal } from './goal';
import { type GoalYield, growthBetween } from './goal-yield';

// O rendimento já apurado até um dia: a estimativa só conta daí em diante. Fica guardado quando a
// pessoa ajusta o saldo pelo extrato do banco ou muda a taxa "de hoje em diante".
// É o rendimento, e não o saldo, para que todo lançamento continue movendo a caixinha, até um com
// data anterior anotado depois.
export type SettledYield = {
  readonly date: IsoDate;
  // Por moeda; negativo quando o banco mostrou menos do que foi colocado
  readonly earned: readonly Money[];
};

export type GoalBalance = {
  // Tudo que foi colocado na caixinha e tudo que foi resgatado dela
  readonly saved: Totals;
  readonly withdrawn: Totals;
  // O que rendeu até hoje (negativo se o banco mostrou menos do que foi colocado)
  readonly earned: Totals;
  // Quanto há hoje: colocado - resgatado + rendimento
  readonly balance: Totals;
};

const signed = (item: Transaction) =>
  item.kind === 'withdrawal' ? -item.amount.cents : item.amount.cents;

function movesOf(list: readonly Transaction[], goalId: string): Transaction[] {
  return list.filter((item) => movesGoalFund(item.kind) && item.goalId === goalId);
}

const later = (a: IsoDate, b: IsoDate) => (a > b ? a : b);
const earlier = (a: IsoDate, b: IsoDate) => (a < b ? a : b);

// O saldo de uma moeda no fim do dia `today`, sem arredondar: o dinheiro cresce de um lançamento ao
// seguinte. Lançamentos de dias que ainda vão chegar ficam de fora.
function balanceOn(
  goal: Goal,
  moves: readonly Transaction[],
  currency: Currency,
  today: IsoDate,
  cdi: CdiHistory | undefined,
): number {
  const { settled } = goal;
  const events = [
    ...moves
      .filter((item) => item.amount.currency === currency && item.date <= today)
      .map((item) => ({ date: item.date, cents: signed(item) })),
    ...(settled?.earned ?? [])
      .filter((earned) => earned.currency === currency)
      .map((earned) => ({ date: earlier(settled!.date, today), cents: earned.cents })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  let cents = 0;
  let day = events[0]?.date ?? today;
  const growUntil = (date: IsoDate) => {
    // Antes do dia apurado não há o que estimar: o que rendeu até ali já está em `earned`
    const from = settled ? later(day, settled.date) : day;
    if (cents > 0) {
      cents *= growthBetween(goal.yield, from, date, cdi);
    }
    day = date;
  };
  for (const event of events) {
    growUntil(event.date);
    cents += event.cents;
  }
  growUntil(today);
  return cents;
}

function currenciesOf(goal: Goal, moves: readonly Transaction[]): Currency[] {
  return [
    ...new Set([
      ...moves.map((item) => item.amount.currency),
      ...(goal.settled?.earned ?? []).map((earned) => earned.currency),
    ]),
  ];
}

// O que há na caixinha de uma meta hoje, com o rendimento estimado pela taxa e pelas datas
export function goalBalance(
  goal: Goal,
  list: readonly Transaction[],
  today: IsoDate,
  cdi?: CdiHistory,
): GoalBalance {
  const moves = movesOf(list, goal.id);
  let saved = emptyTotals;
  let withdrawn = emptyTotals;
  let balance = emptyTotals;
  for (const item of moves) {
    if (item.kind === 'withdrawal') {
      withdrawn = addToTotals(withdrawn, item.amount);
    } else {
      saved = addToTotals(saved, item.amount);
    }
    // Um lançamento com data futura já conta, como sempre contou, só que ainda sem render
    if (item.date > today) {
      balance = addToTotals(balance, item.amount, item.kind === 'withdrawal' ? -1 : 1);
    }
  }
  for (const currency of currenciesOf(goal, moves)) {
    const cents = Math.round(balanceOn(goal, moves, currency, today, cdi));
    balance = addToTotals(balance, money(cents, currency));
  }
  const earned = combineTotals(combineTotals(balance, saved, -1), withdrawn);
  return { saved, withdrawn, earned, balance };
}

// Apura o rendimento de hoje: o que falta para o que foi colocado chegar a `balance`
function settle(goal: Goal, list: readonly Transaction[], today: IsoDate, balance: Totals): Goal {
  const past = movesOf(list, goal.id).filter((item) => item.date <= today);
  const placed = past.reduce(
    (total, item) => addToTotals(total, item.amount, item.kind === 'withdrawal' ? -1 : 1),
    emptyTotals,
  );
  const earned = combineTotals(balance, placed, -1);
  return {
    ...goal,
    settled: {
      date: today,
      earned: (Object.keys(earned) as Currency[]).map((currency) =>
        money(amountIn(earned, currency), currency),
      ),
    },
  };
}

// O saldo estimado de hoje, sem contar os lançamentos com data futura
function balanceToday(
  goal: Goal,
  list: readonly Transaction[],
  today: IsoDate,
  cdi: CdiHistory | undefined,
): Totals {
  const past = list.filter((item) => item.date <= today);
  return goalBalance(goal, past, today, cdi).balance;
}

// O saldo de hoje passa a ser `actual`, o do extrato. Só mexe na moeda desse valor.
export function adjustGoalBalance(
  goal: Goal,
  list: readonly Transaction[],
  today: IsoDate,
  actual: Money,
  cdi?: CdiHistory,
): Goal {
  if (actual.cents < 0) {
    throw new DomainError('O saldo não pode ser negativo.');
  }
  const estimated = balanceToday(goal, list, today, cdi);
  const difference = actual.cents - amountIn(estimated, actual.currency);
  return settle(goal, list, today, addToTotals(estimated, money(difference, actual.currency)));
}

// Muda a taxa da caixinha (ou tira, com undefined).
// - 'today': vale de hoje em diante, e o que já rendeu fica como está.
// - 'start': vale desde o primeiro depósito, recalculando tudo, sem os ajustes de saldo.
export function changeGoalYield(
  goal: Goal,
  next: GoalYield | undefined,
  since: 'today' | 'start',
  list: readonly Transaction[],
  today: IsoDate,
  cdi?: CdiHistory,
): Goal {
  if (since === 'today' && goal.yield?.kind === 'cdi' && !cdi) {
    // Sem saber quanto rendeu até aqui, fixar o rendimento de hoje perderia o que já rendeu
    throw new DomainError('Ainda falta buscar o CDI. Tente de novo com internet.');
  }
  const base =
    since === 'today' ? settle(goal, list, today, balanceToday(goal, list, today, cdi)) : goal;
  const { yield: _oldYield, settled, ...rest } = base;
  return {
    ...rest,
    ...(next ? { yield: next } : {}),
    ...(since === 'today' && settled ? { settled } : {}),
  };
}

// Passa a caixinha de uma meta para outra, com o que já rendeu. Se alguma das duas rende, o que as
// duas renderam até hoje é apurado na de destino: senão o dinheiro que chega seria recalculado desde
// o começo pela taxa dela.
export function transferGoalFund(
  goals: readonly Goal[],
  list: readonly Transaction[],
  fromId: string,
  toId: string,
  today: IsoDate,
  cdi?: CdiHistory,
): { goals: Goal[]; transactions: Transaction[] } {
  const from = goals.find((goal) => goal.id === fromId);
  const to = goals.find((goal) => goal.id === toId);
  const transactions = moveGoalFund(list, fromId, toId);
  if (!from || !to || ![from, to].some((goal) => goal.yield || goal.settled)) {
    return { goals: [...goals], transactions };
  }
  const together = combineTotals(
    balanceToday(from, list, today, cdi),
    balanceToday(to, list, today, cdi),
  );
  const merged = settle(to, transactions, today, together);
  return { goals: goals.map((goal) => (goal.id === toId ? merged : goal)), transactions };
}

// Um resgate por moeda que está na caixinha: o saldo recebe exatamente o que estava guardado
export function withdrawalsOf(
  fund: Totals,
  goalId: string,
  date: IsoDate,
  createId: () => string,
): Transaction[] {
  return (Object.keys(fund) as Currency[])
    .filter((currency) => amountIn(fund, currency) > 0)
    .map((currency) =>
      createTransaction({
        id: createId(),
        kind: 'withdrawal',
        amount: money(amountIn(fund, currency), currency),
        date,
        goalId,
      }),
    );
}

export function parseSettledYield(raw: unknown): SettledYield | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }
  if (!isIsoDate(raw.date)) {
    throw new DomainError('Rendimento apurado inválido.');
  }
  return {
    date: raw.date,
    earned: readArray(raw.earned, 'settled.earned').map((item) => readMoney(item, 'earned')),
  };
}
