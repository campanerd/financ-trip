// O script que a IA recebe: o que fazer, o formato da resposta e alguns exemplos. A IA só acha os
// valores em reais da mensagem; o resto (gasto ou entrada, data, categoria) fica com o código.

export type PhraseMessage = {
  readonly role: 'system' | 'user' | 'assistant';
  readonly content: string;
};

export type PhraseRequest = {
  readonly messages: readonly PhraseMessage[];
  // O formato que a resposta é obrigada a seguir (JSON Schema)
  readonly schema: object;
};

// A ordem dos campos é a ordem em que a IA escreve: primeiro o trecho, que ajuda a acertar o valor
const SCHEMA = {
  type: 'object',
  properties: {
    lancamentos: {
      type: 'array',
      items: {
        type: 'object',
        properties: { trecho: { type: 'string' }, valor: { type: 'number' } },
        required: ['trecho', 'valor'],
        additionalProperties: false,
      },
    },
  },
  required: ['lancamentos'],
  additionalProperties: false,
};

const INSTRUCTIONS = [
  'Você lê mensagens curtas sobre dinheiro, escritas em português, e acha cada valor em reais que a pessoa citou.',
  'Responda só com JSON no formato {"lancamentos":[...]}. Um item por valor citado, na ordem da mensagem. Ignore cumprimentos. Se não houver nenhum valor, responda {"lancamentos":[]}.',
  'Campos de cada item:',
  '- trecho: o pedaço curto da mensagem onde aquele valor aparece, copiado como foi escrito.',
  '- valor: o valor em reais, como número (dez reais = 10, duzentos = 200, 12,50 = 12.5). Entenda números escritos por extenso e corrija erros de digitação.',
].join('\n');

type Example = {
  readonly phrase: string;
  readonly items: readonly { readonly trecho: string; readonly valor: number }[];
};

// Exemplos que a IA vê antes da mensagem de verdade. Nenhum deles está na bateria de testes, para
// o resultado não sair "decorado". O exemplo sem valor vem primeiro: no fim, a IA passava a
// responder lista vazia para tudo.
const EXAMPLES: readonly Example[] = [
  { phrase: 'boa tarde, tudo bem?', items: [] },
  {
    phrase: 'paguei R$38 na feira',
    items: [{ trecho: 'paguei R$38 na feira', valor: 38 }],
  },
  {
    phrase: 'gastey cinko reais de pao e ontem recebi 50 da minha tia',
    items: [
      { trecho: 'gastey cinko reais de pao', valor: 5 },
      { trecho: 'ontem recebi 50 da minha tia', valor: 50 },
    ],
  },
  {
    phrase: 'o aluguel foi dois mil e trezentos',
    items: [{ trecho: 'o aluguel foi dois mil e trezentos', valor: 2300 }],
  },
];

export function buildPhraseRequest(phrase: string): PhraseRequest {
  const messages: PhraseMessage[] = [{ role: 'system', content: INSTRUCTIONS }];
  for (const example of EXAMPLES) {
    messages.push({ role: 'user', content: example.phrase });
    messages.push({
      role: 'assistant',
      content: JSON.stringify({ lancamentos: example.items }),
    });
  }
  messages.push({ role: 'user', content: phrase });
  return { messages, schema: SCHEMA };
}
