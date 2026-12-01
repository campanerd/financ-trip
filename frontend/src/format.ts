// Formatos só de tela (datas, cotação com 4 casas). Regras de dinheiro ficam no backend.

const rateFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
});

// Cotação com 4 casas, como nas casas de câmbio: R$ 6,0339
export function formatRate(eurToBrl: number): string {
  return rateFormatter.format(eurToBrl);
}

export function formatPercent(value: number): string {
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
}

const time = (date: Date) =>
  date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

// "agora", "há 5 min", "hoje às 14:32", "ontem às 09:10" ou "28/11 às 18:00"
export function relativeTime(iso: string, now: Date): string {
  const date = new Date(iso);
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60000);
  if (minutes < 1) {
    return 'agora';
  }
  if (minutes < 60) {
    return `há ${minutes} min`;
  }
  if (sameDay(date, now)) {
    return `hoje às ${time(date)}`;
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday)) {
    return `ontem às ${time(date)}`;
  }
  const day = date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  return `${day} às ${time(date)}`;
}

// "2026-12" -> "dezembro de 2026"
export function formatMonthLabel(month: string): string {
  const [year, m] = month.split('-').map(Number);
  return new Date(year, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
}

const localDate = (iso: string) => {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
};

// "Hoje", "Ontem" ou "sexta, 5 de dezembro"
export function formatDayLabel(iso: string, todayIso: string): string {
  const date = localDate(iso);
  const today = localDate(todayIso);
  if (sameDay(date, today)) {
    return 'Hoje';
  }
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (sameDay(date, yesterday)) {
    return 'Ontem';
  }
  return date
    .toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
    .replace('-feira', '');
}

// "7 de dez." para datas curtas em listas
export function formatShortDate(iso: string): string {
  return localDate(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });
}

const shortMonths = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
];

// "2027-03" -> "mar/27"
export function formatShortMonth(month: string): string {
  const [year, m] = month.split('-').map(Number);
  return `${shortMonths[m - 1]}/${String(year).slice(2)}`;
}
