import type {
  Category,
  PhraseDay,
  PhraseWeek,
  PhraseWhen,
  ReadItem,
  TransactionKind,
} from '@financ-trip/backend';
import type { PhraseEntry } from './reply';

// A bateria do teste: mensagens com a resposta certa ao lado, para medir quanto a IA e o código
// acertam. Misturam o caso simples, números por extenso, erros de digitação, palavras coladas,
// datas, mais de um valor na mesma mensagem e uma mensagem sem dinheiro nenhum.

// Um item certo da frase: o valor em reais e o que o código tem de descobrir
export type Expected = {
  readonly amount: number;
  readonly kind: TransactionKind;
  readonly when: PhraseWhen;
  readonly day: PhraseDay;
  readonly week?: PhraseWeek;
  // Fica de fora quando mais de uma categoria serviria
  readonly category?: Category;
};

export type PhraseSample = {
  readonly id: string;
  // O que cada exemplo mede, para mostrar na tela
  readonly label: string;
  readonly text: string;
  readonly items: readonly Expected[];
  // Só os valores em reais que a IA tem de achar, em qualquer ordem. Vazio: a mensagem não tem dinheiro.
  readonly amounts: readonly number[];
};

// Sem dizer nada, o item é um gasto de hoje
function item(amount: number, extra: Partial<Expected> = {}): Expected {
  return { amount, kind: 'expense', when: 'past', day: 'today', ...extra };
}

function sample(id: string, label: string, text: string, ...items: Expected[]): PhraseSample {
  return { id, label, text, items, amounts: items.map((expected) => expected.amount) };
}

export const SAMPLES: readonly PhraseSample[] = [
  sample('simple', 'Simples', 'gastei R$45 no mercado', item(45, { category: 'food' })),
  sample('decimals', 'Centavos', 'gastei 12,50 no uber', item(12.5, { category: 'transport' })),
  sample(
    'words',
    'Número por extenso',
    'gastei cinco reais no mercado',
    item(5, { category: 'food' }),
  ),
  sample(
    'big-words',
    'Extenso grande',
    'gastei mil e duzentos reais no aluguel',
    item(1200, { category: 'housing' }),
  ),
  sample(
    'typo-word',
    'Extenso com erro',
    'gastei sinco reais no mercado',
    item(5, { category: 'food' }),
  ),
  sample('joined', 'Palavras coladas', 'gastei35 nomercado', item(35, { category: 'food' })),
  sample('bill', 'Conta', 'paguei 120 na conta de luz', item(120, { category: 'bills' })),
  sample(
    'income',
    'Entrada',
    'recebi 3000 de salário',
    item(3000, { kind: 'income', category: 'salary' }),
  ),
  sample('saving', 'Guardar', 'guardei 200 na caixinha', item(200, { kind: 'saving' })),
  sample(
    'yesterday',
    'Ontem',
    'ontem ganhei cem reais de um freela',
    item(100, { kind: 'income', day: 'yesterday', category: 'freelance' }),
  ),
  sample(
    'day-before',
    'Anteontem',
    'anteontem paguei 80 de farmácia',
    item(80, { day: 'dayBeforeYesterday', category: 'health' }),
  ),
  sample(
    'future',
    'Futuro',
    'sexta que vem vou pagar 300 de aluguel',
    item(300, { when: 'future', day: 'friday', week: 'next', category: 'housing' }),
  ),
  sample(
    'two-items',
    'Dois valores',
    'paguei 40 de cinema e 25 de lanche hoje',
    item(40, { category: 'leisure' }),
    item(25, { category: 'food' }),
  ),
  sample(
    'long-message',
    'Mensagem longa, com erros',
    'bom dia, hoje eu gastei 35 no mercado, ontem ganhei cem reais de um freelance e na quarta da semana que vem vou ter que gastar cento cinquenta na taxa do meu cartao',
    item(35, { category: 'food' }),
    item(100, { kind: 'income', day: 'yesterday', category: 'freelance' }),
    item(150, { when: 'future', day: 'wednesday', week: 'next', category: 'bills' }),
  ),
  sample('no-money', 'Sem dinheiro', 'bom dia, tudo bem?'),
];

export type Reading = {
  // Quantos valores a IA achou, comparado com o esperado
  readonly countRight: boolean;
  // Todos os valores certos (e nenhum a mais ou a menos)
  readonly amountsRight: boolean;
  // O que saiu errado, em palavras, para mostrar na tela
  readonly problems: readonly string[];
};

// Confere o que a IA leu com os valores certos. A ordem em que a IA os escreveu não importa.
export function scoreReading(
  entries: readonly PhraseEntry[],
  expected: readonly number[],
): Reading {
  const unused = entries.map((entry) => entry.amount);
  const problems: string[] = [];
  for (const wanted of expected) {
    const index = unused.indexOf(wanted);
    if (index === -1) {
      problems.push(`R$ ${wanted}: a IA não achou esse valor`);
    } else {
      unused.splice(index, 1);
    }
  }
  for (const extra of unused) {
    problems.push(`A IA inventou um valor de R$ ${extra ?? '?'}`);
  }
  return {
    countRight: entries.length === expected.length,
    amountsRight: problems.length === 0,
    problems,
  };
}

export type CodeReading = Reading & {
  // Valor, tipo, data e categoria todos certos
  readonly allRight: boolean;
};

function mismatches(item: ReadItem, expected: Expected): string[] {
  const problems: string[] = [];
  const label = `R$ ${expected.amount}`;
  if (item.kind !== expected.kind) {
    problems.push(`${label}: tipo ${item.kind ?? 'nenhum'} em vez de ${expected.kind}`);
  }
  if (item.when !== expected.when) {
    problems.push(`${label}: ${item.when} em vez de ${expected.when}`);
  }
  if (item.day !== expected.day) {
    problems.push(`${label}: dia ${item.day} em vez de ${expected.day}`);
  }
  if (item.week !== expected.week) {
    problems.push(
      `${label}: semana ${item.week ?? 'nenhuma'} em vez de ${expected.week ?? 'nenhuma'}`,
    );
  }
  if (expected.category !== undefined && item.category !== expected.category) {
    problems.push(
      `${label}: categoria ${item.category ?? 'nenhuma'} em vez de ${expected.category}`,
    );
  }
  return problems;
}

// Confere o que o código leu: os valores e também tipo, data e categoria. Os itens são casados
// pelo valor, então a ordem em que o código os achou não importa.
export function scoreCode(items: readonly ReadItem[], expected: readonly Expected[]): CodeReading {
  const unused = [...items];
  const amountProblems: string[] = [];
  const otherProblems: string[] = [];
  for (const wanted of expected) {
    const index = unused.findIndex((read) => read.cents === Math.round(wanted.amount * 100));
    if (index === -1) {
      amountProblems.push(`R$ ${wanted.amount}: o código não achou esse valor`);
      continue;
    }
    const [read] = unused.splice(index, 1);
    otherProblems.push(...mismatches(read!, wanted));
  }
  for (const extra of unused) {
    amountProblems.push(`O código inventou um valor de R$ ${extra.cents / 100}`);
  }
  const amountsRight = amountProblems.length === 0;
  return {
    countRight: items.length === expected.length,
    amountsRight,
    allRight: amountsRight && otherProblems.length === 0,
    problems: [...amountProblems, ...otherProblems],
  };
}

export type Summary = {
  readonly total: number;
  readonly amountsRight: number;
};

export function summarize(readings: readonly { amountsRight: boolean }[]): Summary {
  return {
    total: readings.length,
    amountsRight: readings.filter((reading) => reading.amountsRight).length,
  };
}
