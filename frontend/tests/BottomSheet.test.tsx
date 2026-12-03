import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BottomSheet } from '../src/components/BottomSheet';

const sheet = (title: string, onClose: () => void = () => {}) => (
  <BottomSheet title={title} onClose={onClose}>
    <p>Conteúdo</p>
  </BottomSheet>
);

describe('bottom sheet', () => {
  afterEach(() => {
    // Dentro de act: a trava da rolagem é liberada no efeito de saída da folha
    act(() => cleanup());
    document.body.style.overflow = '';
  });

  it('is drawn on the page body, not inside the card that opens it', () => {
    render(<section aria-label="Cartão">{sheet('Novo fixo')}</section>);

    const dialog = screen.getByRole('dialog', { name: 'Novo fixo' });
    expect(dialog.parentElement).toBe(document.body);
    expect(screen.getByRole('region', { name: 'Cartão' }).contains(dialog)).toBe(false);
  });

  it('locks the page scroll while open and gives it back when closed', () => {
    document.body.style.overflow = 'auto';
    const { unmount } = render(sheet('Novo fixo'));

    expect(document.body.style.overflow).toBe('hidden');

    act(() => unmount());
    expect(document.body.style.overflow).toBe('auto');
  });

  it('keeps the page locked until the last open sheet closes', () => {
    const first = render(sheet('Primeira'));
    const second = render(sheet('Segunda'));

    act(() => first.unmount());
    expect(document.body.style.overflow).toBe('hidden');

    act(() => second.unmount());
    expect(document.body.style.overflow).toBe('');
  });

  it('closes on the backdrop, on Cancelar and on Esc', () => {
    const onClose = vi.fn();
    render(sheet('Novo fixo', onClose));

    fireEvent.click(document.querySelector('.sheet-backdrop')!);
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('calls the latest close function on Esc', () => {
    const before = vi.fn();
    const after = vi.fn();
    const { rerender } = render(sheet('Novo fixo', before));

    rerender(sheet('Novo fixo', after));
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(before).not.toHaveBeenCalled();
    expect(after).toHaveBeenCalledTimes(1);
  });
});
