import type { ComponentChildren } from 'preact';
import { useEffect, useId } from 'preact/hooks';

type Props = {
  title: string;
  onClose: () => void;
  children: ComponentChildren;
};

// Folha que sobe de baixo, como nos formulários do iOS. Fecha no fundo escuro, no Cancelar ou no Esc.
export function BottomSheet({ title, onClose, children }: Props) {
  const titleId = useId();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    // Trava a rolagem da página por trás enquanto a folha está aberta
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <>
      <div class="sheet-backdrop" onClick={onClose} />
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div class="sheet-grabber" aria-hidden="true" />
        <div class="sheet-header">
          <h2 id={titleId} class="sheet-title">
            {title}
          </h2>
          <button type="button" class="text-button" onClick={onClose}>
            Cancelar
          </button>
        </div>
        {children}
      </div>
    </>
  );
}
