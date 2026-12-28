import { computed } from '@preact/signals';
import { isInstalled } from './device';
import { currentTripProgress, goalOverviews, mainGoal } from './state/store';

// O número no ícone do app: o % da meta principal (a da estrela)

// O que o ícone deve mostrar: o percentual, nada (sem plano, ou com a viagem já começada) ou
// undefined quando ainda não dá para saber (falta a cotação) e o número que está lá deve ficar
export const badgeValue = computed<number | 'none' | undefined>(() => {
  const main = goalOverviews.value.find(({ goal }) => goal.id === mainGoal.value?.id);
  if (!main || (main.goal.type === 'trip' && currentTripProgress())) {
    return 'none';
  }
  if (!main.status) {
    return undefined;
  }
  return main.status.goal.cents > 0 ? Math.round(main.status.progress * 100) : 'none';
});

type BadgeNavigator = Navigator & {
  setAppBadge?: (count?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

export async function updateIconBadge(value: number | 'none' | undefined): Promise<void> {
  const { setAppBadge, clearAppBadge } = navigator as BadgeNavigator;
  if (value === undefined || !setAppBadge || !clearAppBadge) {
    return;
  }
  try {
    if (value === 'none') {
      await clearAppBadge.call(navigator);
    } else {
      await setAppBadge.call(navigator, value);
    }
  } catch {
    // Sem permissão ou fora do app instalado: o ícone fica sem número, e o app segue igual
  }
}

export type BadgePermission = 'granted' | 'denied' | 'default';

// No iPhone o número só aparece com a permissão de notificações, e só no app instalado.
// undefined: não é o caso deste aparelho, e não há o que pedir.
export function iphoneBadgePermission(): BadgePermission | undefined {
  const isIphone = 'standalone' in navigator;
  const supported = 'setAppBadge' in navigator && 'Notification' in window;
  return isIphone && supported && isInstalled() ? Notification.permission : undefined;
}

// Precisa vir de um toque da pessoa: o iPhone recusa o pedido feito sozinho
export async function allowIconBadge(): Promise<BadgePermission> {
  const permission = await Notification.requestPermission();
  if (permission === 'granted') {
    await updateIconBadge(badgeValue.value);
  }
  return permission;
}
