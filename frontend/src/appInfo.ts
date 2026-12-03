import { version } from '../package.json';

// Versão instalada e endereços do projeto, para o cartão "Sobre o MetaTrip" e o aviso de novidades.
// A versão vem do package.json do frontend e acompanha a release no GitHub (v1.2.0 → 1.2.0).
export const APP_VERSION: string = version;

export const REPOSITORY_URL = 'https://github.com/campanerd/financ-trip';

// Abre uma issue nova já com a versão instalada no texto, para saber de onde veio o problema
export const NEW_ISSUE_URL = `${REPOSITORY_URL}/issues/new?body=${encodeURIComponent(
  `Versão do app: ${APP_VERSION}\nAparelho: \n\nO que aconteceu:\n`,
)}`;
