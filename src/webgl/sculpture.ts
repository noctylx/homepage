import type { Scene } from '../animation/scene';
import { createCloud, createPlates } from './geometry';
import { createProgram } from './program';
import common from './shaders/common.glsl?raw';
import solidVertex from './shaders/solid.vert.glsl?raw';
import solidFragment from './shaders/solid.frag.glsl?raw';
import pointVertex from './shaders/points.vert.glsl?raw';
import pointFragment from './shaders/points.frag.glsl?raw';

const sheetCounts = [146, 180, 118] as const;

// Both passes use the same cross-section and a camera measured in CSS pixels.
function createMaterial(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = createProgram(gl, common + vertex, fragment);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const viewport = uniform('viewport');
  const frame = uniform('frame');
  const angle = uniform('angle');
  const time = uniform('time');
  const progress = uniform('progress');
  const change = uniform('change');
  const intro = uniform('intro');
  const form = uniform('form');

  function use(state: Scene, scroll: number) {
    gl.useProgram(program);
    gl.uniform2f(viewport, state.width, state.height);
    gl.uniform3fv(frame, state.frame);
    gl.uniform2fv(angle, state.angle);
    gl.uniform1f(time, state.time);
    gl.uniform1f(progress, scroll);
    gl.uniform1f(change, state.change);
    gl.uniform1f(intro, state.intro);
    gl.uniform1i(form, state.form);
  }
  return { program, uniform, use };
}

export function createSculpture(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, depth: true });
  if (!gl) return null;

  const solid = createMaterial(gl, solidVertex, solidFragment);
  const points = createMaterial(gl, pointVertex, pointFragment);
  const plates = createPlates(gl);
  const cloud = createCloud(gl, points.program);
  const sheets = solid.uniform('sheets');
  const segments = solid.uniform('segments');
  const mark = points.uniform('mark');
  const cursor = points.uniform('cursor');
  const pixelRatio = points.uniform('pixelRatio');
  const seam = points.uniform('seam');

  return (state: Scene) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (state.still || state.progress < .42) {
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(plates.vao);
      solid.use(state, state.still ? 0 : state.progress);
      const count = sheetCounts[state.form];
      gl.uniform1f(sheets, count);
      gl.uniform1i(segments, plates.segments);
      gl.drawElementsInstanced(gl.TRIANGLE_STRIP, plates.count, gl.UNSIGNED_SHORT, 0, count);
    }
    if (state.still || state.progress > .04 || state.change) {
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(cloud.vao);
      points.use(state, state.still ? 1 : state.progress);
      gl.uniform3fv(mark, state.mark);
      gl.uniform3fv(cursor, state.cursor);
      gl.uniform1f(pixelRatio, state.ratio);
      gl.uniform1f(seam, state.seam);
      gl.drawArrays(gl.POINTS, 0, cloud.count);
    }
  };
}
