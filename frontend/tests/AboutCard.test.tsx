import { emptyAppData } from '@financ-trip/backend';
import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { version } from '../package.json';
import { APP_VERSION, NEW_ISSUE_URL, REPOSITORY_URL } from '../src/appInfo';
import { AboutCard } from '../src/components/AboutCard';
import { SettingsPage } from '../src/pages/SettingsPage';
import { rateState, updateData } from '../src/state/store';

describe('about card', () => {
  afterEach(cleanup);

  it('shows the installed version, the one in package.json', () => {
    render(<AboutCard />);

    expect(APP_VERSION).toBe(version);
    expect(screen.getByText(APP_VERSION)).toBeTruthy();
  });

  it('links to the code on GitHub, opening in the browser', () => {
    render(<AboutCard />);

    const link = screen.getByRole('link', { name: 'Ver o código no GitHub' });
    expect(link.getAttribute('href')).toBe('https://github.com/campanerd/financ-trip');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('reports a problem in a new issue that already says the installed version', () => {
    render(<AboutCard />);

    const link = screen.getByRole('link', { name: 'Relatar um problema' });
    const url = new URL(link.getAttribute('href')!);
    expect(link.getAttribute('href')).toBe(NEW_ISSUE_URL);
    expect(`${url.origin}${url.pathname}`).toBe(`${REPOSITORY_URL}/issues/new`);
    expect(url.searchParams.get('body')).toContain(`Versão do app: ${APP_VERSION}`);
    expect(link.getAttribute('target')).toBe('_blank');
  });
});

describe('settings page', () => {
  beforeEach(() => {
    updateData(() => emptyAppData());
    rateState.value = { loading: false };
  });

  afterEach(cleanup);

  it('ends with the about card', () => {
    const { container } = render(<SettingsPage />);

    const cards = container.querySelectorAll('section.card');
    expect(cards[cards.length - 1]?.getAttribute('aria-label')).toBe('Sobre o MetaTrip');
  });
});
