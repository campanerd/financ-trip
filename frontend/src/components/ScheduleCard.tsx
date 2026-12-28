import { format, tripSchedule } from '@financ-trip/backend';
import { formatShortMonth } from '../format';
import { appData, totalsToDisplay } from '../state/store';

// Barras do mês a mês: mostra onde o gasto muda ao longo da estadia
export function ScheduleCard() {
  const schedule = tripSchedule(appData.value.trip).map((item) => ({
    ...item,
    value: totalsToDisplay(item.totals),
  }));
  const max = Math.max(1, ...schedule.map((item) => item.value?.cents ?? 0));

  return (
    <section class="card rise" aria-label="Mês a mês">
      <h2 class="card-title">Mês a mês</h2>
      <ol class="bars">
        {schedule.map((item) => (
          <li key={item.month} class="bar-row">
            <span class="bar-label">
              {item.calendarMonth ? formatShortMonth(item.calendarMonth) : `Mês ${item.month}`}
            </span>
            <span class="bar-track">
              <span
                class="bar-fill"
                style={{ width: `${((item.value?.cents ?? 0) / max) * 100}%` }}
              />
            </span>
            <span class="bar-value num">{item.value ? format(item.value) : '—'}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
