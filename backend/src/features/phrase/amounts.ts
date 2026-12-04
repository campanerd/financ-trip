import { editDistance, type Token, tokenize } from './fold';

// Acha os valores em reais de um texto já simplificado (ver `fold`): números em dígitos
// ("45", "R$45", "12,50", "1.200,50", "2 mil") e por extenso ("cinco", "mil e duzentos",
// "cento cinquenta"), mesmo com letra errada ("sinco") ou colados em outra palavra ("gastei35").

export type AmountSpan = {
  readonly start: number;
  readonly end: number;
  // Em reais, pode ter centavos
  readonly value: number;
  // Alguma palavra do número foi aceita só por ser parecida ("sinco" por "cinco")
  readonly fuzzy: boolean;
};

type WordKind = 'unit' | 'teen' | 'tens' | 'hundred' | 'thousand' | 'million';
type NumberWord = { readonly value: number; readonly kind: WordKind };

// Sem protótipo: uma palavra como "constructor" não pode ser achada por engano
const WORDS: Record<string, NumberWord> = Object.create(null);
function add(kind: WordKind, entries: Readonly<Record<string, number>>): void {
  for (const [word, value] of Object.entries(entries)) {
    WORDS[word] = { value, kind };
  }
}
add('unit', {
  um: 1,
  uma: 1,
  dois: 2,
  duas: 2,
  tres: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  sete: 7,
  oito: 8,
  nove: 9,
});
add('teen', {
  dez: 10,
  onze: 11,
  doze: 12,
  treze: 13,
  catorze: 14,
  quatorze: 14,
  quinze: 15,
  dezesseis: 16,
  dezeseis: 16,
  dezessete: 17,
  dezesete: 17,
  dezoito: 18,
  dezenove: 19,
  dezanove: 19,
});
add('tens', {
  vinte: 20,
  trinta: 30,
  quarenta: 40,
  cinquenta: 50,
  sessenta: 60,
  setenta: 70,
  oitenta: 80,
  noventa: 90,
});
add('hundred', {
  cem: 100,
  cento: 100,
  duzentos: 200,
  duzentas: 200,
  trezentos: 300,
  trezentas: 300,
  quatrocentos: 400,
  quatrocentas: 400,
  quinhentos: 500,
  quinhentas: 500,
  seiscentos: 600,
  seiscentas: 600,
  setecentos: 700,
  setecentas: 700,
  oitocentos: 800,
  oitocentas: 800,
  novecentos: 900,
  novecentas: 900,
});
add('thousand', { mil: 1000 });
add('million', { milhao: 1_000_000, milhoes: 1_000_000 });

// Palavras do dia a dia parecidas com um número: nunca são aceitas só por parecerem
const NOT_NUMBERS: ReadonlySet<string> = new Set([
  'centro',
  'cinto',
  'cinta',
  'tinta',
  'quarto',
  'quartos',
  'quadro',
  'sento',
  'tento',
]);

// Palavras curtas só valem escritas certas; as longas aceitam uma letra errada (duas, se muito longas)
const FUZZY_CANDIDATES = Object.keys(WORDS).filter((word) => word.length >= 5);

function matchWord(token: string): { word: NumberWord; fuzzy: boolean } | undefined {
  const exact = WORDS[token];
  if (exact) {
    return { word: exact, fuzzy: false };
  }
  if (token.length < 5 || NOT_NUMBERS.has(token) || !/^[a-z]+$/.test(token)) {
    return undefined;
  }
  const limit = token.length >= 9 ? 2 : 1;
  let best: { word: NumberWord; distance: number } | undefined;
  let tie = false;
  for (const candidate of FUZZY_CANDIDATES) {
    if (Math.abs(candidate.length - token.length) > limit) {
      continue;
    }
    const distance = editDistance(token, candidate);
    if (distance > limit) {
      continue;
    }
    const word = WORDS[candidate]!;
    if (!best || distance < best.distance) {
      best = { word, distance };
      tie = false;
    } else if (distance === best.distance && word.value !== best.word.value) {
      tie = true;
    }
  }
  return best && !tie ? { word: best.word, fuzzy: true } : undefined;
}

// Monta números a partir de uma fila de palavras: "mil e duzentos" é 1200, "vinte e cinco" é 25.
// Quando a próxima palavra não continua o número ("cinco e vinte"), começa outro número.
function evaluate(words: readonly { word: NumberWord; index: number }[]) {
  const numbers: { value: number; first: number; last: number }[] = [];
  let total = 0;
  let group = 0;
  // 0 nada ainda, 1 centenas, 2 dezenas, 3 unidades ou 10 a 19
  let stage = 0;
  let thousands = false;
  let first = -1;
  let last = -1;

  const close = () => {
    if (first >= 0) {
      numbers.push({ value: total + group, first, last });
    }
    total = 0;
    group = 0;
    stage = 0;
    thousands = false;
    first = -1;
  };

  for (const { word, index } of words) {
    const continues =
      word.kind === 'unit'
        ? stage <= 2
        : word.kind === 'teen' || word.kind === 'tens'
          ? stage <= 1
          : word.kind === 'hundred'
            ? stage === 0
            : !thousands;
    if (!continues) {
      close();
    }
    if (first < 0) {
      first = index;
    }
    last = index;
    if (word.kind === 'hundred') {
      group += word.value;
      stage = 1;
    } else if (word.kind === 'tens') {
      group += word.value;
      stage = 2;
    } else if (word.kind === 'unit' || word.kind === 'teen') {
      group += word.value;
      stage = 3;
    } else {
      total += (group || 1) * word.value;
      group = 0;
      stage = 0;
      thousands = true;
    }
  }
  close();
  return numbers;
}

// Unidades de medida depois de um número: não é dinheiro ("3 dias", "2 parcelas", "10%")
const NOT_MONEY_AFTER: ReadonlySet<string> = new Set([
  'dia',
  'dias',
  'semana',
  'semanas',
  'mes',
  'meses',
  'ano',
  'anos',
  'hora',
  'horas',
  'h',
  'min',
  'minuto',
  'minutos',
  'vez',
  'vezes',
  'x',
  'parcela',
  'parcelas',
  'kg',
  'km',
  'litro',
  'litros',
  '%',
  '/',
]);

function digitsValue(text: string): number {
  if (/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(text)) {
    return Number(text.replaceAll('.', '').replace(',', '.'));
  }
  if (/^\d+[.,]\d+$/.test(text)) {
    return Number(text.replace(',', '.'));
  }
  return Number(text.replace(/[.,]/g, ''));
}

function digitAmounts(tokens: readonly Token[]): AmountSpan[] {
  const spans: AmountSpan[] = [];
  tokens.forEach((token, index) => {
    if (!/^\d/.test(token.text)) {
      return;
    }
    const before = tokens[index - 1]?.text;
    const after = tokens[index + 1]?.text;
    // "dia 10" é o dia do mês e "10/12" é uma data, não dinheiro
    if (
      before === 'dia' ||
      before === 'dias' ||
      before === '/' ||
      (after && NOT_MONEY_AFTER.has(after))
    ) {
      return;
    }
    let value = digitsValue(token.text);
    let end = token.end;
    // "2 mil", "1,5 mil", "2k", "1 milhao"
    const scale = after === 'mil' || after === 'k' ? 1000 : after?.startsWith('milh') ? 1e6 : 1;
    if (scale > 1 && tokens[index + 1]!.start - token.end <= 1) {
      value *= scale;
      end = tokens[index + 1]!.end;
    }
    if (value > 0) {
      spans.push({ start: token.start, end, value, fuzzy: false });
    }
  });
  return spans;
}

function wordAmounts(tokens: readonly Token[]): AmountSpan[] {
  const spans: AmountSpan[] = [];
  // Fila de palavras de número seguidas, com um "e" no meio quando liga duas delas
  let run: { word: NumberWord; index: number; fuzzy: boolean }[] = [];

  const flush = () => {
    for (const number of evaluate(run)) {
      const parts = run.filter((item) => item.index >= number.first && item.index <= number.last);
      const lone = parts.length === 1 ? parts[0]!.word : undefined;
      const next = tokens[number.last + 1]?.text;
      // "um" e "uma" sozinhos são artigo ("comprei um sorvete"), a menos que venha "real"
      if (lone && lone.value === 1 && next !== 'real' && next !== 'reais') {
        continue;
      }
      spans.push({
        start: tokens[number.first]!.start,
        end: tokens[number.last]!.end,
        value: number.value,
        fuzzy: parts.some((item) => item.fuzzy),
      });
    }
    run = [];
  };

  tokens.forEach((token, index) => {
    const found = matchWord(token.text);
    if (found) {
      run.push({ word: found.word, index, fuzzy: found.fuzzy });
      return;
    }
    const joins =
      token.text === 'e' &&
      run.length > 0 &&
      run[run.length - 1]!.index === index - 1 &&
      matchWord(tokens[index + 1]?.text ?? '') !== undefined;
    if (!joins) {
      flush();
    }
  });
  flush();
  return spans;
}

// "cinco reais e cinquenta" vira 5,50: junta o valor com os centavos que vêm logo depois
function joinCents(spans: readonly AmountSpan[], folded: string): AmountSpan[] {
  const result: AmountSpan[] = [];
  for (const span of spans) {
    const previous = result[result.length - 1];
    if (
      previous &&
      Number.isInteger(previous.value) &&
      span.value < 100 &&
      Number.isInteger(span.value) &&
      /^\s*reais?\s+e\s+$/.test(folded.slice(previous.end, span.start))
    ) {
      const tail = /^\s+centavos?\b/.exec(folded.slice(span.end));
      result[result.length - 1] = {
        start: previous.start,
        end: span.end + (tail ? tail[0].length : 0),
        value: previous.value + span.value / 100,
        fuzzy: previous.fuzzy || span.fuzzy,
      };
    } else {
      result.push(span);
    }
  }
  return result;
}

// Todos os valores do texto simplificado, na ordem em que aparecem
export function findAmounts(folded: string): AmountSpan[] {
  const tokens = tokenize(folded);
  const digits = digitAmounts(tokens);
  // O "mil" de "2 mil" já foi lido junto com o 2: não vale de novo como "mil" sozinho
  const words = wordAmounts(tokens).filter(
    (word) => !digits.some((digit) => word.start < digit.end && digit.start < word.end),
  );
  const spans = [...digits, ...words].sort((a, b) => a.start - b.start);
  return joinCents(spans, folded);
}
