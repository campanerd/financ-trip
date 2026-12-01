import { render, screen } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';

describe('App', () => {
  it('renders the app title', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'financ-trip' })).toBeTruthy();
  });
});
