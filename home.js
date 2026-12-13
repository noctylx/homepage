function sizeCanvas(canvas, bounds, ratio) {
  const width = Math.round(bounds.width * ratio);
  const height = Math.round(bounds.height * ratio);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}

(() => {
  const stage = document.querySelector('.stage');
  const cover = document.querySelector('.cover');
  const instrument = document.querySelector('.instrument');
  const plot = document.querySelector('.plot');
  const field = document.querySelector('.portrait-field');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ctx = plot.getContext('2d');
  const style = getComputedStyle(cover);
  const ink = style.getPropertyValue('--signal-ink').trim();
  const spot = style.getPropertyValue('--signal-spot').trim();
  const idleDelay = 8000;
  const halfTransition = 425;
  const clamp = (x, low, high) => Math.min(high, Math.max(low, x));
  const state = {
    time: 0, form: 0, change: 0, progress: 0,
    angle: [0, 0], pointer: [0, 0], cursor: [0, 0, 0], frame: [0, 0, 0], mark: [0, 0, 0],
  };
  const rotation = [0, 0];
  const velocity = [0, 0];
  const pointer = [0, 0];
  const cursor = [0, 0, 0];
  let drag = null;
  let request = 0;
  let last = 0;
  let visible = true;
  let hovering = false;
  let nextChange = 0;
  let dissolve = 0;
  let activeUntil = 0;
  let draw;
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
    const size = Math.min(area.width * .293, area.height * .307);
    state.frame = [area.left + area.width * .485, area.top - screen.top + area.height * .5, size];
    state.mark = [profile.left + profile.width * .46, profile.top - screen.top + profile.height * .5,
      Math.min(profile.width * .314, profile.height * .4)];
    if (profile.width > state.width * .65) state.mark[0] = state.width / 2;
    needsLayout = false;
  }

  // The plate scale and the registration marks share the sculpture's centre.
  function printGrid() {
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
      ctx.globalAlpha = .33 * fade * (reduced.matches ? 1 : 1 - progress);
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
  }

  function updateForm(now, dt, still) {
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
        state.form = (state.form + 1) % 3;
        nextChange = now + halfTransition + idleDelay;
        rotation.fill(0);
        velocity.fill(0);
        state.angle.fill(0);
      }
    } else {
      dissolve = still ? 0 : Math.max(0, dissolve - dt / halfTransition);
    }
    state.change = Math.sin(dissolve * Math.PI / 2) ** 2;
  }

  function updateMotion(dt, still) {
    const ease = still || drag ? 1 : 1 - Math.exp(-dt / 110);
    for (let i = 0; i < 2; i++) {
      if (!drag) {
        velocity[i] *= Math.exp(-dt / 220);
        rotation[i] += velocity[i] * dt;
      }
      state.pointer[i] += (pointer[i] - state.pointer[i]) * ease;
      const target = rotation[i] + state.pointer[i] * .16;
      state.angle[i] += (target - state.angle[i]) * ease;
    }
    for (let i = 0; i < cursor.length; i++) {
      state.cursor[i] += (cursor[i] - state.cursor[i]) * ease;
    }
  }

  function tick(now) {
    request = 0;
    if (!visible || document.hidden || !draw) return;
    const dt = clamp(now - last, 0, 64);
    // Follow the display during interaction. Idle motion only needs 30 fps.
    if (!needsLayout && now > activeUntil && dt < 1000 / 32 && !dissolve && !state.intro) {
      schedule();
      return;
    }
    last = now;
    if (needsLayout) measure();
    const still = reduced.matches;
    state.time = still ? 0 : state.time + dt / 1000;
    state.intro = still ? 0 : Math.max(0, 1 - now / 1150) ** 3;
    updateMotion(dt, still);
    updateForm(now, dt, still);
    if (state.progress < .99) printGrid();
    draw({ ...state, still });
    if (!still && state.mark[1] + state.mark[2] * 1.9 >= 0) schedule();
  }

  function schedule() {
    if (draw && visible && !document.hidden && !request) request = requestAnimationFrame(tick);
  }
  function refresh() {
    needsLayout = true;
    nextChange = 0;
    schedule();
  }
  function reset() {
    rotation.fill(0);
    velocity.fill(0);
    activeUntil = performance.now() + 600;
    refresh();
  }
  function clearPointer() {
    pointer.fill(0);
    cursor[2] = 0;
  }
  function setInteractive(ready) {
    document.body.classList.toggle('rendered', ready);
    if (ready) {
      instrument.tabIndex = 0;
      instrument.setAttribute('aria-describedby', 'controls');
    } else {
      instrument.removeAttribute('tabindex');
      instrument.removeAttribute('aria-describedby');
    }
  }
  function initialize() {
    try {
      draw = ctx && createSculpture(stage);
    } catch (error) {
      console.warn('信标使用静态插图', error);
    }
    setInteractive(!!draw);
    refresh();
  }

  stage.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    draw = null;
    setInteractive(false);
    ctx.clearRect(-plot.width, -plot.height, plot.width * 2, plot.height * 2);
  });
  stage.addEventListener('webglcontextrestored', initialize);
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
    if (!draw || !state.frame[2] || !event.isPrimary || event.button !== 0) return;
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
    const delta = [(drag.x - event.clientX) * scale, (event.clientY - drag.y) * scale];
    const dt = Math.max(8, event.timeStamp - drag.time);
    for (let i = 0; i < 2; i++) {
      rotation[i] += delta[i];
      velocity[i] = reduced.matches ? 0 : clamp(delta[i] / dt, -.003, .003);
    }
    drag = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    activeUntil = performance.now() + 700;
    schedule();
  });
  instrument.addEventListener('dblclick', reset);
  instrument.addEventListener('keydown', event => {
    const keys = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (event.key === 'Enter') return reset();
    if (!keys[event.key]) return;
    event.preventDefault();
    velocity.fill(0);
    const [x, y] = keys[event.key];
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
  function touchMark(event) {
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
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  });
  viewport.observe(stage);
  const layout = new ResizeObserver(refresh);
  for (const target of [stage, instrument, field, cover]) layout.observe(target);
  window.addEventListener('scroll', refresh, { passive: true });
  window.addEventListener('resize', refresh);
  document.addEventListener('visibilitychange', refresh);
  reduced.addEventListener('change', () => {
    clearPointer();
    velocity.fill(0);
    refresh();
  });
  initialize();
})();

// The last fold resolves the three-dimensional sections into a single ink trace.
// It only redraws when the page or the pointer moves.
(() => {
  const canvas = document.querySelector('.trace canvas');
  const pen = canvas.getContext('2d');
  if (!pen) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const style = getComputedStyle(canvas);
  const ink = style.getPropertyValue('--signal-ink');
  const spot = style.getPropertyValue('--signal-spot');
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
    const progress = reduced.matches ? 1 : Math.min(1, Math.max(0, (innerHeight - bounds.top) / height));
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
    visible = entry.isIntersecting;
    schedule();
  });
  observer.observe(canvas);
  canvas.addEventListener('pointermove', event => {
    if (reduced.matches) return;
    target = Math.max(.06, Math.min(.94, event.offsetX / canvas.clientWidth));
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
})();
