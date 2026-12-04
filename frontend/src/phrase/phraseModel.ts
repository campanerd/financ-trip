import type { KeyValueStore } from '@financ-trip/backend';
import type { PhraseRequest } from './prompt';

// A IA que roda dentro do aparelho. Este arquivo só descreve o que o app precisa dela e guarda a
// opção de Ajustes. A biblioteca de verdade (WebLLM, pesada) fica em `webllm.ts` e só é baixada
// quando a pessoa liga a opção e pede para carregar: o app em si continua do mesmo tamanho.

export type LoadProgress = {
  // De 0 a 1
  readonly fraction: number;
  readonly text: string;
};

export type PhraseModel = {
  // O modelo já está guardado no aparelho (carregar não baixa nada de novo)
  isDownloaded(): Promise<boolean>;
  // Baixa, se faltar, e deixa o modelo pronto para ler frases
  load(onProgress: (progress: LoadProgress) => void): Promise<void>;
  // Devolve o texto que a IA respondeu (um JSON, pelo formato exigido)
  read(request: PhraseRequest): Promise<string>;
  // Apaga o modelo do aparelho
  remove(): Promise<void>;
};

// O modelo escolhido e o tamanho do download (conferido na lista de modelos da biblioteca)
export const MODEL_NAME = 'Llama 3.2 1B';
export const MODEL_DOWNLOAD_MB = 705;

// Carrega a biblioteca só na primeira vez que a IA é usada
let real: Promise<PhraseModel> | undefined;
const loadReal = (): Promise<PhraseModel> => {
  real ??= import('./webllm').then((module) => module.webllmModel);
  return real;
};

const lazyModel: PhraseModel = {
  isDownloaded: async () => (await loadReal()).isDownloaded(),
  load: async (onProgress) => (await loadReal()).load(onProgress),
  read: async (request) => (await loadReal()).read(request),
  remove: async () => (await loadReal()).remove(),
};

let current: PhraseModel = lazyModel;

export const phraseModel = (): PhraseModel => current;

// Para os testes trocarem a IA de verdade por uma de mentira
export function usePhraseModel(model: PhraseModel | undefined): void {
  current = model ?? lazyModel;
}

export type AiSupport = 'ok' | 'insecure' | 'no-gpu';

// A IA precisa da placa de vídeo do aparelho (WebGPU), que o navegador só libera em conexão
// segura (https ou localhost)
export function aiSupport(): AiSupport {
  if (!window.isSecureContext) {
    return 'insecure';
  }
  return 'gpu' in navigator ? 'ok' : 'no-gpu';
}

// A opção é do aparelho, e não dos dados do app: um backup restaurado em outro aparelho não liga a
// IA onde o modelo não foi baixado
const OPTION_KEY = 'metatrip:phrase-test';

export function phraseTestOn(store: KeyValueStore): boolean {
  return store.getItem(OPTION_KEY) === '1';
}

export function setPhraseTest(store: KeyValueStore, on: boolean): void {
  try {
    if (on) {
      store.setItem(OPTION_KEY, '1');
    } else {
      store.removeItem(OPTION_KEY);
    }
  } catch {
    // Sem espaço no aparelho: a opção só vale até fechar o app
  }
}
