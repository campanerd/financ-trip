import {
  AppDataRepository,
  AwesomeApiRateProvider,
  BcbCdiProvider,
  CdiService,
  FallbackRateProvider,
  type FetchJson,
  FrankfurterRateProvider,
  type KeyValueStore,
  KeyValueCdiCache,
  KeyValueRateCache,
  MemoryStore,
  RateService,
  systemClock,
} from '@financ-trip/backend';

// Aqui o frontend monta as peças do backend com as do navegador (localStorage e fetch).
// É o equivalente ao registro no DI do CakeBoss.

// Busca JSON com limite de 8 segundos, para o app não ficar esperando uma API fora do ar
export const fetchJson: FetchJson = async (url) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
};

// Em aba anônima o localStorage pode falhar; aí os dados ficam só na memória
function browserStore(): { store: KeyValueStore; persistent: boolean } {
  try {
    const store = window.localStorage;
    store.setItem('metatrip:probe', '1');
    store.removeItem('metatrip:probe');
    return { store, persistent: true };
  } catch {
    return { store: new MemoryStore(), persistent: false };
  }
}

const { store, persistent } = browserStore();

export const storageIsPersistent = persistent;
// O mesmo armazenamento, para o que fica fora dos dados do app (a última carta de novidades vista)
export const deviceStore = store;
export const repository = new AppDataRepository(store, systemClock);
export const rateCache = new KeyValueRateCache(store);
export const rateService = new RateService(
  new FallbackRateProvider([
    new AwesomeApiRateProvider(fetchJson, systemClock),
    new FrankfurterRateProvider(fetchJson, systemClock),
  ]),
  rateCache,
  systemClock,
);
export const cdiCache = new KeyValueCdiCache(store);
export const cdiService = new CdiService(
  new BcbCdiProvider(fetchJson, systemClock),
  cdiCache,
  systemClock,
);
