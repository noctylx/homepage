// Each strip sweeps a profile with an inside wall, a face, a bevel and a polished edge.
export function createPlates(gl: WebGL2RenderingContext) {
  const segments = 96;
  const strip: number[] = [];
  for (let row = 0; row < 7; row++) {
    for (let i = 0; i <= segments; i++) {
      const index = row * (segments + 1) + i;
      strip.push(index, index + segments + 1);
    }
    strip.push(0xffff); // primitive restart between strips
  }
  const vao = gl.createVertexArray();
  const buffer = gl.createBuffer();
  if (!vao || !buffer) throw new Error('无法创建切片缓冲区');
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(strip), gl.STATIC_DRAW);
  return { vao, segments, count: strip.length };
}

// Sample the same contours as signal/mark.svg in its 36-unit coordinate system.
export function createCloud(gl: WebGL2RenderingContext, program: WebGLProgram) {
  const samples: number[] = [];
  for (let layer = 0; layer < 7; layer++) {
    for (let x = 2; x <= 34; x += .4) {
      for (let y = 3; y <= 30; y += .4) {
        const stem = x <= 12 || x >= 24;
        const diagonal = x + y >= 24 && x + y <= 35;
        const dot = x >= 15 && x <= 21 && y >= 24;
        if (stem || diagonal || dot) samples.push((x - 18) / 16, (16.5 - y) / 16, (layer - 3) * .068);
      }
    }
  }
  const vao = gl.createVertexArray();
  const buffer = gl.createBuffer();
  if (!vao || !buffer) throw new Error('无法创建粒子缓冲区');
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(samples), gl.STATIC_DRAW);
  const attribute = gl.getAttribLocation(program, 'samplePoint');
  gl.enableVertexAttribArray(attribute);
  gl.vertexAttribPointer(attribute, 3, gl.FLOAT, false, 0, 0);
  return { vao, count: samples.length / 3 };
}
