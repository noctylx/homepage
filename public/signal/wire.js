// Load once with a classic deferred script. The still image works without JS.
(() => {
  if (customElements.get("signal-wire")) return;

  const tau = 2 * Math.PI;
  const width = 460;
  const height = 264;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  // Only the centres move. Project the 94 cross-sections once and keep the
  // depth order of the original illustration for every phase.
  const rings = Array.from({ length: 94 }, (_, index) => {
    const angle = index / 94 * tau;
    const depth = Math.sin(angle);
    const across = Math.cos(angle);
    const path = new Path2D();
    for (let point = 0; point < 80; point++) {
      const arc = point / 80 * tau;
      const radius = 51 * Math.cos(arc);
      const x = radius * across;
      const y = 60 * Math.sin(arc) * .81 + radius * depth * .44;
      path.lineTo(x * .95 + y * .31, y * .9 - x * .245);
    }
    path.closePath();
    const opacity = index > 15 && index < 23 ? 1 : .62 + depth * .29;
    return { angle, depth, across, path, opacity };
  }).sort((a, b) => a.depth - b.depth);

  function drawGrid(ctx, wave) {
    // A single, narrow swell passes through the dots. Axes stay registered.
    ctx.globalAlpha = .25;
    ctx.beginPath();
    for (let x = -225; x <= 225; x += 9) {
      const distance = (x - wave) / 64;
      const swell = Math.exp(-distance * distance);
      for (let y = -126; y <= 126; y += 9) {
        const strength = swell * (.65 + .35 * Math.cos(y / 40));
        const cx = x + 2.8 * distance * strength;
        const cy = y + 2.2 * strength * Math.sin(y / 32);
        const size = .73 + .65 * strength;
        ctx.moveTo(cx + size, cy);
        ctx.arc(cx, cy, size, 0, tau);
      }
    }
    ctx.fill();
    ctx.globalAlpha = .47;
    ctx.fillRect(-230, -.5, 460, 1);
    for (let x = -230; x < -115; x += 6) ctx.fillRect(x, -129, 1, 10);
    for (let y = -132; y < 132; y += 6) ctx.fillRect(-.5, y, 1, 3);
    ctx.globalAlpha = 1;
    for (const side of [-1, 1]) {
      ctx.fillRect(side * 223 - 6.5, -side * 115 - .5, 13, 1);
      ctx.fillRect(side * 223 - .5, -side * 115 - 6.5, 1, 13);
    }
    let start = 178;
    for (const bar of [1, 6, 12, 19]) {
      ctx.fillRect(start, 111, bar, 10);
      start += bar + 4;
    }
  }

  function draw(ctx, phase, wave, ink, spot) {
    const scale = ctx.canvas.width / width;
    ctx.setTransform(scale, 0, 0, scale, ctx.canvas.width / 2, ctx.canvas.height / 2);
    ctx.clearRect(-230, -132, width, height);
    ctx.fillStyle = ink;
    drawGrid(ctx, wave);
    ctx.fillStyle = spot;
    ctx.fillRect(-200, -20, 400, 40);
    ctx.strokeStyle = ink;
    ctx.lineWidth = .96;
    for (const ring of rings) {
      const twist = ring.angle * 2 + phase;
      const radius = 106 + 17 * Math.cos(twist);
      const x = radius * ring.across;
      const y = 26 * Math.sin(twist) * .81 + radius * ring.depth * .44;
      ctx.save();
      ctx.translate(x * .95 + y * .31, y * .9 - x * .245);
      ctx.globalAlpha = ring.opacity;
      ctx.stroke(ring.path);
      ctx.restore();
    }
  }

  class SignalWire extends HTMLElement {
    static observedAttributes = ["paused"];
    elapsed = 0;
    target = 0;
    offset = 0;
    visible = false;

    connectedCallback() {
      const canvas = document.createElement("canvas");
      const scale = Math.min(3, Math.ceil(window.devicePixelRatio) + 1);
      canvas.width = width * scale;
      canvas.height = height * scale;
      this.ctx = canvas.getContext("2d");
      if (!this.ctx) return;

      const style = getComputedStyle(this);
      this.ink = style.getPropertyValue("--signal-ink").trim();
      this.spot = style.getPropertyValue("--signal-spot").trim();
      this.orbit = parseFloat(style.getPropertyValue("--signal-orbit")) || 16;
      this.wave = parseFloat(style.getPropertyValue("--signal-wave")) || 12;
      this.replaceChildren(canvas);
      this.events = new AbortController();
      const options = { signal: this.events.signal };
      this.addEventListener("pointermove", event => {
        if (event.pointerType !== "mouse" || this.stopped) return;
        const bounds = this.getBoundingClientRect();
        this.target = ((event.clientX - bounds.left) / bounds.width - .5) * 1.6;
      }, options);
      this.addEventListener("pointerleave", () => { this.target = 0; }, options);
      document.addEventListener("visibilitychange", this.sync, options);
      reduced.addEventListener("change", this.sync, options);
      this.observer = new IntersectionObserver(([entry]) => {
        this.visible = entry.isIntersecting;
        this.sync();
      });
      this.observer.observe(this);
      this.paint();
    }

    disconnectedCallback() {
      this.events?.abort();
      this.observer?.disconnect();
      this.visible = false;
      cancelAnimationFrame(this.frame);
    }

    attributeChangedCallback() {
      if (this.ctx) this.sync();
    }

    get stopped() {
      return !this.visible || document.hidden || reduced.matches || this.hasAttribute("paused");
    }

    sync = () => {
      cancelAnimationFrame(this.frame);
      this.target = 0;
      if (reduced.matches) {
        this.elapsed = 0;
        this.offset = 0;
        this.paint();
      }
      if (this.stopped) return;
      this.last = performance.now();
      this.frame = requestAnimationFrame(this.tick);
    };

    tick = now => {
      // A frame can observe a new motion preference before the change event.
      if (this.stopped) {
        this.sync();
        return;
      }
      const delta = now - this.last;
      if (delta >= 32) {
        this.last = now;
        this.elapsed += Math.min(80, delta) / 1000;
        this.offset += (this.target - this.offset) * (1 - Math.exp(-delta / 180));
        this.paint();
      }
      this.frame = requestAnimationFrame(this.tick);
    };

    paint() {
      const phase = .62 * Math.sin(tau * this.elapsed / this.orbit) + this.offset;
      // Cross the frame in 3.6s, then leave the grid still until the next cycle.
      const progress = (this.elapsed % this.wave - 1.5) / 3.6;
      draw(this.ctx, phase, progress * 760 - 380, this.ink, this.spot);
    }
  }

  customElements.define("signal-wire", SignalWire);
})();
