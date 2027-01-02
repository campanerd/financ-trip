import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { AppHeader } from './components/AppHeader';
import { CurrencyToggle } from './components/CurrencyToggle';
import { NewYearShow } from './components/NewYearShow';
import { TabBar } from './components/TabBar';
import { UpdateNotice } from './components/UpdateNotice';
import { MonthPage } from './pages/MonthPage';
import { SettingsPage } from './pages/SettingsPage';
import { SummaryPage } from './pages/SummaryPage';
import { GoalsPage, openedGoal } from './pages/GoalsPage';
import { navigate, openGoalId, route, type Route } from './router';
import { badgeValue, updateIconBadge } from './iconBadge';
import { enterYear, newYearShow, refreshNewYearDay } from './newYear';
import { type GoalLabels, goalLabels, goalNameOf, journeyOf } from './goalLabels';
import {
  appData,
  cdiNeededSince,
  extraCurrency,
  foreignCurrency,
  goalType,
  refreshCdi,
  refreshExtraRate,
  refreshRate,
} from './state/store';

// Título e subtítulo seguem o tipo da meta em foco (viagem, carro, imóvel, outra)
const pages: Record<
  Route,
  {
    title: (labels: GoalLabels) => string;
    subtitle: (labels: GoalLabels) => string;
    render: () => JSX.Element;
    // Tela dentro de outra: o cabeçalho troca a marca por voltar
    back?: () => { label: string; onBack: () => void } | undefined;
  }
> = {
  summary: {
    title: () => 'Resumo',
    subtitle: () =>
      journeyOf(
        goalType.value,
        appData.value.trip.destination,
        appData.value.trip.startedAt !== undefined,
      ),
    render: () => <SummaryPage />,
  },
  month: {
    title: () => 'Este mês',
    subtitle: () => 'Entradas e saídas',
    render: () => <MonthPage />,
  },
  goals: {
    title: () => {
      const goal = openedGoal.value;
      return goal ? goalNameOf(goal, appData.value.trip.destination) : 'Metas';
    },
    subtitle: () => 'Uma caixinha para cada meta',
    render: () => <GoalsPage />,
    back: () =>
      openedGoal.value ? { label: 'Metas', onBack: () => navigate('goals') } : undefined,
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
  const yearToEnter = newYearShow.value;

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

  // ...o CDI, quando alguma meta rende por ele
  const cdiSince = cdiNeededSince.value;
  useEffect(() => {
    void refreshCdi();
  }, [cdiSince]);

  // ...e tudo de novo sempre que o app volta para a tela
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        refreshNewYearDay();
        void refreshRate();
        void refreshExtraRate();
        void refreshCdi();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  // O número no ícone do app acompanha a meta principal
  const badge = badgeValue.value;
  useEffect(() => {
    void updateIconBadge(badge);
  }, [badge]);

  return (
    <>
      <AppHeader
        title={page.title(labels)}
        subtitle={page.subtitle(labels)}
        back={page.back?.()}
        actions={<CurrencyToggle />}
      />
      {/* A `key` remonta o conteúdo ao trocar de aba, repetindo a animação de entrada */}
      <main class="app-main" key={`${current}/${openGoalId.value ?? ''}`}>
        {page.render()}
      </main>
      <TabBar active={current} />
      {/* Fora do <main>: trocar de aba não reabre a virada nem a carta. Uma de cada vez: a carta
          espera a virada terminar. */}
      {yearToEnter !== undefined ? (
        <NewYearShow year={yearToEnter} onClose={() => enterYear(yearToEnter)} />
      ) : (
        <UpdateNotice />
      )}
    </>
  );
}
