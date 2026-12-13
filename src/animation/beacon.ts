import { createSculpture } from '../webgl/sculpture';
import { clamp, sizeCanvas } from './canvas';
import { createGrid } from './grid';
import { createMotion } from './motion';
import type { BeaconElements, Scene } from './scene';

export function startBeacon(elements: BeaconElements, reduced: MediaQueryList) {
  const { stage, plot, cover, instrument, field, controls } = elements;
  const ctx = plot.getContext('2d');
  if (!ctx) return;

  const state: Scene = {
    width: 0, height: 0, ratio: 1, seam: 0, progress: 0,
    frame: [0, 0, 0], mark: [0, 0, 0],
    angle: [0, 0], pointer: [0, 0], cursor: [0, 0, 0],
    form: 0, change: 0, time: 0, intro: 0, still: reduced.matches,
  };
  const printGrid = createGrid(ctx, cover);
  const motion = createMotion(elements, state, reduced, schedule, refresh);
  let draw: ReturnType<typeof createSculpture> = null;
  let request = 0;
  let last = 0;
  let visible = true;
  let needsLayout = true;

  function measure() {
    const screen = stage.getBoundingClientRect();
    const area = instrument.getBoundingClientRect();
    const profile = field.getBoundingClientRect();
    const page = cover.getBoundingClientRect();
    state.width = screen.width;
    state.height = screen.height;
    state.ratio = Math.min(2, devicePixelRatio, Math.sqrt(3600000 / (state.width * state.height)));
    sizeCanvas(stage, screen, state.ratio);
    sizeCanvas(plot, area, state.ratio);
    state.seam = page.bottom - screen.top;
    state.progress = clamp(1 - state.seam / page.height, 0, 1);
    state.frame = [
      area.left + area.width * .485,
      area.top - screen.top + area.height * .5,
      Math.min(area.width * .293, area.height * .307),
    ];
    state.mark = [
      profile.width > state.width * .65 ? state.width / 2 : profile.left + profile.width * .46,
      profile.top - screen.top + profile.height * .5,
      Math.min(profile.width * .314, profile.height * .4),
    ];
    needsLayout = false;
  }

  function tick(now: number) {
    request = 0;
    if (!visible || document.hidden || !draw) return;
    const dt = clamp(now - last, 0, 64);
    // Follow the display during interaction. Idle motion only needs 30 fps.
    if (!needsLayout && dt < 1000 / 32 && motion.isIdle(now)) {
      schedule();
      return;
    }
    last = now;
    if (needsLayout) measure();
    motion.update(now, dt);
    if (state.progress < .99) printGrid(state);
    draw(state);
    if (!state.still && state.mark[1] + state.mark[2] * 1.9 >= 0) schedule();
  }

  function schedule() {
    if (draw && visible && !document.hidden && !request) request = requestAnimationFrame(tick);
  }

  function refresh() {
    needsLayout = true;
    motion.postpone();
    schedule();
  }

  function setInteractive(ready: boolean) {
    document.body.classList.toggle('rendered', ready);
    controls.hidden = !ready;
    if (ready) {
      instrument.tabIndex = 0;
      instrument.setAttribute('aria-describedby', controls.id);
    } else {
      instrument.removeAttribute('tabindex');
      instrument.removeAttribute('aria-describedby');
    }
  }

  function initialize() {
    try {
      draw = createSculpture(stage);
    } catch (error) {
      console.warn('信标使用静态插图', error);
      draw = null;
    }
    setInteractive(!!draw);
    refresh();
  }

  stage.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    draw = null;
    setInteractive(false);
    ctx.resetTransform();
    ctx.clearRect(0, 0, plot.width, plot.height);
  });
  stage.addEventListener('webglcontextrestored', initialize);
  const viewport = new IntersectionObserver(([entry]) => {
    if (!entry) return;
    visible = entry.isIntersecting;
    refresh();
  });
  viewport.observe(stage);
  const layout = new ResizeObserver(refresh);
  for (const target of [stage, instrument, field, cover]) layout.observe(target);
  window.addEventListener('scroll', refresh, { passive: true });
  window.addEventListener('resize', refresh);
  document.addEventListener('visibilitychange', refresh);
  initialize();
}
