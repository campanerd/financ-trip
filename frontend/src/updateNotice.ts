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
  readonly listIntro: string;
  readonly novelties: readonly string[];
  readonly farewell: string;
  readonly signature: string;
  readonly role: string;
};

export const UPDATE_NOTICES: readonly UpdateNotice[] = [
  {
    version: '2.3.0',
    date: 'Dezembro de 2026',
    title: 'Comunicado aos Usuários Pioneiros',
    greeting: 'Prezado(a) usuário(a),',
    opening: [
      'É com orgulho que apresentamos a versão 2.3 do MetaTrip, a última desta série: os dados de Vossa Senhoria agora viajam também em planilha.',
    ],
    listIntro: 'Eis as novidades desta edição:',
    novelties: [
      'Exportação para Excel, uma aba por assunto.',
      'Planilha editada volta para o app.',
      'Importação com cópia de segurança e desfazer.',
      '% da meta principal no ícone do app.',
      'No iPhone, ative o número em Ajustes.',
    ],
    farewell: 'Atenciosamente,',
    signature: 'Mrs. Campanerd',
    role: 'CEO do MetaTrip',
  },
  {
    version: '2.2.0',
    date: 'Dezembro de 2026',
    title: 'Comunicado aos Usuários Pioneiros',
    greeting: 'Prezado(a) usuário(a),',
    opening: [
      'É com a mala quase pronta que apresentamos a versão 2.2 do MetaTrip: chegado o grande dia, o plano da viagem de Vossa Senhoria passa a ser o controle do mês.',
    ],
    listIntro: 'Eis as novidades desta edição:',
    novelties: [
      'Aviso no Resumo quando chega o mês da ida.',
      'Revisão de tudo que muda, antes de confirmar.',
      'A caixinha da viagem volta para o saldo.',
      'Gastos do plano viram contas fixas.',
      'Contas de casa terminam no mês anterior.',
      'Viagem em andamento, mês a mês.',
    ],
    farewell: 'Atenciosamente,',
    signature: 'Mrs. Campanerd',
    role: 'CEO do MetaTrip',
  },
  {
    version: '2.1.0',
    date: 'Dezembro de 2026',
    title: 'Comunicado aos Usuários Pioneiros',
    greeting: 'Prezado(a) usuário(a),',
    opening: [
      'É com renovada alegria que apresentamos a versão 2.1 do MetaTrip, na qual o dinheiro de Vossa Senhoria passa a trabalhar também dentro do aplicativo.',
    ],
    listIntro: 'Eis as novidades desta edição:',
    novelties: [
      'Rendimento por meta: % do CDI ou taxa ao ano.',
      'CDI do Banco Central, atualizado sozinho.',
      'Quanto já rendeu e quanto deve haver no prazo.',
      'Ajuste do saldo pelo que o banco mostra.',
      'Projeção e “quanto guardar” contando os juros.',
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

// Guarda a versão instalada quando a pessoa fechou a última carta (ou quando começou a usar o app)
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

// Carta a mostrar ao abrir o app: a da versão mais nova, até a instalada, que a pessoa ainda não
// viu. Na primeira abertura (sem dados guardados e sem carta vista) não há carta: só fica anotado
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

  return notices
    .filter(
      (notice) =>
        compareVersions(notice.version, installed) <= 0 &&
        (seen === undefined || compareVersions(notice.version, seen) > 0),
    )
    .reduce<UpdateNotice | undefined>(
      (latest, notice) =>
        latest === undefined || compareVersions(notice.version, latest.version) > 0
          ? notice
          : latest,
      undefined,
    );
}

// Ao fechar a carta: anota a versão instalada, e a carta não volta mais
export function markNoticeSeen(store: KeyValueStore, installed: string): void {
  rememberVersion(store, installed);
}
