import {
  CreateMLCEngine,
  deleteModelAllInfoInCache,
  hasModelInCache,
  type MLCEngine,
} from '@mlc-ai/web-llm';
import type { LoadProgress, PhraseModel } from './phraseModel';
import type { PhraseRequest } from './prompt';

// A IA de verdade: WebLLM rodando o modelo Llama 3.2 1B na placa de vídeo do aparelho. Este
// arquivo é carregado só quando a pessoa pede (ver `phraseModel.ts`).

const MODEL_ID = 'Llama-3.2-1B-Instruct-q4f16_1-MLC';
// Uma resposta com vários valores cabe folgada nisto; o limite evita a IA seguir escrevendo sem parar
const MAX_REPLY_TOKENS = 400;

let engine: MLCEngine | undefined;
let loading: Promise<MLCEngine> | undefined;

function loadEngine(onProgress: (progress: LoadProgress) => void): Promise<MLCEngine> {
  if (engine) {
    return Promise.resolve(engine);
  }
  loading ??= CreateMLCEngine(MODEL_ID, {
    initProgressCallback: (report) => onProgress({ fraction: report.progress, text: report.text }),
  })
    .then((created) => {
      engine = created;
      return created;
    })
    .finally(() => {
      loading = undefined;
    });
  return loading;
}

export const webllmModel: PhraseModel = {
  isDownloaded: () => hasModelInCache(MODEL_ID),

  async load(onProgress) {
    await loadEngine(onProgress);
  },

  async read(request: PhraseRequest) {
    if (!engine) {
      throw new Error('A IA ainda não foi carregada.');
    }
    const reply = await engine.chat.completions.create({
      messages: request.messages.map((message) => ({ ...message })) as never,
      // Sem sorteio: a mesma frase tem de dar sempre a mesma resposta
      temperature: 0,
      max_tokens: MAX_REPLY_TOKENS,
      response_format: { type: 'json_object', schema: JSON.stringify(request.schema) },
    });
    return reply.choices[0]?.message.content ?? '';
  },

  async remove() {
    await engine?.unload();
    engine = undefined;
    await deleteModelAllInfoInCache(MODEL_ID);
  },
};
