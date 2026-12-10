import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { AppHeader } from './components/AppHeader';
import { CurrencyToggle } from './components/CurrencyToggle';
import { TabBar } from './components/TabBar';
import { UpdateNotice } from './components/UpdateNotice';
import { MonthPage } from './pages/MonthPage';
import { SettingsPage } from './pages/SettingsPage';
import { SummaryPage } from './pages/SummaryPage';
import { GoalPage } from './pages/GoalPage';
import { route, type Route } from './router';
import { type GoalLabels, goalLabels, journeyOf } from './goalLabels';
import {
  appData,
  extraCurrency,
  foreignCurrency,
  goalType,
  refreshExtraRate,
  refreshRate,
} from './state/store';

// Título e subtítulo seguem o tipo da meta (viagem, carro, imóvel, outra)
const pages: Record<
  Route,
  {
    title: (labels: GoalLabels) => string;
    subtitle: (labels: GoalLabels) => string;
    render: () => JSX.Element;
  }
> = {
  summary: {
    title: () => 'Resumo',
    subtitle: () => journeyOf(goalType.value, appData.value.trip.destination),
    render: () => <SummaryPage />,
  },
  month: {
    title: () => 'Este mês',
    subtitle: () => 'Entradas e saídas',
    render: () => <MonthPage />,
  },
  trip: {
    title: (labels) => labels.tab,
    subtitle: (labels) => labels.subtitle,
    render: () => <GoalPage />,
  },
  settings: {
    title: () => 'Ajustes',
    subtitle: () => 'Câmbio e backup',
    render: () => <SettingsPage />,
  },
};

export function App() {
  const current = route.value;
  const page = pages[current];
  const labels = goalLabels[goalType.value];

  // Busca a cotação ao abrir, sempre que a moeda do destino muda...
  const currency = foreignCurrency.value;
  useEffect(() => {
    void refreshRate();
  }, [currency]);

  // ...e a da moeda de exibição, quando ela é uma terceira moeda (ex.: viagem em euro, app em dólar)
  const extra = extraCurrency.value;
  useEffect(() => {
    void refreshExtraRate();
  }, [extra]);

  // ...e sempre que o app volta para a tela
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void refreshRate();
        void refreshExtraRate();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  return (
    <>
      <AppHeader
        title={page.title(labels)}
        subtitle={page.subtitle(labels)}
        actions={<CurrencyToggle />}
      />
      {/* A `key` remonta o conteúdo ao trocar de aba, repetindo a animação de entrada */}
      <main class="app-main" key={current}>
        {page.render()}
      </main>
      <TabBar active={current} />
      {/* Fora do <main>: trocar de aba não reabre a carta de novidades */}
      <UpdateNotice />
    </>
  );
}
