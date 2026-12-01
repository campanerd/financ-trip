import { format, type Money, money } from '@financ-trip/backend';
import { useEffect, useRef, useState } from 'preact/hooks';

const DURATION = 700;

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

// Valor que "conta" até o número novo, como nos apps de banco. Sem animação com "reduzir movimento".
export function AnimatedMoney({ value, class: className }: { value?: Money; class?: string }) {
  const [shown, setShown] = useState(value?.cents ?? 0);
  const from = useRef(0);

  useEffect(() => {
    if (!value) {
      return;
    }
    const start = from.current;
    const target = value.cents;
    from.current = target;
    if (start === target || prefersReducedMotion() || typeof requestAnimationFrame !== 'function') {
      setShown(target);
      return;
    }
    const began = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - began) / DURATION);
      const eased = 1 - Math.pow(1 - progress, 3);
      setShown(Math.round(start + (target - start) * eased));
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value?.cents, value?.currency]);

  return (
    <span class={className} aria-label={value ? format(value) : 'sem valor'}>
      {value ? format(money(shown, value.currency)) : '—'}
    </span>
  );
}
