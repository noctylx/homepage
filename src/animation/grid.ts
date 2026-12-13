import { clamp, signalColors } from './canvas';
import type { Scene } from './scene';

export function createGrid(ctx: CanvasRenderingContext2D, cover: HTMLElement) {
  const plot = ctx.canvas;
  const { ink, spot } = signalColors(cover);

  // The plate scale and the registration marks share the sculpture's centre.
  return function printGrid(state: Scene) {
    const { time, ratio, frame, progress } = state;
    const width = plot.width / ratio;
    const height = plot.height / ratio;
    const center = width * .485;
    const unit = frame[2];
    const step = Math.max(12, Math.round(unit * .068));
    const wave = (time % 9 - 2) * width * .48;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.translate(center, height * .5);
    ctx.fillStyle = ink;
    for (let x = -Math.floor(center / step) * step; x < width - center; x += step) {
      const fade = clamp((x + center) / (width * .2), 0, 1);
      const dx = x - state.pointer[0] * center;
      const motion = Math.exp(-(((x - wave) / (width * .1)) ** 2));
      ctx.globalAlpha = .33 * fade * (state.still ? 1 : 1 - progress);
      ctx.beginPath();
      for (let y = -Math.floor(height * .46 / step) * step; y < height * .465; y += step) {
        const dy = y - state.pointer[1] * height / 2;
        const force = Math.max(0, 1 - (dx * dx + dy * dy) / (unit * unit * .45));
        const radius = .74 + force * 1.15 + motion * (.6 + .45 * Math.cos(y * .033));
        const px = x + .16 * force * dx;
        const py = y + .16 * force * dy + 3 * motion * Math.sin(y * .04);
        ctx.moveTo(px + radius, py);
        ctx.arc(px, py, radius, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    const left = -center + width * .068;
    const right = width - center;
    const band = unit * .33;
    ctx.globalAlpha = 1;
    ctx.fillStyle = spot;
    ctx.fillRect(left, -band / 2, (right - left) * (1 - state.intro), band);
    ctx.fillStyle = ink;
    for (let i = 0; i < 14; i++) {
      ctx.fillRect(left + i * 5, band / 2 + 5, 1, i % 5 ? 5 : 10);
    }
    const corner = height * .395;
    for (const side of [-1, 1]) {
      const x = side < 0 ? left : right - width * .09;
      const y = -side * corner;
      ctx.fillRect(x - 7, y - .5, 14, 1);
      ctx.fillRect(x - .5, y - 7, 1, 14);
    }
    ctx.lineWidth = .8;
    ctx.strokeStyle = ink;
    ctx.save();
    ctx.rotate(-.46 + state.pointer[1] * .065);
    const radius = unit * 1.72;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, unit * .69, 0, 0, Math.PI * 2);
    ctx.globalAlpha = .45;
    ctx.stroke();
    const t = time * .27 + .6;
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(Math.cos(t) * radius, Math.sin(t) * unit * .69, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
}
