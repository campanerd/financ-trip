import { signal } from '@preact/signals';

// Rotas por hash (#/mes): funcionam no GitHub Pages sem configuração de servidor
export type Route = 'summary' | 'month' | 'trip' | 'settings';

const hashes: Record<Route, string> = {
  summary: '#/resumo',
  month: '#/mes',
  trip: '#/viagem',
  settings: '#/ajustes',
};

export function hashFor(route: Route): string {
  return hashes[route];
}

export function routeFromHash(hash: string): Route {
  const found = (Object.keys(hashes) as Route[]).find((route) => hashes[route] === hash);
  return found ?? 'summary';
}

// Rota atual; quem lê `route.value` é redesenhado quando ela muda
export const route = signal<Route>(routeFromHash(window.location.hash));

window.addEventListener('hashchange', () => {
  route.value = routeFromHash(window.location.hash);
});

export function navigate(target: Route): void {
  if (route.value === target) {
    return;
  }
  route.value = target;
  window.location.hash = hashes[target];
  window.scrollTo({ top: 0 });
}
