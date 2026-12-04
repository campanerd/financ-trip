import { describe, expect, it } from 'vitest';
import { readPhrase } from '../../../src/features/phrase/phrase-reader';

const read = (text: string) => readPhrase(text);
const first = (text: string) => readPhrase(text)[0]!;

describe('reading a phrase: the amount', () => {
  it('gives the amount in cents, one item per amount, in order', () => {
    expect(read('paguei 12,50 no uber').map((item) => item.cents)).toEqual([1250]);
    expect(read('paguei 40 de cinema e 25 de lanche hoje').map((item) => item.cents)).toEqual([
      4000, 2500,
    ]);
  });

  it('finds nothing in a phrase with no money', () => {
    expect(read('bom dia, tudo bem?')).toEqual([]);
    expect(read('')).toEqual([]);
  });

  it('marks an amount read from a word with a typo', () => {
    expect(first('gastei sinco reais no mercado')).toMatchObject({ cents: 500, fuzzy: true });
    expect(first('gastei cinco reais no mercado').fuzzy).toBe(false);
  });

  it('cuts the excerpt of each item, without the separator between them', () => {
    expect(
      read('gastei 35 no mercado, ontem ganhei 100 de freela e depois paguei 20').map(
        (i) => i.excerpt,
      ),
    ).toEqual(['gastei 35 no mercado', 'ontem ganhei 100 de freela', 'paguei 20']);
  });
});

describe('reading a phrase: the kind', () => {
  it('tells an expense, an income and a saving from the verb', () => {
    expect(first('gastei 45 no mercado').kind).toBe('expense');
    expect(first('paguei 120 na conta de luz').kind).toBe('expense');
    expect(first('comprei um tênis por 300').kind).toBe('expense');
    expect(first('recebi 3000 de salário').kind).toBe('income');
    expect(first('ganhei cem reais').kind).toBe('income');
    expect(first('guardei 200 na caixinha').kind).toBe('saving');
    expect(first('poupei 50').kind).toBe('saving');
  });

  it('accepts the verb in any tense and with a typo after the stem', () => {
    expect(first('vou gastar 80').kind).toBe('expense');
    expect(first('gastey 80').kind).toBe('expense');
    expect(first('receberei 500').kind).toBe('income');
    expect(first('reservei 90').kind).toBe('saving');
    expect(first('resevei 90').kind).toBe('saving');
  });

  it('takes the verb closest before the amount', () => {
    expect(first('recebi o pagamento de 500').kind).toBe('income');
    expect(first('ganhei e gastei 70').kind).toBe('expense');
  });

  it('leaves the kind out when the phrase does not say it', () => {
    expect(first('45 reais').kind).toBeUndefined();
    expect(first('o total foi 45').kind).toBeUndefined();
  });

  it('works out the kind from the category when there is no verb', () => {
    expect(first('salário 3000').kind).toBe('income');
    expect(first('mercado 45').kind).toBe('expense');
  });

  it('lets an item with no verb of its own keep the kind of the one before', () => {
    expect(read('paguei 40 de cinema e 25 de lanche').map((item) => item.kind)).toEqual([
      'expense',
      'expense',
    ]);
    expect(read('gastei 35 e ganhei 100').map((item) => item.kind)).toEqual(['expense', 'income']);
  });
});

describe('reading a phrase: the day', () => {
  it('reads today, yesterday, the day before yesterday and tomorrow', () => {
    expect(first('hoje gastei 10')).toMatchObject({ day: 'today', when: 'past' });
    expect(first('gastei 10')).toMatchObject({ day: 'today', when: 'past' });
    expect(first('ontem gastei 10')).toMatchObject({ day: 'yesterday', when: 'past' });
    expect(first('anteontem paguei 80')).toMatchObject({ day: 'dayBeforeYesterday', when: 'past' });
    expect(first('antes de ontem paguei 80').day).toBe('dayBeforeYesterday');
    expect(first('amanhã vou pagar 80')).toMatchObject({ day: 'tomorrow', when: 'future' });
    expect(first('depois de amanhã vou pagar 80').day).toBe('dayAfterTomorrow');
  });

  it('reads the weekdays, with or without "-feira"', () => {
    expect(first('paguei 80 na quarta').day).toBe('wednesday');
    expect(first('paguei 80 na segunda-feira').day).toBe('monday');
    expect(first('paguei 80 no sábado').day).toBe('saturday');
    expect(first('paguei 80 no domingo').day).toBe('sunday');
    expect(first('paguei 80 na terça').day).toBe('tuesday');
  });

  it('reads the week of a weekday', () => {
    expect(first('na quarta da semana que vem vou pagar 80')).toMatchObject({
      day: 'wednesday',
      week: 'next',
      when: 'future',
    });
    expect(first('sexta que vem vou pagar 300')).toMatchObject({ day: 'friday', week: 'next' });
    expect(first('na próxima segunda vou pagar 300')).toMatchObject({
      day: 'monday',
      week: 'next',
    });
    expect(first('paguei 80 na quarta da semana passada')).toMatchObject({
      day: 'wednesday',
      week: 'last',
      when: 'past',
    });
    expect(first('paguei 80 na quarta passada')).toMatchObject({ day: 'wednesday', week: 'last' });
    expect(first('paguei 80 na quarta desta semana')).toMatchObject({
      day: 'wednesday',
      week: 'this',
    });
    expect(first('paguei 80 na quarta').week).toBeUndefined();
  });

  it('tells what has not happened yet from the words of the future', () => {
    expect(first('vou pagar 80 na quarta').when).toBe('future');
    expect(first('tenho que pagar 80 na quarta').when).toBe('future');
    expect(first('preciso pagar 80').when).toBe('future');
    expect(first('pagarei 80 na quarta').when).toBe('future');
    expect(first('paguei 80 na quarta').when).toBe('past');
  });

  it('lets the day said win over the tense', () => {
    expect(first('vou pagar 80 ontem').when).toBe('past');
  });

  it('lets an item with nothing of its own keep the day of the one before', () => {
    const items = read('ontem paguei 40 de cinema e 25 de lanche');

    expect(items.map((item) => item.day)).toEqual(['yesterday', 'yesterday']);
  });

  it('gives an item with its own verb its own day', () => {
    expect(read('ontem gastei 40 e ganhei 25').map((item) => item.day)).toEqual([
      'yesterday',
      'today',
    ]);
  });
});

describe('reading a phrase: the category', () => {
  it('finds the category by the words of the phrase', () => {
    expect(first('gastei 45 no supermercado').category).toBe('food');
    expect(first('gastei 12 no uber').category).toBe('transport');
    expect(first('paguei 900 de aluguel').category).toBe('housing');
    expect(first('paguei 40 de cinema').category).toBe('leisure');
    expect(first('paguei 80 de farmácia').category).toBe('health');
    expect(first('paguei 120 na conta de luz').category).toBe('bills');
    expect(first('paguei 30 de taxa do cartão').category).toBe('bills');
    expect(first('recebi 3000 de salário').category).toBe('salary');
    expect(first('ganhei cem de um freelance').category).toBe('freelance');
    expect(first('ganhei 50 de presente').category).toBe('gift');
    expect(first('recebi 12 de rendimento').category).toBe('yield');
  });

  it('only uses a category that fits the kind', () => {
    // "presente" é de entrada: numa saída, não vale
    expect(first('comprei um presente de 50').category).toBeUndefined();
  });

  it('leaves the category out when no word tells it, and for a saving', () => {
    expect(first('gastei 45 com uma coisa').category).toBeUndefined();
    expect(first('guardei 200 na caixinha').category).toBeUndefined();
    expect(first('guardei 200 do mercado').category).toBeUndefined();
  });

  it('takes the word right after the amount before the ones that came earlier', () => {
    expect(first('depois do mercado paguei 40 de cinema').category).toBe('leisure');
  });

  it('does not confuse the amount-like words with a category', () => {
    expect(first('gastei 45 na gasolina').category).toBe('transport');
  });
});

describe('reading a long phrase with mistakes', () => {
  it('reads the three items of the message with deliberate mistakes', () => {
    const items = read(
      'bom dia, hoje eu gastei 35 no mercado, ontem ganhei cem reais de um freelance e na quarta da semana que vem vou ter que gastar cento cinquenta na taxa do meu cartao',
    );

    expect(items).toEqual([
      {
        excerpt: 'bom dia, hoje eu gastei 35 no mercado',
        cents: 3500,
        kind: 'expense',
        when: 'past',
        day: 'today',
        category: 'food',
        fuzzy: false,
      },
      {
        excerpt: 'ontem ganhei cem reais de um freelance',
        cents: 10000,
        kind: 'income',
        when: 'past',
        day: 'yesterday',
        category: 'freelance',
        fuzzy: false,
      },
      {
        excerpt:
          'na quarta da semana que vem vou ter que gastar cento cinquenta na taxa do meu cartao',
        cents: 15000,
        kind: 'expense',
        when: 'future',
        day: 'wednesday',
        week: 'next',
        category: 'bills',
        fuzzy: false,
      },
    ]);
  });
});
