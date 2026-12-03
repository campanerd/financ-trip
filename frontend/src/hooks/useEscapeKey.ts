import { useEffect, useRef } from 'preact/hooks';

// Chama `onEscape` quando a tecla Esc é apertada. Usa sempre a versão mais recente da função,
// sem reinstalar o ouvinte do teclado a cada desenho.
export function useEscapeKey(onEscape: () => void): void {
  const latestOnEscape = useRef(onEscape);
  latestOnEscape.current = onEscape;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        latestOnEscape.current();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);
}
