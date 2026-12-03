import type { ComponentChildren } from 'preact';
import { useId, useState } from 'preact/hooks';

export type CollapsibleCardProps = {
  // Nome do cartão para leitores de tela
  label: string;
  title: string;
  // Linha mostrada no lugar do conteúdo enquanto o cartão está recolhido
  summary: string;
  startCollapsed: boolean;
  // Quando informado, o cartão aberto só recolhe por um botão com esse texto no fim do conteúdo,
  // e o "Fechar" do topo não aparece (ex.: "Confirmar", antes de a pessoa confirmar o plano)
  confirmLabel?: string;
  // Chamado quando a pessoa recolhe o cartão, pelo "Fechar" ou pelo botão de confirmar
  onCollapse?: () => void;
  children: ComponentChildren;
};

// Cartão que pode ficar recolhido, mostrando só um resumo. "Editar" abre o conteúdo e "Fechar"
// (ou o botão de confirmar, quando há um) recolhe de novo. O conteúdo recolhido fica escondido,
// não desmontado: campos em edição mantêm o que foi digitado.
export function CollapsibleCard({
  label,
  title,
  summary,
  startCollapsed,
  confirmLabel,
  onCollapse,
  children,
}: CollapsibleCardProps) {
  const [expanded, setExpanded] = useState(!startCollapsed);
  const contentId = useId();

  const expand = () => setExpanded(true);
  const collapse = () => {
    onCollapse?.();
    setExpanded(false);
  };
  const closesByConfirming = expanded && confirmLabel !== undefined;

  return (
    <section class="card rise" aria-label={label}>
      <div class="card-head">
        <h2 class="card-title">{title}</h2>
        {!closesByConfirming && (
          <button
            type="button"
            class="chip-button"
            aria-expanded={expanded}
            aria-controls={contentId}
            onClick={expanded ? collapse : expand}
          >
            {expanded ? 'Fechar' : 'Editar'}
          </button>
        )}
      </div>
      {!expanded && <p class="collapsible-summary">{summary}</p>}
      <div id={contentId} hidden={!expanded}>
        {children}
        {closesByConfirming && (
          <button
            type="button"
            class="button button-primary collapsible-confirm"
            onClick={collapse}
          >
            {confirmLabel}
          </button>
        )}
      </div>
    </section>
  );
}
