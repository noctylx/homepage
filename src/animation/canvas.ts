export function clamp(value: number, low: number, high: number) {
  return Math.min(high, Math.max(low, value));
}

export function sizeCanvas(canvas: HTMLCanvasElement, bounds: DOMRect, ratio: number) {
  const width = Math.round(bounds.width * ratio);
  const height = Math.round(bounds.height * ratio);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}

export function signalColors(element: Element) {
  const style = getComputedStyle(element);
  return {
    ink: style.getPropertyValue('--signal-ink').trim(),
    spot: style.getPropertyValue('--signal-spot').trim(),
  };
}
