import type { JSX } from 'preact';

// Ícones em traço, desenhados aqui para não depender de biblioteca
export type IconName =
  | 'summary'
  | 'month'
  | 'trip'
  | 'settings'
  | 'plus'
  | 'refresh'
  | 'check'
  | 'income'
  | 'expense'
  | 'saving'
  | 'car'
  | 'home'
  | 'flag'
  | 'chevron-down'
  | 'chevron-left'
  | 'chevron-right'
  | 'star'
  | 'star-filled'
  | 'withdraw'
  | 'trash';

const shapes: Record<IconName, JSX.Element> = {
  summary: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5V12l6 6" />
    </>
  ),
  month: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3.5" />
      <path d="M8 3v4M16 3v4M3.5 10.5h17" />
    </>
  ),
  trip: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.3 2.3 3.5 5.1 3.5 8.5s-1.2 6.2-3.5 8.5c-2.3-2.3-3.5-5.1-3.5-8.5s1.2-6.2 3.5-8.5Z" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7.5h9M18 7.5h2M4 16.5h3M11 16.5h9" />
      <circle cx="15.5" cy="7.5" r="2.3" />
      <circle cx="9" cy="16.5" r="2.3" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  refresh: (
    <>
      <path d="M20 11a8 8 0 0 0-14.6-4.5L4 8" />
      <path d="M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16" />
      <path d="M20 20v-4h-4" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  income: <path d="M17 7 7 17M7 9v8h8" />,
  expense: <path d="M7 17 17 7M9 7h8v8" />,
  saving: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3.5" />
    </>
  ),
  car: (
    <>
      <path d="M3.5 16.5v-4.3c0-.5.1-.9.3-1.3L5.6 7c.3-.7 1-1.1 1.8-1.1h9.2c.8 0 1.5.4 1.8 1.1l1.8 3.9c.2.4.3.8.3 1.3v4.3Z" />
      <path d="M3.5 11.5h17M5.5 16.5v2.5M18.5 16.5v2.5" />
      <circle cx="7.8" cy="14.2" r=".7" />
      <circle cx="16.2" cy="14.2" r=".7" />
    </>
  ),
  home: (
    <>
      <path d="m3.5 11.5 8.5-7.5 8.5 7.5" />
      <path d="M5.5 10v10h13V10M10 20v-5.5h4V20" />
    </>
  ),
  flag: <path d="M6 21V4M6 5h11.5l-2.8 3.7 2.8 3.8H6" />,
  'chevron-down': <path d="m6 9.5 6 6 6-6" />,
  'chevron-left': <path d="m14.5 6-6 6 6 6" />,
  'chevron-right': <path d="m9.5 6 6 6-6 6" />,
  star: <path d="m12 3.8 2.5 5.1 5.6.8-4.05 3.95.95 5.6L12 16.6l-5 2.65.95-5.6L3.9 9.7l5.6-.8Z" />,
  'star-filled': (
    <path
      fill="currentColor"
      d="m12 3.8 2.5 5.1 5.6.8-4.05 3.95.95 5.6L12 16.6l-5 2.65.95-5.6L3.9 9.7l5.6-.8Z"
    />
  ),
  // Dinheiro saindo da caixinha (resgate)
  withdraw: <path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 14v5h14v-5" />,
  trash: (
    <path d="M4.5 7h15M10 4h4M6.5 7l.8 12.2c.1.9.8 1.8 1.7 1.8h6c.9 0 1.6-.9 1.7-1.8L17.5 7" />
  ),
};

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {shapes[name]}
    </svg>
  );
}
