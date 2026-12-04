// O que a IA devolve para cada valor achado na mensagem. A IA só lê: diz onde o valor aparece e
// quanto é. Quem decide se é gasto ou entrada, a data e a categoria é o código do app, e quem
// decide o que fazer com cada item (salvar, pedir confirmação) é sempre o app, nunca a IA.

export type PhraseEntry = {
  // O pedaço da mensagem de onde o valor saiu
  readonly excerpt: string;
  // O valor em reais como a IA leu; nulo quando ela não achou um valor que sirva
  readonly amount: number | null;
};

// A resposta da IA não pôde ser lida
export class PhraseReplyError extends Error {}

function parseEntry(raw: unknown): PhraseEntry {
  if (typeof raw !== 'object' || raw === null) {
    throw new PhraseReplyError('Um item da lista da IA não é um objeto.');
  }
  const item = raw as Record<string, unknown>;
  if (typeof item.trecho !== 'string') {
    throw new PhraseReplyError('A IA não escreveu o campo "trecho".');
  }
  if (typeof item.valor !== 'number' || !Number.isFinite(item.valor)) {
    throw new PhraseReplyError('A IA não escreveu o campo "valor" como número.');
  }
  return { excerpt: item.trecho, amount: item.valor > 0 ? item.valor : null };
}

// Lê o JSON que a IA devolveu: `{ "lancamentos": [ { "trecho": "...", "valor": 45 } ] }`
export function parsePhraseReply(reply: string): PhraseEntry[] {
  let data: unknown;
  try {
    data = JSON.parse(reply);
  } catch {
    throw new PhraseReplyError('A IA respondeu algo que não é JSON.');
  }
  const list =
    typeof data === 'object' && data !== null ? (data as Record<string, unknown>).lancamentos : [];
  if (!Array.isArray(list)) {
    throw new PhraseReplyError('A resposta da IA não tem a lista "lancamentos".');
  }
  // Lista vazia vale: a mensagem não falava de dinheiro (um "bom dia", por exemplo)
  return list.map(parseEntry);
}
