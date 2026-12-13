import { clamp } from './canvas';
import type { BeaconElements, Scene, Vec2, Vec3 } from './scene';

const idleDelay = 8000;
const halfTransition = 425;
const nextForm = [1, 2, 0] as const;
const axes = [0, 1] as const;
const coordinates = [0, 1, 2] as const;
const directions = new Map<string, Vec2>([
  ['ArrowLeft', [1, 0]],
  ['ArrowRight', [-1, 0]],
  ['ArrowUp', [0, -1]],
  ['ArrowDown', [0, 1]],
]);

export function createMotion(
  { stage, instrument, field }: BeaconElements,
  state: Scene,
  reduced: MediaQueryList,
  schedule: () => void,
  refresh: () => void,
) {
  const rotation: Vec2 = [0, 0];
  const velocity: Vec2 = [0, 0];
  const pointer: Vec2 = [0, 0];
  const cursor: Vec3 = [0, 0, 0];
  let drag: { x: number; y: number; time: number } | null = null;
  let hovering = false;
  let nextChange = 0;
  let dissolve = 0;
  let activeUntil = 0;

  function updateForm(now: number, dt: number, still: boolean) {
    // An interrupted dissolve returns to the current solid. Only swap the
    // geometry at the shared particle orbit, when the two forms coincide.
    if (still || hovering || drag || instrument.matches(':focus-visible') || state.progress > .04) {
      nextChange = 0;
    } else if (!nextChange) {
      nextChange = now + idleDelay;
    }

    if (nextChange && now >= nextChange) {
      dissolve = Math.min(1, dissolve + dt / halfTransition);
      if (dissolve === 1) {
        state.form = nextForm[state.form];
        nextChange = now + halfTransition + idleDelay;
        resetRotation();
        state.angle.fill(0);
      }
    } else {
      dissolve = still ? 0 : Math.max(0, dissolve - dt / halfTransition);
    }
    state.change = Math.sin(dissolve * Math.PI / 2) ** 2;
  }

  function updateMotion(dt: number, still: boolean) {
    const ease = still || drag ? 1 : 1 - Math.exp(-dt / 110);
    for (const i of axes) {
      if (!drag) {
        velocity[i] *= Math.exp(-dt / 220);
        rotation[i] += velocity[i] * dt;
      }
      state.pointer[i] += (pointer[i] - state.pointer[i]) * ease;
      const target = rotation[i] + state.pointer[i] * .16;
      state.angle[i] += (target - state.angle[i]) * ease;
    }
    for (const i of coordinates) {
      state.cursor[i] += (cursor[i] - state.cursor[i]) * ease;
    }
  }

  function resetRotation() {
    rotation.fill(0);
    velocity.fill(0);
  }

  function reset() {
    resetRotation();
    activeUntil = performance.now() + 600;
    refresh();
  }

  function clearPointer() {
    pointer.fill(0);
    cursor[2] = 0;
  }

  instrument.addEventListener('pointerenter', event => {
    hovering = event.pointerType !== 'touch';
    nextChange = 0;
  });
  instrument.addEventListener('pointerleave', () => {
    hovering = false;
    nextChange = 0;
    clearPointer();
  });
  instrument.addEventListener('focus', refresh);
  instrument.addEventListener('blur', refresh);
  instrument.addEventListener('pointerdown', event => {
    if (instrument.tabIndex < 0 || !state.frame[2] || !event.isPrimary || event.button !== 0) return;
    nextChange = 0;
    instrument.setPointerCapture(event.pointerId);
    instrument.classList.add('dragging');
    velocity.fill(0);
    drag = { x: event.clientX, y: event.clientY, time: event.timeStamp };
  });
  instrument.addEventListener('lostpointercapture', event => {
    if (!drag || event.timeStamp - drag.time > 90) velocity.fill(0);
    instrument.classList.remove('dragging');
    drag = null;
    nextChange = 0;
    clearPointer();
  });
  instrument.addEventListener('pointercancel', () => velocity.fill(0));
  instrument.addEventListener('pointermove', event => {
    if (!drag || !event.isPrimary) return;
    const scale = 1.6 / state.frame[2];
    const delta: Vec2 = [(drag.x - event.clientX) * scale, (event.clientY - drag.y) * scale];
    const dt = Math.max(8, event.timeStamp - drag.time);
    for (const i of axes) {
      rotation[i] += delta[i];
      velocity[i] = reduced.matches ? 0 : clamp(delta[i] / dt, -.003, .003);
    }
    drag = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    activeUntil = performance.now() + 700;
    schedule();
  });
  instrument.addEventListener('dblclick', reset);
  instrument.addEventListener('keydown', event => {
    if (event.key === 'Enter') return reset();
    const direction = directions.get(event.key);
    if (!direction) return;
    event.preventDefault();
    velocity.fill(0);
    const [x, y] = direction;
    rotation[0] += x * .18;
    rotation[1] += y * .18;
    refresh();
  });
  instrument.addEventListener('pointermove', event => {
    if (drag || reduced.matches || event.pointerType !== 'mouse') return;
    const bounds = instrument.getBoundingClientRect();
    pointer[0] = 2 * (event.clientX - bounds.left) / bounds.width - 1;
    pointer[1] = 2 * (event.clientY - bounds.top) / bounds.height - 1;
    activeUntil = performance.now() + 420;
  });

  function touchMark(event: PointerEvent) {
    if (reduced.matches) return;
    const bounds = stage.getBoundingClientRect();
    cursor[0] = event.clientX - bounds.left;
    cursor[1] = event.clientY - bounds.top;
    cursor[2] = 1;
    activeUntil = performance.now() + 420;
  }
  field.addEventListener('pointerdown', touchMark);
  field.addEventListener('pointermove', touchMark);
  field.addEventListener('pointerleave', clearPointer);
  reduced.addEventListener('change', () => {
    clearPointer();
    velocity.fill(0);
    refresh();
  });

  return {
    postpone() {
      nextChange = 0;
    },
    isIdle(now: number) {
      return now > activeUntil && !dissolve && !state.intro;
    },
    update(now: number, dt: number) {
      state.still = reduced.matches;
      state.time = state.still ? 0 : state.time + dt / 1000;
      state.intro = state.still ? 0 : Math.max(0, 1 - now / 1150) ** 3;
      updateMotion(dt, state.still);
      updateForm(now, dt, state.still);
    },
  };
}
