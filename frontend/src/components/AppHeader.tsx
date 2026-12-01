import type { ComponentChildren } from 'preact';

type Props = {
  title: string;
  subtitle?: string;
  // Espaço à direita da marca (ex.: botão € / R$)
  actions?: ComponentChildren;
};

// Cabeçalho em degradê com a marca, o título da tela e uma linha de apoio
export function AppHeader({ title, subtitle, actions }: Props) {
  return (
    <header class="app-header">
      <div class="header-row">
        <div class="brand">
          <img class="brand-mark" src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" />
          <span class="brand-name">MetaTrip</span>
        </div>
        {actions}
      </div>
      <h1 class="header-title">{title}</h1>
      {subtitle && <p class="header-subtitle">{subtitle}</p>}
    </header>
  );
}
