import { hashFor, navigate, type Route } from '../router';
import { Icon, type IconName } from './Icon';

const tabs: { route: Route; label: string; icon: IconName }[] = [
  { route: 'summary', label: 'Resumo', icon: 'summary' },
  { route: 'month', label: 'Mês', icon: 'month' },
  { route: 'goals', label: 'Metas', icon: 'flag' },
  { route: 'settings', label: 'Ajustes', icon: 'settings' },
];

// Barra de abas embaixo, ao alcance do polegar, como nos apps do iOS. Tocar em Metas, mesmo com
// uma meta aberta, volta para a lista.
export function TabBar({ active }: { active: Route }) {
  return (
    <nav class="tabbar" aria-label="Navegação principal">
      {tabs.map((tab) => (
        <a
          key={tab.route}
          class="tab"
          href={hashFor(tab.route)}
          aria-current={tab.route === active ? 'page' : undefined}
          onClick={(event) => {
            event.preventDefault();
            navigate(tab.route);
          }}
        >
          <Icon name={tab.icon} size={25} />
          <span class="tab-label">{tab.label}</span>
        </a>
      ))}
    </nav>
  );
}
