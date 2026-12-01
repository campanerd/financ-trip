import { render, screen } from '@testing-library/preact';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';

describe('App', () => {
  it('shows the MetaTrip brand', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'MetaTrip' })).toBeTruthy();
  });
});
