import { useId } from 'preact/hooks';
import { ringColors } from '../progressColor';

type Props = {
  // De 0 a 1
  progress: number;
  label: string;
  caption?: string;
  // O que o leitor de tela diz; sem isso, "<label> da meta"
  description?: string;
  size?: number;
  // Espessura do anel; um anel pequeno (lista de metas) pede um traço mais fino
  stroke?: number;
};

// Anel de progresso da meta, o mesmo desenho do ícone do app. Anima ao mudar (sem animação com "reduzir movimento").
// A cor acompanha o progresso: vermelho no começo, amarelo no meio e verde ao bater a meta.
export function ProgressRing({
  progress,
  label,
  caption,
  description,
  size = 132,
  stroke = 12,
}: Props) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(1, Math.max(0, progress));
  const colors = ringColors(clamped);
  // Um degradê por anel: com dois anéis na tela, cada um mantém a sua cor
  const gradientId = useId();

  return (
    <div
      class="ring"
      style={{ width: `${size}px`, height: `${size}px` }}
      role="img"
      aria-label={description ?? `${label} da meta`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color={colors.light} />
            <stop offset="100%" stop-color={colors.base} />
          </linearGradient>
        </defs>
        <circle class="ring-track" cx={size / 2} cy={size / 2} r={radius} stroke-width={stroke} />
        <circle
          class="ring-value"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke-width={stroke}
          stroke={`url(#${gradientId})`}
          stroke-dasharray={`${circumference} ${circumference}`}
          stroke-dashoffset={circumference * (1 - clamped)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div class="ring-center">
        <span class="ring-label num">{label}</span>
        {caption && <span class="ring-caption">{caption}</span>}
      </div>
    </div>
  );
}
