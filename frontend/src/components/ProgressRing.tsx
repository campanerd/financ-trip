type Props = {
  // De 0 a 1
  progress: number;
  label: string;
  caption?: string;
  size?: number;
};

const STROKE = 12;

// Anel de progresso da meta, o mesmo desenho do ícone do app. Anima ao mudar (sem animação com "reduzir movimento").
export function ProgressRing({ progress, label, caption, size = 132 }: Props) {
  const radius = (size - STROKE) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(1, Math.max(0, progress));

  return (
    <div
      class="ring"
      style={{ width: `${size}px`, height: `${size}px` }}
      role="img"
      aria-label={`${label} da meta`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id="ring-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#ffb08a" />
            <stop offset="100%" stop-color="#ff7a45" />
          </linearGradient>
        </defs>
        <circle class="ring-track" cx={size / 2} cy={size / 2} r={radius} stroke-width={STROKE} />
        <circle
          class="ring-value"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke-width={STROKE}
          stroke="url(#ring-gradient)"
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
