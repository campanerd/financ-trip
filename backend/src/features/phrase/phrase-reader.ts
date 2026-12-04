import type { Category } from '../ledger/category';
import type { TransactionKind } from '../ledger/transaction';
import { findAmounts } from './amounts';
import { editDistance, fold, type Token, tokenize } from './fold';

// Lê uma frase como "hoje gastei 35 no mercado e ontem ganhei cem de um freela" e devolve um item
// por valor citado, com o tipo, o dia e a categoria. Tudo por regras, sem IA: o que não dá para
// descobrir fica de fora (`kind` ou `category` ausentes) para o app perguntar.

export type PhraseWhen = 'past' | 'future';
export type PhraseDay =
  | 'today'
  | 'yesterday'
  | 'dayBeforeYesterday'
  | 'tomorrow'
  | 'dayAfterTomorrow'
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';
export type PhraseWeek = 'last' | 'this' | 'next';

export type ReadItem = {
  // O pedaço da frase de onde o item saiu
  readonly excerpt: string;
  // Valor em centavos, sempre positivo
  readonly cents: number;
  // Gasto, entrada ou guardado; ausente quando a frase não deixa claro
  readonly kind?: TransactionKind;
  // O futuro vira previsão, e não lançamento
  readonly when: PhraseWhen;
  readonly day: PhraseDay;
  // Só quando a frase diz a semana ("quarta da semana que vem"); sem ela, vale o tempo do verbo
  readonly week?: PhraseWeek;
  readonly category?: Category;
  // O valor foi lido de uma palavra com erro de digitação, então vale conferir
  readonly fuzzy: boolean;
};

// ---- Tipo: pelo verbo ----

type KindRule = { readonly kind: TransactionKind; readonly stems: readonly string[] };

// O começo da palavra basta: "gast" pega gastei, gastar, gastou. Começos longos aceitam uma letra errada.
const KIND_RULES: readonly KindRule[] = [
  {
    kind: 'expense',
    stems: ['gast', 'pag', 'compr', 'desembols', 'debit', 'custou', 'torrei', 'saiu', 'perdi'],
  },
  {
    kind: 'income',
    stems: ['ganh', 'receb', 'fatur', 'vend', 'lucr', 'deposit', 'entrou', 'caiu', 'rendeu'],
  },
  { kind: 'saving', stems: ['guard', 'poup', 'reserv', 'separ', 'economiz', 'invest', 'junt'] },
];
// "pagamento" não diz se saiu ou entrou
const NOT_VERBS: ReadonlySet<string> = new Set(['pagamento', 'pagamentos', 'vendedor']);
// Palavras curtas demais para tratar como começo de verbo
const EXACT_VERBS: Readonly<Record<string, TransactionKind>> = { dei: 'expense', doei: 'expense' };

function kindOf(word: string): TransactionKind | undefined {
  if (NOT_VERBS.has(word)) {
    return undefined;
  }
  if (Object.hasOwn(EXACT_VERBS, word)) {
    return EXACT_VERBS[word];
  }
  for (const rule of KIND_RULES) {
    for (const stem of rule.stems) {
      if (word.startsWith(stem)) {
        return rule.kind;
      }
      // Uma letra a mais, a menos ou trocada no começo da palavra
      if (
        stem.length >= 5 &&
        [stem.length - 1, stem.length, stem.length + 1].some(
          (length) => editDistance(word.slice(0, length), stem) <= 1,
        )
      ) {
        return rule.kind;
      }
    }
  }
  return undefined;
}

// ---- Categoria: por palavras da frase ----

type CategoryRule = {
  readonly kind: 'expense' | 'income';
  readonly category: Category;
  // Palavras inteiras
  readonly words: readonly string[];
  // Pedaços que valem dentro de uma palavra ("mercad" pega mercado e supermercado)
  readonly stems: readonly string[];
};

const CATEGORY_RULES: readonly CategoryRule[] = [
  {
    kind: 'expense',
    category: 'food',
    words: ['pao', 'cafe'],
    stems: [
      'mercad',
      'feira',
      'padaria',
      'lanche',
      'restaurante',
      'comida',
      'almoc',
      'jantar',
      'janta',
      'pizza',
      'hamburg',
      'acougue',
      'sorvete',
      'ifood',
      'marmita',
      'hortifruti',
      'cafeteria',
    ],
  },
  {
    kind: 'expense',
    category: 'transport',
    words: ['99', 'metro', 'trem'],
    stems: [
      'uber',
      'taxi',
      'onibus',
      'gasolina',
      'combustivel',
      'estaciona',
      'pedagio',
      'passagem',
      'bilhete',
      'oficina',
      'mecanic',
      'etanol',
    ],
  },
  {
    kind: 'expense',
    category: 'housing',
    words: [],
    stems: ['alugue', 'condomin', 'iptu', 'moradia', 'reforma', 'mobilia', 'imobiliaria'],
  },
  {
    kind: 'expense',
    category: 'leisure',
    words: ['bar', 'game'],
    stems: [
      'cinema',
      'festa',
      'balada',
      'show',
      'netflix',
      'spotify',
      'streaming',
      'passeio',
      'jogo',
      'teatro',
      'ingresso',
      'lazer',
      'cerveja',
    ],
  },
  {
    kind: 'expense',
    category: 'health',
    words: [],
    stems: [
      'farmaci',
      'remedio',
      'medic',
      'consulta',
      'dentist',
      'exame',
      'saude',
      'academia',
      'hospital',
      'psicolog',
      'terapia',
      'vacina',
      'oculos',
    ],
  },
  {
    kind: 'expense',
    category: 'bills',
    words: ['conta', 'contas', 'luz', 'agua', 'gas', 'net'],
    stems: [
      'internet',
      'telefon',
      'celular',
      'boleto',
      'fatura',
      'taxa',
      'cartao',
      'tarifa',
      'energia',
      'assinatura',
      'seguro',
      'imposto',
      'multa',
      'mensalidade',
    ],
  },
  {
    kind: 'income',
    category: 'salary',
    words: ['clt'],
    stems: ['salari', 'holerite', 'contracheque', 'ordenado'],
  },
  {
    kind: 'income',
    category: 'freelance',
    words: [],
    stems: ['freela', 'bico', 'autonom', 'consultoria'],
  },
  {
    kind: 'income',
    category: 'gift',
    words: [],
    stems: ['presente', 'aniversario', 'mesada', 'doacao'],
  },
  {
    kind: 'income',
    category: 'yield',
    words: ['cdb', 'fii'],
    stems: ['rendimento', 'juros', 'dividendo', 'cashback', 'lucro'],
  },
];

function categoryRuleOf(word: string, kind: TransactionKind | undefined): CategoryRule | undefined {
  return CATEGORY_RULES.find(
    (rule) =>
      (kind === undefined || kind === rule.kind) &&
      (rule.words.includes(word) || rule.stems.some((stem) => word.includes(stem))),
  );
}

// ---- Dia e tempo ----

const WEEKDAYS: Readonly<Record<string, PhraseDay>> = {
  segunda: 'monday',
  terca: 'tuesday',
  quarta: 'wednesday',
  quinta: 'thursday',
  sexta: 'friday',
  sabado: 'saturday',
  domingo: 'sunday',
};
const SIMPLE_DAYS: Readonly<Record<string, PhraseDay>> = {
  hoje: 'today',
  ontem: 'yesterday',
  anteontem: 'dayBeforeYesterday',
  amanha: 'tomorrow',
};
const FUTURE_WORDS: ReadonlySet<string> = new Set([
  'vou',
  'vai',
  'vamos',
  'irei',
  'terei',
  'preciso',
  'precisarei',
  'devo',
  'deverei',
]);
const NEXT_WORDS = ['vem', 'proxima', 'proximo', 'seguinte'];
const LAST_WORDS = ['passada', 'passado', 'anterior', 'ultima', 'ultimo'];
const THIS_WORDS = ['essa', 'esta', 'nesta', 'desta', 'neste'];

type DayInfo = { day: PhraseDay; week?: PhraseWeek };

// "-feira" (segunda-feira) não conta como palavra
const isWord = (token: Token) => /^[a-z0-9]+$/.test(token.text) && token.text !== 'feira';

function weekOf(words: readonly string[], index: number): PhraseWeek | undefined {
  const at = (from: number, to: number) => words.slice(Math.max(0, from), to + 1);
  const hasAny = (list: readonly string[], candidates: readonly string[]) =>
    list.some((word) => candidates.includes(word));

  // "quarta da semana que vem", "semana passada"
  const near = at(index - 3, index + 5);
  const semana = near.indexOf('semana');
  if (semana >= 0) {
    const around = near.slice(Math.max(0, semana - 3), semana + 4);
    if (hasAny(around, NEXT_WORDS)) {
      return 'next';
    }
    if (hasAny(around, LAST_WORDS)) {
      return 'last';
    }
    if (hasAny(around, THIS_WORDS)) {
      return 'this';
    }
  }
  // "sexta que vem", "próxima quarta", "quarta passada"
  const before = words[index - 1];
  const after = at(index + 1, index + 2);
  if (NEXT_WORDS.includes(before ?? '') || (after[0] === 'que' && after[1] === 'vem')) {
    return 'next';
  }
  if (LAST_WORDS.includes(before ?? '') || LAST_WORDS.includes(after[0] ?? '')) {
    return 'last';
  }
  return undefined;
}

function dayOf(words: readonly string[]): DayInfo | undefined {
  const after = words.indexOf('amanha');
  if (after > 0 && words[after - 1] === 'de' && words[after - 2] === 'depois') {
    return { day: 'dayAfterTomorrow' };
  }
  const before = words.indexOf('ontem');
  if (before > 1 && words[before - 1] === 'de' && words[before - 2] === 'antes') {
    return { day: 'dayBeforeYesterday' };
  }
  for (const word of words) {
    if (Object.hasOwn(SIMPLE_DAYS, word)) {
      return { day: SIMPLE_DAYS[word]! };
    }
  }
  for (const [index, word] of words.entries()) {
    if (Object.hasOwn(WEEKDAYS, word)) {
      const week = weekOf(words, index);
      return { day: WEEKDAYS[word]!, ...(week ? { week } : {}) };
    }
  }
  return undefined;
}

function isFuture(words: readonly string[], day: DayInfo | undefined): boolean {
  if (day?.day === 'yesterday' || day?.day === 'dayBeforeYesterday' || day?.week === 'last') {
    return false;
  }
  if (day?.day === 'tomorrow' || day?.day === 'dayAfterTomorrow' || day?.week === 'next') {
    return true;
  }
  return words.some(
    (word, index) =>
      FUTURE_WORDS.has(word) ||
      // "tenho que", "ter que"
      (['ter', 'tenho', 'tem'].includes(word) && words[index + 1] === 'que') ||
      // gastarei, receberei, pagarei
      (word.length > 6 && /(?:ar|er|ir)ei$/.test(word)),
  );
}

// ---- A frase inteira ----

const SEPARATORS: ReadonlySet<string> = new Set([
  ',',
  ';',
  '.',
  '!',
  '?',
  '+',
  'e',
  'mais',
  'depois',
]);
const TRIM = /^[\s,;.!?]+|[\s,;.!?]+$/g;

type Clause = { start: number; end: number };

// Corta a frase em um pedaço por valor: entre dois valores, o corte é o último separador
// (vírgula, "e", "mais"...). "gastei 35 no mercado, ontem ganhei 100" vira dois pedaços.
function clausesOf(
  folded: string,
  tokens: readonly Token[],
  amounts: readonly { start: number; end: number }[],
  length: number,
): Clause[] {
  const clauses: Clause[] = [];
  let start = 0;
  amounts.forEach((amount, index) => {
    const next = amounts[index + 1];
    let end = length;
    let nextStart = length;
    if (next) {
      const between = tokens.filter(
        (token) =>
          token.start >= amount.end && token.end <= next.start && SEPARATORS.has(token.text),
      );
      // Separadores seguidos ("e depois") contam como um só
      let from = between.length - 1;
      while (from > 0 && folded.slice(between[from - 1]!.end, between[from]!.start).trim() === '') {
        from--;
      }
      const first = between[from];
      const last = between[between.length - 1];
      // O separador não pertence a nenhum dos dois pedaços
      end = first ? first.start : amount.end;
      nextStart = last ? last.end : amount.end;
    }
    clauses.push({ start, end });
    start = nextStart;
  });
  return clauses;
}

export function readPhrase(input: string): ReadItem[] {
  const text = input.normalize('NFC');
  const folded = fold(text);
  const amounts = findAmounts(folded);
  const tokens = tokenize(folded);
  const items: ReadItem[] = [];

  clausesOf(folded, tokens, amounts, text.length).forEach((clause, index) => {
    const amount = amounts[index]!;
    const own = tokens.filter((token) => token.start >= clause.start && token.end <= clause.end);
    const words = own.filter(isWord).map((token) => token.text);

    // O verbo mais perto antes do valor; se só houver depois, o primeiro
    const verbs = own
      .filter((token) => isWord(token) && !(token.start >= amount.start && token.end <= amount.end))
      .map((token) => ({ token, kind: kindOf(token.text) }))
      .filter((verb) => verb.kind !== undefined);
    const verb =
      verbs.filter((item) => item.token.end <= amount.start).pop() ??
      verbs.find((item) => item.token.start >= amount.end);
    let kind = verb?.kind;

    let day = dayOf(words);
    const continuation = kind === undefined && day === undefined;
    const previous = items[index - 1];
    if (kind === undefined && previous) {
      kind = previous.kind;
    }
    if (continuation && previous) {
      day = { day: previous.day, ...(previous.week ? { week: previous.week } : {}) };
    }
    const dayInfo: DayInfo = day ?? { day: 'today' };
    const future = continuation && previous ? previous.when === 'future' : isFuture(words, day);

    // A categoria é a palavra mais perto depois do valor ("35 no mercado"); senão, antes
    const around = [
      ...own.filter((token) => token.start >= amount.end),
      ...own.filter((token) => token.end <= amount.start).reverse(),
    ].filter(isWord);
    let rule: CategoryRule | undefined;
    for (const token of around) {
      rule = categoryRuleOf(token.text, kind);
      if (rule) {
        break;
      }
    }
    // Sem verbo, a categoria pode dizer o tipo ("salário 3000", "mercado 45")
    if (kind === undefined && rule) {
      kind = rule.kind;
    }

    items.push({
      excerpt: text.slice(clause.start, clause.end).replace(TRIM, ''),
      cents: Math.round(amount.value * 100),
      ...(kind ? { kind } : {}),
      when: future ? 'future' : 'past',
      day: dayInfo.day,
      ...(dayInfo.week ? { week: dayInfo.week } : {}),
      ...(rule && kind !== 'saving' ? { category: rule.category } : {}),
      fuzzy: amount.fuzzy,
    });
  });
  return items;
}
