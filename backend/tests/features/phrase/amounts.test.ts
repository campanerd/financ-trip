import { describe, expect, it } from 'vitest';
import { findAmounts } from '../../../src/features/phrase/amounts';
import { editDistance, fold, tokenize } from '../../../src/features/phrase/fold';

const values = (text: string) => findAmounts(fold(text)).map((span) => span.value);

describe('folding the text', () => {
  it('drops accents and capitals without changing the length', () => {
    expect(fold('Saúde, AÇÃO e Você')).toBe('saude, acao e voce');
    expect(fold('Saúde, AÇÃO e Você')).toHaveLength('Saúde, AÇÃO e Você'.length);
  });

  it('splits money, numbers and words, even glued together', () => {
    expect(tokenize('gastei35 r$45,50').map((token) => token.text)).toEqual([
      'gastei',
      '35',
      'r$',
      '45,50',
    ]);
  });

  it('measures typos, counting two letters swapped as one', () => {
    expect(editDistance('sinco', 'cinco')).toBe(1);
    expect(editDistance('quatro', 'quarto')).toBe(1);
    expect(editDistance('mercado', 'mercado')).toBe(0);
    expect(editDistance('abc', 'xyz')).toBe(3);
  });
});

describe('amounts in digits', () => {
  it('reads the usual ways to write money', () => {
    expect(values('gastei R$45 no mercado')).toEqual([45]);
    expect(values('gastei R$ 45,00')).toEqual([45]);
    expect(values('paguei 12,50 no uber')).toEqual([12.5]);
    expect(values('foram 12.5')).toEqual([12.5]);
    expect(values('recebi 3000 de salário')).toEqual([3000]);
    expect(values('recebi 3.000 de salário')).toEqual([3000]);
    expect(values('recebi 1.200,50')).toEqual([1200.5]);
    expect(values('45 reais')).toEqual([45]);
  });

  it('reads thousands written with mil or k', () => {
    expect(values('o aluguel foi 2 mil')).toEqual([2000]);
    expect(values('ganhei 1,5 mil')).toEqual([1500]);
    expect(values('ganhei 3k')).toEqual([3000]);
  });

  it('reads a number glued to a word', () => {
    expect(values('gastei35 nomercado')).toEqual([35]);
    expect(values('paguei120 de luz')).toEqual([120]);
  });

  it('reads every amount of the message, in order', () => {
    expect(values('paguei 40 de cinema e 25 de lanche hoje')).toEqual([40, 25]);
  });

  it('joins reais and cents', () => {
    expect(values('paguei 5 reais e 50')).toEqual([5.5]);
    expect(values('paguei cinco reais e cinquenta centavos')).toEqual([5.5]);
  });

  it('does not take days, dates, installments or percentages for money', () => {
    expect(values('pago dia 10 o aluguel de 900')).toEqual([900]);
    expect(values('vence em 10/12 e custa 80')).toEqual([80]);
    expect(values('comprei em 3x de 100')).toEqual([100]);
    expect(values('faltam 5 dias, rendeu 10%')).toEqual([]);
  });
});

describe('amounts written out', () => {
  it('reads units, tens and hundreds', () => {
    expect(values('gastei cinco reais')).toEqual([5]);
    expect(values('gastei quinze')).toEqual([15]);
    expect(values('gastei vinte e cinco')).toEqual([25]);
    expect(values('ganhei cem reais')).toEqual([100]);
    expect(values('ganhei cento e vinte')).toEqual([120]);
    expect(values('ganhei trezentos e cinquenta e sete')).toEqual([357]);
  });

  it('reads thousands', () => {
    expect(values('gastei mil e duzentos reais')).toEqual([1200]);
    expect(values('gastei mil')).toEqual([1000]);
    expect(values('o aluguel foi dois mil e trezentos')).toEqual([2300]);
    expect(values('recebi cinco mil')).toEqual([5000]);
    expect(values('ganhei um milhão')).toEqual([1_000_000]);
    expect(values('mil e um')).toEqual([1001]);
  });

  it('accepts the "e" left out, as people type', () => {
    expect(values('gastar cento cinquenta na taxa')).toEqual([150]);
    expect(values('mil duzentos')).toEqual([1200]);
  });

  it('keeps two numbers apart when they are not one number', () => {
    expect(values('gastei cinco e vinte')).toEqual([5, 20]);
    expect(values('paguei dez de luz e vinte de água')).toEqual([10, 20]);
  });

  it('reads a number with a typo and tells it was a guess', () => {
    const [span] = findAmounts(fold('gastei sinco reais'));

    expect(span?.value).toBe(5);
    expect(span?.fuzzy).toBe(true);
    expect(values('gastei cincoenta')).toEqual([50]);
    expect(values('gastei quinhetos')).toEqual([500]);
    expect(values('gastei duzentoss')).toEqual([200]);
  });

  it('does not tell a number that was written right it was a guess', () => {
    expect(findAmounts(fold('gastei cinco'))[0]?.fuzzy).toBe(false);
  });

  it('keeps short words exact, so a small typo is not taken for a number', () => {
    expect(values('gastei sem nada')).toEqual([]);
    expect(values('gastei dois')).toEqual([2]);
    expect(values('gastei dos')).toEqual([]);
  });

  it('does not take common words that look like numbers', () => {
    expect(values('fui no centro')).toEqual([]);
    expect(values('comprei um cinto')).toEqual([]);
    expect(values('aluguel do quarto')).toEqual([]);
    expect(values('comprei um quadro')).toEqual([]);
    expect(values('comprei tinta')).toEqual([]);
    expect(values('na quarta da semana')).toEqual([]);
    expect(values('constructor')).toEqual([]);
  });

  it('does not take "um" or "uma" alone for an amount, unless it is a real', () => {
    expect(values('comprei um sorvete')).toEqual([]);
    expect(values('paguei um real')).toEqual([1]);
    expect(values('vinte e um')).toEqual([21]);
  });

  it('reads digits and words in the same message', () => {
    expect(values('gastei 35, ontem ganhei cem e depois paguei duzentos')).toEqual([35, 100, 200]);
  });
});
