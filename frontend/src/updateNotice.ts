import type { KeyValueStore } from '@financ-trip/backend';

// Aviso de novidades: uma carta que aparece uma vez por versão, ao abrir o app, só para quem já
// usava o app antes dela. Quem instala agora começa sem carta; a próxima que vir é a da versão
// seguinte que tiver uma. Versões sem carta (correções pequenas) não mostram nada.

export type UpdateNotice = {
  readonly version: string;
  readonly date: string;
  readonly title: string;
  readonly greeting: string;
  readonly opening: readonly string[];
  // Uma carta de votos não traz lista de novidades
  readonly listIntro?: string;
  readonly novelties?: readonly string[];
  readonly farewell: string;
  readonly signature: string;
  readonly role: string;
  // Espera a pessoa abrir o app, mesmo que até lá saia a carta de outra versão
  readonly lasting?: boolean;
};

export const UPDATE_NOTICES: readonly UpdateNotice[] = [
  {
    version: '2.4.0',
    date: 'Virada de 2026 para 2027',
    title: 'Votos de Ano Novo',
    greeting: 'Prezado(a) usuário(a),',
    opening: [
      'Encerramos 2026 com gratidão a quem confiou seus planos ao MetaTrip desde o começo.',
      'Que 2027 traga saúde, boas viagens e metas batidas. Feliz ano novo!',
    ],
    farewell: 'Com carinho,',
    signature: 'Mrs. Campanerd',
    role: 'CEO do MetaTrip',
    lasting: true,
  },
  {
    version: '2.3.0',
    date: 'Dezembro de 2026',
    title: 'Comunicado aos Usuários Pioneiros',
    greeting: 'Prezado(a) usuário(a),',
    opening: [
      'É com orgulho que apresentamos a versão 2.3 do MetaTrip, que reúne três novidades de uma só vez: o dinheiro que rende, a viagem que começa e os dados em planilha.',
    ],
    listIntro: 'Eis as novidades desta edição:',
    novelties: [
      'Rendimento por meta: % do CDI ou taxa ao ano.',
      'Ajuste do saldo pelo que o banco mostra.',
      'Projeção e “quanto guardar” contando os juros.',
      'No mês da ida, o plano da viagem vira o controle do mês.',
      'Exportação para Excel, uma aba por assunto.',
      'Planilha editada volta para o app, com desfazer.',
      '% da meta principal no ícone; no iPhone, ative em Ajustes.',
    ],
    farewell: 'Atenciosamente,',
    signature: 'Mrs. Campanerd',
    role: 'CEO do MetaTrip',
  },
  {
    version: '2.0.0',
    date: 'Dezembro de 2026',
    title: 'Comunicado aos Usuários Pioneiros',
    greeting: 'Prezado(a) usuário(a),',
    opening: [
      'É com imensa satisfação que anunciamos a versão 2.0 do MetaTrip, a maior desde a sua fundação.',
      'Vossa Senhoria, que nos acompanha desde os primeiros passos, merece conhecer em primeira mão as mudanças desta edição.',
    ],
    listIntro: 'Eis as novidades desta edição:',
    novelties: [
      'Várias metas, cada uma com sua caixinha.',
      'Sua meta atual virou a primeira da lista, com tudo que já foi guardado.',
      'Resgate de uma meta de volta para o saldo do mês.',
      'Compras parceladas, cada parcela no seu mês.',
      'Projeção do mês em que a meta é batida.',
      'Quanto guardar por mês para chegar no prazo.',
      'Simulação da viagem com outro valor.',
      'Qualquer moeda no botão do topo.',
    ],
    farewell: 'Atenciosamente,',
    signature: 'Mrs. Campanerd',
    role: 'CEO do MetaTrip',
  },
  {
    version: '1.2.0',
    date: 'Dezembro de 2026',
    title: 'Comunicado aos Usuários Pioneiros',
    greeting: 'Prezado(a) usuário(a),',
    opening: [
      'É com grande satisfação que nos dirigimos a Vossa Senhoria por ocasião do lançamento da versão 1.2 do MetaTrip.',
      'Coube-lhe a sorte de integrar o seleto grupo que usa o aplicativo antes de todos. A pessoas tão especiais, cuja ajuda tem sido inestimável, nosso mais sincero agradecimento.',
    ],
    listIntro: 'Eis as novidades desta edição:',
    novelties: [
      'Plano da meta recolhido ao confirmar.',
      'Plano próprio para carro, imóvel e outra.',
      'Tipo de meta trocado só em Ajustes, com confirmação.',
      'Círculo da meta do vermelho ao verde.',
      'Lançar e confirmar em tela cheia no iPhone.',
      'Quadro “Sobre o MetaTrip” em Ajustes.',
    ],
    farewell: 'Atenciosamente,',
    signature: 'Mrs. Campanerd',
    role: 'CEO do MetaTrip',
  },
];

// Guarda a versão da última carta que a pessoa fechou (ou a instalada quando começou a usar o app)
const SEEN_KEY = 'metatrip:notice-seen';

// Versão no formato 1.2.0, número a número; qualquer outra coisa não é versão
function parseVersion(text: string): number[] | undefined {
  return /^\d+(\.\d+)*$/.test(text) ? text.split('.').map(Number) : undefined;
}

// Negativo se `a` vem antes de `b`, positivo se vem depois, zero se é a mesma (1.10.0 vem depois de 1.9.0)
export function compareVersions(a: string, b: string): number {
  const partsA = parseVersion(a) ?? [];
  const partsB = parseVersion(b) ?? [];
  for (let index = 0; index < Math.max(partsA.length, partsB.length); index++) {
    const difference = (partsA[index] ?? 0) - (partsB[index] ?? 0);
    if (difference !== 0) {
      return Math.sign(difference);
    }
  }
  return 0;
}

function seenVersion(store: KeyValueStore): string | undefined {
  const text = store.getItem(SEEN_KEY);
  return text !== null && parseVersion(text) ? text : undefined;
}

// Sem espaço no aparelho, a carta só volta na próxima abertura; o app segue funcionando
function rememberVersion(store: KeyValueStore, version: string): void {
  try {
    store.setItem(SEEN_KEY, version);
  } catch {
    // Nada a fazer: na pior das hipóteses, a carta aparece de novo
  }
}

// Carta a mostrar agora: entre as que a pessoa ainda não viu, até a versão instalada, valem a mais
// nova das comuns e todas as que esperam (`lasting`), uma de cada vez, da mais antiga para a mais
// nova. Na primeira abertura (sem dados guardados e sem carta vista) não há carta: só fica anotado
// que a pessoa começou nesta versão, para as cartas das versões anteriores nunca aparecerem.
export function noticeOnOpen(
  store: KeyValueStore,
  installed: string,
  hasSavedData: boolean,
  notices: readonly UpdateNotice[] = UPDATE_NOTICES,
): UpdateNotice | undefined {
  const seen = seenVersion(store);
  if (seen === undefined && !hasSavedData) {
    rememberVersion(store, installed);
    return undefined;
  }

  const unseen = notices
    .filter(
      (notice) =>
        compareVersions(notice.version, installed) <= 0 &&
        (seen === undefined || compareVersions(notice.version, seen) > 0),
    )
    .sort((a, b) => compareVersions(a.version, b.version));
  const newest = unseen.filter((notice) => !notice.lasting).at(-1);
  return unseen.find((notice) => notice.lasting || notice === newest);
}

// Ao fechar a carta: ela e as anteriores não voltam mais
export function markNoticeSeen(store: KeyValueStore, version: string): void {
  rememberVersion(store, version);
}
