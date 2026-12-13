import { clamp, signalColors, sizeCanvas } from './canvas';

// The last fold resolves the three-dimensional sections into a single ink trace.
// It only redraws when the page or the pointer moves.
export function startTrace(pen: CanvasRenderingContext2D, reduced: MediaQueryList) {
  const canvas = pen.canvas;
  const { ink, spot } = signalColors(canvas);
  let visible = false;
  let request = 0;
  let target = .68;
  let center = target;

  function render() {
    request = 0;
    if (!visible || document.hidden) return;
    const bounds = canvas.getBoundingClientRect();
    const { width, height } = bounds;
    const ratio = Math.min(2, devicePixelRatio);
    const progress = reduced.matches ? 1 : clamp((innerHeight - bounds.top) / height, 0, 1);
    const amplitude = height * .43 * (.16 + .84 * progress);
    center = reduced.matches ? .68 : center + (target - center) * .13;
    sizeCanvas(canvas, bounds, ratio);
    pen.setTransform(ratio, 0, 0, ratio, 0, height * ratio / 2);
    pen.clearRect(0, -height / 2, width, height);
    pen.lineWidth = .8;
    pen.strokeStyle = ink;
    const lines = width > 700 ? 27 : 17;
    const steps = Math.ceil(width / 3);
    for (let i = 0; i < lines; i++) {
      pen.beginPath();
      const t = i / (lines - 1);
      pen.globalAlpha = .38 + .55 * t;
      for (let j = 0; j <= steps; j++) {
        const x = j / steps;
        const offset = x - center;
        const crest = Math.exp(-25 * offset * offset);
        const envelope = Math.sin(Math.PI * x) * (.39 + .78 * crest);
        const phase = x * 13 + offset * 6 + (t - .5) * 4.7 - progress * 3;
        const y = Math.sin(phase) * Math.cos(3 * offset - .6 * t) * envelope;
        pen.lineTo(x * width, amplitude * y);
      }
      pen.stroke();
    }
    pen.globalAlpha = 1;
    pen.fillStyle = ink;
    pen.fillRect(0, -5, 1, 10);
    pen.fillRect(width - 1, -5, 1, 10);
    pen.fillStyle = spot;
    pen.fillRect(width * center - 5, -5, 10, 10);
    if (!reduced.matches && Math.abs(center - target) > .0001) schedule();
  }

  function schedule() {
    if (visible && !request) request = requestAnimationFrame(render);
  }
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry) return;
    visible = entry.isIntersecting;
    schedule();
  });
  observer.observe(canvas);
  canvas.addEventListener('pointermove', event => {
    if (reduced.matches) return;
    target = clamp(event.offsetX / canvas.clientWidth, .06, .94);
    schedule();
  });
  canvas.addEventListener('pointerleave', () => {
    target = .68;
    schedule();
  });
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  document.addEventListener('visibilitychange', schedule);
  reduced.addEventListener('change', schedule);
}
