import type { PhraseEntry } from './reply';

// A bateria do teste: mensagens com os valores certos ao lado, para medir quanto a IA acerta.
// Misturam o caso simples, números por extenso, erros de digitação, palavras coladas, datas, mais
// de um valor na mesma mensagem e uma mensagem sem dinheiro nenhum.

export type PhraseSample = {
  readonly id: string;
  // O que cada exemplo mede, para mostrar na tela
  readonly label: string;
  readonly text: string;
  // Os valores em reais que a IA tem de achar, em qualquer ordem. Vazio: a mensagem não tem dinheiro.
  readonly amounts: readonly number[];
};

export const SAMPLES: readonly PhraseSample[] = [
  { id: 'simple', label: 'Simples', text: 'gastei R$45 no mercado', amounts: [45] },
  { id: 'decimals', label: 'Centavos', text: 'gastei 12,50 no uber', amounts: [12.5] },
  { id: 'words', label: 'Número por extenso', text: 'gastei cinco reais no mercado', amounts: [5] },
  {
    id: 'big-words',
    label: 'Extenso grande',
    text: 'gastei mil e duzentos reais no aluguel',
    amounts: [1200],
  },
  {
    id: 'typo-word',
    label: 'Extenso com erro',
    text: 'gastei sinco reais no mercado',
    amounts: [5],
  },
  { id: 'joined', label: 'Palavras coladas', text: 'gastei35 nomercado', amounts: [35] },
  { id: 'bill', label: 'Conta', text: 'paguei 120 na conta de luz', amounts: [120] },
  { id: 'income', label: 'Entrada', text: 'recebi 3000 de salário', amounts: [3000] },
  { id: 'saving', label: 'Guardar', text: 'guardei 200 na caixinha', amounts: [200] },
  { id: 'yesterday', label: 'Ontem', text: 'ontem ganhei cem reais de um freela', amounts: [100] },
  {
    id: 'day-before',
    label: 'Anteontem',
    text: 'anteontem paguei 80 de farmácia',
    amounts: [80],
  },
  {
    id: 'future',
    label: 'Futuro',
    text: 'sexta que vem vou pagar 300 de aluguel',
    amounts: [300],
  },
  {
    id: 'two-items',
    label: 'Dois valores',
    text: 'paguei 40 de cinema e 25 de lanche hoje',
    amounts: [40, 25],
  },
  {
    id: 'long-message',
    label: 'Mensagem longa, com erros',
    text: 'bom dia, hoje eu gastei 35 no mercado, ontem ganhei cem reais de um freelance e na quarta da semana que vem vou ter que gastar cento cinquenta na taxa do meu cartao',
    amounts: [35, 100, 150],
  },
  { id: 'no-money', label: 'Sem dinheiro', text: 'bom dia, tudo bem?', amounts: [] },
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

export type Summary = {
  readonly total: number;
  readonly amountsRight: number;
};

export function summarize(readings: readonly Reading[]): Summary {
  return {
    total: readings.length,
    amountsRight: readings.filter((reading) => reading.amountsRight).length,
  };
}
