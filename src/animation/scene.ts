export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

export interface Scene {
  width: number;
  height: number;
  ratio: number;
  seam: number;
  progress: number;
  frame: Vec3;
  mark: Vec3;
  angle: Vec2;
  pointer: Vec2;
  cursor: Vec3;
  form: 0 | 1 | 2;
  change: number;
  time: number;
  intro: number;
  still: boolean;
}

export interface BeaconElements {
  stage: HTMLCanvasElement;
  plot: HTMLCanvasElement;
  cover: HTMLElement;
  instrument: HTMLElement;
  field: HTMLElement;
  controls: HTMLElement;
}
