import { signal } from '@preact/signals';

// Rotas por hash (#/mes): funcionam no GitHub Pages sem configuração de servidor
export type Route = 'summary' | 'month' | 'goals' | 'settings';

const hashes: Record<Route, string> = {
  summary: '#/resumo',
  month: '#/mes',
  goals: '#/metas',
  settings: '#/ajustes',
};

// Endereço antigo da aba da meta, de quando havia uma meta só
const OLD_GOAL_HASH = '#/viagem';

export function hashFor(route: Route, goalId?: string): string {
  return route === 'goals' && goalId
    ? `${hashes.goals}/${encodeURIComponent(goalId)}`
    : hashes[route];
}

export function routeFromHash(hash: string): Route {
  if (hash === OLD_GOAL_HASH || hash.startsWith(`${hashes.goals}/`)) {
    return 'goals';
  }
  const found = (Object.keys(hashes) as Route[]).find((route) => hashes[route] === hash);
  return found ?? 'summary';
}

// A meta aberta na aba Metas (#/metas/<id>); sem ela, a aba mostra a lista
export function goalIdFromHash(hash: string): string | undefined {
  const prefix = `${hashes.goals}/`;
  return hash.startsWith(prefix) ? decodeURIComponent(hash.slice(prefix.length)) : undefined;
}

// Rota atual; quem lê `route.value` é redesenhado quando ela muda
export const route = signal<Route>(routeFromHash(window.location.hash));

export const openGoalId = signal<string | undefined>(goalIdFromHash(window.location.hash));

window.addEventListener('hashchange', () => {
  route.value = routeFromHash(window.location.hash);
  openGoalId.value = goalIdFromHash(window.location.hash);
});

// `goalId`: abre essa meta na aba Metas
export function navigate(target: Route, goalId?: string): void {
  const nextGoal = target === 'goals' ? goalId : undefined;
  if (route.value === target && openGoalId.value === nextGoal) {
    return;
  }
  route.value = target;
  openGoalId.value = nextGoal;
  window.location.hash = hashFor(target, nextGoal);
  window.scrollTo({ top: 0 });
}
