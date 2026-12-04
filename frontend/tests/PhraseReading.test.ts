import { MemoryStore } from '@financ-trip/backend';
import { describe, expect, it } from 'vitest';
import { phraseTestOn, setPhraseTest } from '../src/phrase/phraseModel';
import { buildPhraseRequest } from '../src/phrase/prompt';
import { parsePhraseReply, PhraseReplyError, type PhraseEntry } from '../src/phrase/reply';
import { SAMPLES, scoreReading, summarize } from '../src/phrase/samples';

const reply = (...items: object[]) => JSON.stringify({ lancamentos: items });
const entry = (amount: number | null): PhraseEntry => ({ excerpt: 'trecho', amount });

describe('reading the reply of the AI', () => {
  it('reads each excerpt and amount, in the order the AI wrote them', () => {
    const entries = parsePhraseReply(
      reply(
        { trecho: 'gastei R$45 no mercado', valor: 45 },
        { trecho: 'ontem ganhei cem reais', valor: 100 },
        { trecho: 'doze e meio', valor: 12.5 },
      ),
    );

    expect(entries).toEqual([
      { excerpt: 'gastei R$45 no mercado', amount: 45 },
      { excerpt: 'ontem ganhei cem reais', amount: 100 },
      { excerpt: 'doze e meio', amount: 12.5 },
    ]);
  });

  it('accepts a reply with no item: the message did not talk about money', () => {
    expect(parsePhraseReply(reply())).toEqual([]);
  });

  it('takes a zero or negative amount as no amount found', () => {
    expect(parsePhraseReply(reply({ trecho: 'x', valor: 0 }))[0]?.amount).toBeNull();
    expect(parsePhraseReply(reply({ trecho: 'x', valor: -3 }))[0]?.amount).toBeNull();
  });

  it('refuses a reply that is not JSON, has no list or has a field that is not valid', () => {
    expect(() => parsePhraseReply('gastou 45')).toThrow(PhraseReplyError);
    expect(() => parsePhraseReply('{"outra":1}')).toThrow('lancamentos');
    expect(() => parsePhraseReply('[]')).toThrow('lancamentos');
    expect(() => parsePhraseReply('{"lancamentos":["texto"]}')).toThrow('não é um objeto');
    expect(() => parsePhraseReply(reply({ valor: 45 }))).toThrow('"trecho"');
    expect(() => parsePhraseReply(reply({ trecho: 'x', valor: '45' }))).toThrow('"valor"');
    expect(() => parsePhraseReply(reply({ trecho: 'x' }))).toThrow('"valor"');
  });
});

describe('the script given to the AI', () => {
  it('ends with the phrase, after the instructions and the examples', () => {
    const { messages } = buildPhraseRequest('gastei 10');

    expect(messages[0]?.role).toBe('system');
    expect(messages.at(-1)).toEqual({ role: 'user', content: 'gastei 10' });
    // Depois da instrução, os exemplos vêm em pares: frase e resposta
    const examples = messages.slice(1, -1);
    expect(examples.map((message) => message.role)).toEqual(
      examples.map((_, index) => (index % 2 === 0 ? 'user' : 'assistant')),
    );
    for (const message of examples.filter((item) => item.role === 'assistant')) {
      expect(() => parsePhraseReply(message.content)).not.toThrow();
    }
  });

  it('shows the example with no amount first, so the AI does not answer empty to everything', () => {
    const { messages } = buildPhraseRequest('x');

    expect(JSON.parse(messages[2]!.content)).toEqual({ lancamentos: [] });
    for (const message of messages.slice(3, -1).filter((item) => item.role === 'assistant')) {
      expect(parsePhraseReply(message.content).length).toBeGreaterThan(0);
    }
  });

  it('asks only for the amounts, leaving kind, date and category to the code', () => {
    const { messages } = buildPhraseRequest('x');

    expect(messages[0]?.content).toContain('valor');
    expect(messages[0]?.content).not.toContain('categoria');
    expect(messages[0]?.content).not.toContain('"saida"');
  });

  it('never uses a battery phrase as an example, so the result is not memorized', () => {
    const asked = buildPhraseRequest('x')
      .messages.filter((message) => message.role === 'user')
      .map((message) => message.content);

    for (const sample of SAMPLES) {
      expect(asked).not.toContain(sample.text);
    }
  });

  it('forces the shape of the reply: a list of excerpt and amount', () => {
    const { schema } = buildPhraseRequest('x') as {
      schema: {
        required: string[];
        properties: { lancamentos: { items: { properties: object; required: string[] } } };
      };
    };
    const item = schema.properties.lancamentos.items;

    expect(schema.required).toEqual(['lancamentos']);
    expect(Object.keys(item.properties)).toEqual(['trecho', 'valor']);
    expect(item.required).toEqual(['trecho', 'valor']);
  });
});

describe('the test battery', () => {
  it('has the long message with three amounts and deliberate mistakes', () => {
    const long = SAMPLES.find((sample) => sample.id === 'long-message')!;

    expect(long.text).toBe(
      'bom dia, hoje eu gastei 35 no mercado, ontem ganhei cem reais de um freelance e na quarta da semana que vem vou ter que gastar cento cinquenta na taxa do meu cartao',
    );
    expect(long.amounts).toEqual([35, 100, 150]);
  });

  it('covers words, typos, joined words, dates, several amounts and no money at all', () => {
    const ids = SAMPLES.map((sample) => sample.id);

    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(
      expect.arrayContaining(['words', 'typo-word', 'joined', 'future', 'two-items', 'no-money']),
    );
    expect(SAMPLES.find((sample) => sample.id === 'no-money')?.amounts).toEqual([]);
  });
});

describe('scoring a reading', () => {
  it('counts a reading as right when the amounts match', () => {
    expect(scoreReading([entry(45)], [45])).toEqual({
      countRight: true,
      amountsRight: true,
      problems: [],
    });
  });

  it('matches the amounts whatever the order the AI wrote them', () => {
    expect(scoreReading([entry(25), entry(40)], [40, 25]).amountsRight).toBe(true);
  });

  it('fails when an amount is wrong, missing or invented', () => {
    expect(scoreReading([entry(54)], [45]).problems).toEqual([
      'R$ 45: a IA não achou esse valor',
      'A IA inventou um valor de R$ 54',
    ]);
    expect(scoreReading([], [45]).problems).toEqual(['R$ 45: a IA não achou esse valor']);
    const extra = scoreReading([entry(45), entry(7)], [45]);
    expect(extra.amountsRight).toBe(false);
    expect(extra.countRight).toBe(false);
    expect(extra.problems).toEqual(['A IA inventou um valor de R$ 7']);
  });

  it('counts the same amount twice when the message has it twice', () => {
    expect(scoreReading([entry(10)], [10, 10]).amountsRight).toBe(false);
    expect(scoreReading([entry(10), entry(10)], [10, 10]).amountsRight).toBe(true);
  });

  it('takes an item without a valid amount as invented', () => {
    expect(scoreReading([entry(null)], []).problems).toEqual(['A IA inventou um valor de R$ ?']);
  });

  it('is right about a message with no money only when the AI finds nothing', () => {
    expect(scoreReading([], []).amountsRight).toBe(true);
    expect(scoreReading([entry(45)], []).amountsRight).toBe(false);
  });

  it('summarizes how many phrases had the amounts right', () => {
    const right = scoreReading([entry(45)], [45]);
    const wrong = scoreReading([], [45]);

    expect(summarize([right, wrong, right])).toEqual({ total: 3, amountsRight: 2 });
  });
});

describe('the device option', () => {
  it('is off until turned on, and goes back to off', () => {
    const store = new MemoryStore();
    expect(phraseTestOn(store)).toBe(false);

    setPhraseTest(store, true);
    expect(phraseTestOn(store)).toBe(true);

    setPhraseTest(store, false);
    expect(phraseTestOn(store)).toBe(false);
  });

  it('keeps working when the device has no space left', () => {
    const store = new MemoryStore();
    store.setItem = () => {
      throw new Error('QuotaExceededError');
    };

    expect(() => setPhraseTest(store, true)).not.toThrow();
  });
});
