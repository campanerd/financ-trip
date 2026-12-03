import type { ComponentChildren } from 'preact';
import { createPortal } from 'preact/compat';
import { useId } from 'preact/hooks';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { useEscapeKey } from '../hooks/useEscapeKey';

type Props = {
  title: string;
  onClose: () => void;
  children: ComponentChildren;
};

// Folha que sobe de baixo, como nos formulários do iOS. Fecha no fundo escuro, no Cancelar ou no Esc.
// É desenhada direto no <body>: dentro de um cartão com animação ou transformação, a folha ficaria
// presa ao cartão em vez de cobrir a tela.
export function BottomSheet({ title, onClose, children }: Props) {
  const titleId = useId();
  useBodyScrollLock();
  useEscapeKey(onClose);

  return createPortal(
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
    </>,
    document.body,
  );
}
