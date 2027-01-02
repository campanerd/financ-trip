import type { IsoDate, KeyValueStore } from '@financ-trip/backend';
import { computed, signal } from '@preact/signals';
import { deviceStore } from './state/services';
import { today } from './state/store';

// Festa de ano novo: todo ano, de 29/12 a 6/1, o app fica com as cores da virada. Chega e vai
// embora sozinha, pela data do aparelho.

const FIRST_DAY = '12-29';
const LAST_DAY = '01-06';

// Antes da virada, quantos dias faltam para o ano que vem; depois dela, o ano que começou
export type NewYearSeason =
  | { readonly stage: 'countdown'; readonly days: number; readonly year: number }
  | { readonly stage: 'arrived'; readonly year: number };

export function newYearSeasonOn(date: IsoDate): NewYearSeason | undefined {
  const year = Number(date.slice(0, 4));
  const monthAndDay = date.slice(5);
  if (monthAndDay >= FIRST_DAY) {
    return { stage: 'countdown', days: 32 - Number(date.slice(8)), year: year + 1 };
  }
  return monthAndDay <= LAST_DAY ? { stage: 'arrived', year } : undefined;
}

// O dia de hoje para a festa. O iPhone deixa o app aberto de um dia para o outro: ao voltar para a
// tela, `refreshNewYearDay` confere se o dia mudou.
export const newYearDay = signal<IsoDate>(today());

export function refreshNewYearDay(): void {
  newYearDay.value = today();
}

// Guardado só quando a pessoa desliga a festa em Ajustes
const OFF_KEY = 'metatrip:new-year-off';

export function newYearWanted(store: KeyValueStore): boolean {
  return store.getItem(OFF_KEY) !== '1';
}

const wanted = signal(newYearWanted(deviceStore));

export function setNewYearWanted(on: boolean): void {
  wanted.value = on;
  try {
    if (on) {
      deviceStore.removeItem(OFF_KEY);
    } else {
      deviceStore.setItem(OFF_KEY, '1');
    }
  } catch {
    // Sem espaço no aparelho: a escolha só vale até fechar o app
  }
}

// A época do ano, mesmo com a festa desligada: é quando a opção aparece em Ajustes
export const newYearSeason = computed(() => newYearSeasonOn(newYearDay.value));

// A festa que aparece na tela: só na época e se a pessoa não desligou
export const newYearParty = computed(() => (wanted.value ? newYearSeason.value : undefined));
