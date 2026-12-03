import type { ComponentChildren } from 'preact';
import { useId, useState } from 'preact/hooks';

type Props = {
  // Nome do cartão para leitores de tela
  label: string;
  title: string;
  // Linha mostrada no lugar do conteúdo enquanto o cartão está recolhido
  summary: string;
  startCollapsed: boolean;
  // Chamado quando a pessoa recolhe o cartão
  onCollapse?: () => void;
  children: ComponentChildren;
};

// Cartão que pode ficar recolhido, mostrando só um resumo. "Editar" abre o conteúdo e "Fechar"
// recolhe de novo. O conteúdo recolhido fica escondido, não desmontado: campos em edição
// mantêm o que foi digitado.
export function CollapsibleCard({
  label,
  title,
  summary,
  startCollapsed,
  onCollapse,
  children,
}: Props) {
  const [expanded, setExpanded] = useState(!startCollapsed);
  const contentId = useId();

  const toggle = () => {
    if (expanded) {
      onCollapse?.();
    }
    setExpanded(!expanded);
  };

  return (
    <section class="card rise" aria-label={label}>
      <div class="card-head">
        <h2 class="card-title">{title}</h2>
        <button
          type="button"
          class="chip-button"
          aria-expanded={expanded}
          aria-controls={contentId}
          onClick={toggle}
        >
          {expanded ? 'Fechar' : 'Editar'}
        </button>
      </div>
      {!expanded && <p class="collapsible-summary">{summary}</p>}
      <div id={contentId} hidden={!expanded}>
        {children}
      </div>
    </section>
  );
}
