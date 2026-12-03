import { useEffect } from 'preact/hooks';

// Quantos componentes travam a página agora. Com uma folha aberta sobre outra,
// a página só volta a rolar quando a última fecha.
let activeLocks = 0;
let overflowBeforeLock = '';

function lockBodyScroll(): void {
  if (activeLocks === 0) {
    overflowBeforeLock = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  activeLocks++;
}

function unlockBodyScroll(): void {
  activeLocks--;
  if (activeLocks === 0) {
    document.body.style.overflow = overflowBeforeLock;
  }
}

// Trava a rolagem da página por trás enquanto o componente está na tela
export function useBodyScrollLock(): void {
  useEffect(() => {
    lockBodyScroll();
    return unlockBodyScroll;
  }, []);
}
