import type { Goal } from '@financ-trip/backend';
import { createPortal } from 'preact/compat';
import { useEffect, useRef, useState } from 'preact/hooks';
import { prefersReducedMotion } from '../device';
import { startFireworks } from '../fireworks';
import { goalLabels } from '../goalLabels';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { badgeValue } from '../iconBadge';
import { appData, mainGoal } from '../state/store';
import { ProgressRing } from './ProgressRing';

// A virada, em três tempos: o anel da meta principal enche, estoura em fogos enquanto o ano muda,
// e a frase aparece com o botão de começar o ano.
type Act = 'ring' | 'fireworks' | 'greeting';

const FILL_MS = 1800;
const RING_MS = 2300;
// Sem anel para encher, o ano antigo só fica o bastante para ser lido
const NO_RING_MS = 1100;
const GREETING_AFTER_MS = 1200;
// Depois do estouro do anel, mais alguns pelo céu; então os fogos param e a tela fica quieta
const LATER_SHOTS = 9;
const SHOT_EVERY_MS = 480;

export function NewYearShow({ year, onClose }: { year: number; onClose: () => void }) {
  // Fixado na abertura: a cotação pode chegar no meio e não deve mudar o número na tela
  const [percent] = useState(enteringPercent);
  const [still] = useState(prefersReducedMotion);
  const [act, setAct] = useState<Act>(still ? 'greeting' : 'ring');
  const [filled, setFilled] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  useBodyScrollLock();
  useEscapeKey(onClose);

  useEffect(() => {
    if (still) {
      return;
    }
    const sky = startFireworks(canvas.current!);
    const ringMs = percent === undefined ? NO_RING_MS : RING_MS;
    const shots = Array.from({ length: LATER_SHOTS }, (_, index) =>
      setTimeout(
        () => sky.burst(0.15 + Math.random() * 0.7, heightOfShot(index)),
        ringMs + (index + 1) * SHOT_EVERY_MS,
      ),
    );
    const timers = [
      setTimeout(() => {
        setAct('fireworks');
        sky.burst(0.5, 0.5, 150);
      }, ringMs),
      setTimeout(() => setAct('greeting'), ringMs + GREETING_AFTER_MS),
      ...shots,
    ];
    return () => {
      timers.forEach(clearTimeout);
      sky.stop();
    };
  }, []);

  // O anel e o número sobem juntos, e a cor acompanha
  useEffect(() => {
    if (still || percent === undefined) {
      return;
    }
    const began = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const part = Math.min(1, Math.max(0, (now - began) / FILL_MS));
      setFilled(percent * (1 - (1 - part) ** 3));
      frame = part < 1 ? requestAnimationFrame(tick) : 0;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return createPortal(
    <div
      class="new-year-show"
      data-act={act}
      role="dialog"
      aria-modal="true"
      aria-label={`Virada para ${year}`}
    >
      <canvas ref={canvas} class="new-year-sky" aria-hidden="true" />
      {act !== 'greeting' && (
        <button type="button" class="new-year-skip" onClick={onClose}>
          Pular
        </button>
      )}
      <div class="new-year-year num" aria-hidden="true">
        <span class="new-year-roll">
          <span>{year - 1}</span>
          <span>{year}</span>
        </span>
      </div>
      <div class="new-year-stage">
        {act !== 'greeting' && percent !== undefined && (
          <div class="new-year-ring">
            <ProgressRing size={168} progress={filled / 100} label={`${Math.round(filled)}%`} />
          </div>
        )}
        {act === 'greeting' && (
          <div class="new-year-greeting">
            <p role="status">{greetingOf(year, percent)}</p>
            <button type="button" class="button new-year-start" onClick={onClose}>
              Começar {year}
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

// Alterna entre o alto e a parte de baixo da tela: o meio é do ano e da frase
function heightOfShot(index: number): number {
  return (index % 3 === 2 ? 0.72 : 0.08) + Math.random() * 0.14;
}

// O % da meta principal, o mesmo do ícone do app. Sem meta, sem plano, sem cotação, com a viagem já
// começada ou ainda em 0%, não há número para comemorar.
function enteringPercent(): number | undefined {
  const value = badgeValue.value;
  return typeof value === 'number' && value > 0 ? value : undefined;
}

function greetingOf(year: number, percent: number | undefined): string {
  const goal = mainGoal.value;
  if (!goal || percent === undefined) {
    return `Que ${year} tire as suas metas do papel. Feliz ano novo!`;
  }
  const of = partOf(goal, appData.value.trip.destination);
  return `Você entra em ${year} com ${percent}% ${of}. Feliz ano novo!`;
}

// "da viagem para Lisboa", "do carro", "da meta Reserva"
function partOf(goal: Goal, destination: string | undefined): string {
  if (goal.type === 'other' && goal.name) {
    return `da meta ${goal.name}`;
  }
  const { planOf } = goalLabels[goal.type];
  return goal.type === 'trip' && destination ? `${planOf} para ${destination}` : planOf;
}
