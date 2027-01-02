// Fogos de artifício num canvas: cada estouro solta faíscas que caem, perdem força e apagam

type Spark = {
  x: number;
  y: number;
  speedX: number;
  speedY: number;
  // De 1 (acabou de estourar) a 0 (apagou)
  life: number;
  fade: number;
  size: number;
  color: string;
};

export type Fireworks = {
  // Estouro num ponto da tela, de 0 a 1 em cada direção
  readonly burst: (x: number, y: number, sparks?: number) => void;
  readonly stop: () => void;
};

const PALETTES = [
  ['#f4d58a', '#f0c95a', '#fff3d1'],
  ['#ff8a5c', '#ffd0b8', '#f4d58a'],
  ['#7aa2ff', '#dfe8ff', '#f4d58a'],
  ['#3dd68c', '#d2f7e4', '#f4d58a'],
] as const;

const GRAVITY = 130;
// Quanto da velocidade sobra depois de um segundo
const DRAG = 0.24;
// Mais que isso não se nota na tela do celular e gasta bateria
const MAX_PIXEL_RATIO = 2;

const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]!;

// Sem canvas (navegador muito antigo), os fogos não aparecem e o resto da tela segue igual
export function startFireworks(canvas: HTMLCanvasElement): Fireworks {
  const context = canvas.getContext('2d');
  if (!context) {
    return { burst: () => undefined, stop: () => undefined };
  }
  const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  context.scale(ratio, ratio);

  let sparks: Spark[] = [];
  let frame = 0;
  let last = 0;

  const draw = (now: number) => {
    // Na volta de outro app o intervalo é enorme: limita, para as faíscas não pularem
    const seconds = Math.min(0.05, (now - last) / 1000);
    last = now;
    context.clearRect(0, 0, width, height);
    context.globalCompositeOperation = 'lighter';
    const kept = DRAG ** seconds;
    for (const spark of sparks) {
      spark.speedX *= kept;
      spark.speedY = spark.speedY * kept + GRAVITY * seconds;
      const fromX = spark.x;
      const fromY = spark.y;
      spark.x += spark.speedX * seconds;
      spark.y += spark.speedY * seconds;
      spark.life -= spark.fade * seconds;
      context.globalAlpha = Math.max(0, spark.life);
      context.strokeStyle = spark.color;
      context.lineWidth = spark.size;
      context.lineCap = 'round';
      context.beginPath();
      // O traço puxa um pouco para trás, como o rastro da faísca
      context.moveTo(fromX - spark.speedX * 0.05, fromY - spark.speedY * 0.05);
      context.lineTo(spark.x, spark.y);
      context.stroke();
    }
    sparks = sparks.filter((spark) => spark.life > 0);
    // Sem faísca no ar, para de desenhar até o próximo estouro
    frame = sparks.length > 0 ? requestAnimationFrame(draw) : 0;
    if (!frame) {
      context.clearRect(0, 0, width, height);
    }
  };

  return {
    burst: (x, y, count = 90) => {
      const colors = pick(PALETTES);
      const strength = 150 + count * 1.6;
      for (let index = 0; index < count; index++) {
        const angle = Math.random() * 2 * Math.PI;
        const speed = strength * (0.35 + 0.65 * Math.sqrt(Math.random()));
        sparks.push({
          x: x * width,
          y: y * height,
          speedX: Math.cos(angle) * speed,
          speedY: Math.sin(angle) * speed,
          life: 1,
          fade: 0.5 + Math.random() * 0.45,
          size: 1.2 + Math.random() * 1.6,
          color: pick(colors),
        });
      }
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
    },
    stop: () => {
      cancelAnimationFrame(frame);
      frame = 0;
      sparks = [];
    },
  };
}
