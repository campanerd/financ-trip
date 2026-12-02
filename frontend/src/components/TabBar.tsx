import { goalLabels } from '../goalLabels';
import { hashFor, navigate, type Route } from '../router';
import { goalType } from '../state/store';
import { Icon, type IconName } from './Icon';

const tabs: { route: Route; label: string; icon: IconName }[] = [
  { route: 'summary', label: 'Resumo', icon: 'summary' },
  { route: 'month', label: 'Mês', icon: 'month' },
  { route: 'trip', label: 'Viagem', icon: 'trip' },
  { route: 'settings', label: 'Ajustes', icon: 'settings' },
];

// Barra de abas embaixo, ao alcance do polegar, como nos apps do iOS
export function TabBar({ active }: { active: Route }) {
  const labels = goalLabels[goalType.value];
  return (
    <nav class="tabbar" aria-label="Navegação principal">
      {tabs.map((tab) => {
        // A aba da meta leva o nome e o ícone do tipo escolhido
        const isGoal = tab.route === 'trip';
        const label = isGoal ? labels.tab : tab.label;
        const icon = isGoal ? labels.icon : tab.icon;
        return (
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
            <Icon name={icon} size={25} />
            <span class="tab-label">{label}</span>
          </a>
        );
      })}
    </nav>
  );
}
