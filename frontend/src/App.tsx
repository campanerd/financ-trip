import type { JSX } from 'preact';
import { AppHeader } from './components/AppHeader';
import { TabBar } from './components/TabBar';
import { MonthPage } from './pages/MonthPage';
import { SettingsPage } from './pages/SettingsPage';
import { SummaryPage } from './pages/SummaryPage';
import { TripPage } from './pages/TripPage';
import { route, type Route } from './router';

const pages: Record<Route, { title: string; subtitle: string; render: () => JSX.Element }> = {
  summary: { title: 'Resumo', subtitle: 'Rumo a Bragança', render: () => <SummaryPage /> },
  month: { title: 'Este mês', subtitle: 'Entradas e saídas', render: () => <MonthPage /> },
  trip: { title: 'Viagem', subtitle: 'Meta e caixinha', render: () => <TripPage /> },
  settings: { title: 'Ajustes', subtitle: 'Câmbio e backup', render: () => <SettingsPage /> },
};

export function App() {
  const current = route.value;
  const page = pages[current];

  return (
    <>
      <AppHeader title={page.title} subtitle={page.subtitle} />
      {/* A `key` remonta o conteúdo ao trocar de aba, repetindo a animação de entrada */}
      <main class="app-main" key={current}>
        {page.render()}
      </main>
      <TabBar active={current} />
    </>
  );
}
