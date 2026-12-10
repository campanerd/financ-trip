import type { ComponentChildren } from 'preact';
import { Icon } from './Icon';

type Props = {
  title: string;
  subtitle?: string;
  // Espaço à direita da marca (ex.: botão € / R$)
  actions?: ComponentChildren;
  // Tela dentro de outra (uma meta da lista): no lugar da marca, voltar e o título na mesma linha
  back?: { label: string; onBack: () => void };
};

// Cabeçalho em degradê com a marca, o título da tela e uma linha de apoio
export function AppHeader({ title, subtitle, actions, back }: Props) {
  if (back) {
    return (
      <header class="app-header">
        <div class="header-row">
          <button
            type="button"
            class="header-back"
            aria-label={`Voltar para ${back.label}`}
            onClick={back.onBack}
          >
            <Icon name="chevron-left" size={24} />
          </button>
          <h1 class="header-title header-title-inline">{title}</h1>
          {actions}
        </div>
      </header>
    );
  }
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
