import { addDays, type IsoDate, weekdayOf } from '../../shared/iso-date';
import type { PhraseDay, PhraseWeek, PhraseWhen } from './phrase-reader';

const OFFSETS: Partial<Record<PhraseDay, number>> = {
  today: 0,
  yesterday: -1,
  dayBeforeYesterday: -2,
  tomorrow: 1,
  dayAfterTomorrow: 2,
};
// Domingo é 0, como em `weekdayOf`
const WEEKDAY_INDEX: Partial<Record<PhraseDay, number>> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

// A data certa de um dia dito na frase, a partir de hoje.
// - "hoje", "ontem", "amanhã"...: pela conta de dias.
// - Dia da semana com semana ("quarta da semana que vem"): o dia dessa semana, que começa no
//   domingo; "da semana passada" e "da semana que vem" andam sete dias.
// - Dia da semana sozinho ("na quarta"): se já aconteceu, o mais recente (hoje conta); se vai
//   acontecer, o próximo depois de hoje.
export function phraseDate(
  item: { day: PhraseDay; week?: PhraseWeek; when: PhraseWhen },
  today: IsoDate,
): IsoDate {
  const offset = OFFSETS[item.day];
  if (offset !== undefined) {
    return addDays(today, offset);
  }
  const target = WEEKDAY_INDEX[item.day]!;
  const current = weekdayOf(today);
  if (item.week) {
    const shift = item.week === 'next' ? 7 : item.week === 'last' ? -7 : 0;
    return addDays(today, target - current + shift);
  }
  if (item.when === 'past') {
    return addDays(today, -((current - target + 7) % 7));
  }
  return addDays(today, (target - current + 7) % 7 || 7);
}
