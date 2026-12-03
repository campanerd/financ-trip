import { cleanup, render } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import { ProgressRing } from '../src/components/ProgressRing';
import { progressHue, ringColors } from '../src/progressColor';

const stopColors = (container: Element) =>
  [...container.querySelectorAll('stop')].map((stop) => stop.getAttribute('stop-color'));

describe('color of the goal ring', () => {
  it('goes from red, through yellow, to green', () => {
    expect(progressHue(0)).toBe(0);
    expect(progressHue(0.5)).toBe(60);
    expect(progressHue(1)).toBe(120);
  });

  it('changes a little with every step of the progress', () => {
    expect(progressHue(0.25)).toBe(30);
    expect(progressHue(0.75)).toBe(90);
  });

  it('stays red below zero and green above the goal', () => {
    expect(progressHue(-0.2)).toBe(0);
    expect(progressHue(1.4)).toBe(120);
  });

  it('uses a lighter and a base tone of the same hue', () => {
    expect(ringColors(0.5)).toEqual({ light: 'hsl(60 90% 76%)', base: 'hsl(60 85% 62%)' });
  });
});

describe('ProgressRing', () => {
  afterEach(cleanup);

  it('paints the ring with the color of its progress', () => {
    const { container } = render(<ProgressRing progress={1} label="100%" />);

    expect(stopColors(container)).toEqual(['hsl(120 90% 76%)', 'hsl(120 85% 62%)']);
  });

  it('gives each ring a gradient of its own', () => {
    const { container } = render(
      <>
        <ProgressRing progress={0} label="0%" />
        <ProgressRing progress={1} label="100%" />
      </>,
    );

    const ids = [...container.querySelectorAll('linearGradient')].map((gradient) => gradient.id);
    const strokes = [...container.querySelectorAll('.ring-value')].map((ring) =>
      ring.getAttribute('stroke'),
    );
    expect(new Set(ids).size).toBe(2);
    expect(strokes).toEqual(ids.map((id) => `url(#${id})`));
  });
});
