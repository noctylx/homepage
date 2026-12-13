/* A swept cross-section shared by the solid and its particles. The camera
   uses CSS pixels so the same object can move between two layout anchors. */
const createSculpture = (canvas) => {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, depth: true });
  if (!gl) return null;

  const common = `#version 300 es
    precision highp float;
    const float tau = 6.28318530718;
    uniform vec2 viewport;
    uniform vec3 frame;
    uniform vec3 mark;
    uniform vec2 angle;
    uniform vec3 cursor;
    uniform float time;
    uniform float progress;
    uniform float pixelRatio;
    uniform float change;
    uniform float intro;
    uniform int form;

    mat2 turn(float a) {
      float c = cos(a), s = sin(a);
      return mat2(c, s, -s, c);
    }

    vec3 rotateModel(vec3 p) {
      p.xy = turn(.095 * sin(.37 * time) + progress * 1.6) * p.xy;
      float tilt = form == 0 ? -.91 : -.32;
      p.yz = turn(tilt + .09 * sin(.41 * time) + angle.y + .8 * progress + .32 * intro) * p.yz;
      p.xz = turn(angle.x + .12 * sin(.25 * time) + change * .84 - .55 * intro) * p.xz;
      p.xy = turn(.43 + .045 * cos(.3 * time) - .72 * progress) * p.xy;
      return p;
    }

    vec3 axis(float a) {
      vec2 direction = vec2(cos(a), sin(a));
      if (form == 1) {
        float radius = .85 + .32 * cos(a * 3.);
        return vec3(radius * cos(2. * a), radius * sin(2. * a), .46 * sin(3. * a));
      }
      if (form == 2) {
        return vec3(direction * .81, .13 * sin(a * 3. + time * .32));
      }
      return vec3(direction * .90, .26 * sin(2. * a + .28 * sin(time * .4)));
    }

    struct Slice { vec3 center; vec3 tangent; vec3 radial; vec3 side; };
    Slice section(float a) {
      vec3 center = axis(a);
      vec3 tangent = normalize(axis(a + .003) - axis(a - .003));
      vec3 radial = normalize(cross(tangent, vec3(0, 0, 1)));
      vec3 side = cross(radial, tangent);
      return Slice(center, tangent, radial, side);
    }

    vec3 rim(Slice slice, float a, float b) {
      vec2 p = vec2(cos(b), sin(b));
      if (form == 0) {
        p = sign(p) * pow(abs(p), vec2(.72)) * vec2(.59, .256);
        p = turn(1.5 * a - .54 + .52 * sin(.51 * time)) * p;
      } else if (form == 1) {
        p *= .264 + .032 * sin(a * 6. + time);
      } else {
        p = turn(2.5 * a + time * .32) * (p * vec2(.641, .11));
      }
      return slice.radial * p.x + slice.side * p.y;
    }

    vec3 project(vec3 p, vec3 anchor) {
      float scale = anchor.z / (1. - p.z * .095);
      return vec3(anchor.xy + scale * p.xy * vec2(1, -1), p.z);
    }

    vec4 clipSpace(vec3 pixel) {
      return vec4((pixel.xy / viewport * 2. - 1.) * vec2(1, -1), -.19 * pixel.z, 1.);
    }
  `;

  // One instanced strip per lamella. Stepped profiles give each thin sheet
  // an inside wall, a face, a bevel and a polished outer edge.
  const solidVertex = common + `
    uniform float sheets;
    uniform int segments;
    out vec3 shade;
    out float reveal;
    float band(float t, float width) { return exp(-t*t / width); }
    void main() {
      int row = gl_VertexID / (segments + 1);
      int col = gl_VertexID % (segments + 1);
      float a = float(gl_InstanceID) * tau / sheets;
      float b = float(col) * tau / float(segments);
      Slice slice = section(a);
      vec3 extension = rim(slice, a, b);
      float inner = form == 1 ? .952 : (form == 2 ? .08 : .53);
      float radius = float[8](inner, inner, .970, 1., 1., .970, inner, inner)[row];
      float thickness = form == 1 ? .0035 : .0085;
      float side = row < 4 ? 1. : -1.;
      float offset = float[8](0., 1., 1., .60, -.60, -1., -1., 0.)[row];
      float open = smoothstep(.0, .45, progress);
      vec3 center = slice.center * (1. + .13 * open + .07 * change);
      vec3 p = center + extension * radius + slice.tangent * thickness * offset;
      p = rotateModel(p);
      gl_Position = clipSpace(project(p, frame));

      vec3 face = rotateModel(slice.tangent * side);
      vec3 outward = normalize(rotateModel(cross(rim(slice, a, b + .005) - rim(slice, a, b - .005), -slice.tangent)));
      bool edge = row == 3 || row == 4;
      vec3 normal = edge ? normalize(outward + .16 * face) : face;
      vec3 light = normalize(vec3(-.48, .78, .34));
      float reflection = reflect(vec3(0, 0, -1), normal).y;
      float key = .5 + .5 * dot(normal, light);
      float shine = band(reflection - .46, .024) + .62 * band(reflection + .72, .008);
      float occlusion = .66 + .34 * dot(extension, slice.radial);
      float grey = edge ? .026 + .13 * key + .83 * shine : .11 + .52 * key;
      grey *= occlusion * (.81 + .28 * p.z);
      if (row == 2 || row == 5) grey = .32 + .7 * key + .16 * p.z + .32 * shine;
      if (row == 0 || row == 7) grey = .018;
      if (form == 1) grey = .025 + .22 * key - .11 * p.z;
      if (form == 2) grey = edge ? .45 + .65 * shine : grey * .31;
      vec3 metal = mix(vec3(.038, .043, .033), vec3(1., 1., .976), clamp(grey, 0., 1.));
      bool accent = (a > 4.39 && a < 4.54) || (a > 1.03 && a < 1.10);
      if (form == 2) accent = mod(a, tau / 5.) < .10;
      shade = accent ? vec3(.84, .98, .045) * (.54 + grey * .63) : metal;
      reveal = 1. - smoothstep(.095, .34, progress + .076 * sin(a * 5.));
    }
  `;

  const solidFragment = `#version 300 es
    precision highp float;
    in vec3 shade;
    in float reveal;
    uniform float change;
    out vec4 color;
    void main() {
      float opacity = reveal * (1. - smoothstep(.05, 1., abs(change)));
      float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))));
      if (grain > opacity) discard;
      color = vec4(shade + (grain - .5) * .035, 1.);
    }
  `;

  const pointVertex = common + `
    in vec3 samplePoint;
    uniform float seam;
    out vec4 tint;
    float hash(float p) {
      vec3 p3 = fract(vec3(p) * vec3(.1031, .1030, .0973));
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }
    void main() {
      float id = float(gl_VertexID);
      float seed = hash(id + .46);
      float scatter = hash(id + 21.);
      float phase = hash(id * .13) * tau;
      float travel = progress + .12 * (scatter - .5);
      float a = seed * tau;
      vec3 origin = axis(a) + rim(section(a), a, phase);
      origin *= 1. + .13 * smoothstep(.0, .4, progress);
      vec3 from = project(rotateModel(origin), frame);
      // The two halves of a form change meet in the same orbit.
      vec2 orbit = turn(a + time * .16) * vec2(1.0 + .3 * cos(phase), 0.);
      vec3 halo = vec3(orbit.x, .72 * orbit.y + .24 * sin(a * 3.), .3 * sin(phase));
      from = mix(from, project(halo, frame), change);
      vec3 p = samplePoint;
      float ripple = sin(p.y * 4.8 + p.z * 6.1 - time * 1.3);
      p.z += .045 * ripple + .024 * sin(p.x * 4. + time);
      vec2 tilt = clamp((cursor.xy - mark.xy) / mark.z, -1., 1.) * cursor.z;
      p.xz = turn(-.33 + .1 * sin(time * .47) + tilt.x * .17) * p.xz;
      p.yz = turn(.14 + .08 * sin(time * .35) + tilt.y * .15) * p.yz;
      p.xy = turn(.052) * p.xy;
      vec3 target = project(p, mark);
      float speed = time * .42 + phase;
      float drift = pow(scatter, 19.);
      target.xy += mark.z * drift * (.38 + .30 * sin(time * .76 + a * 4.)) * vec2(cos(speed), sin(speed));
      vec2 offset = (target.xy - cursor.xy) / mark.z;
      float force = cursor.z * exp(-dot(offset, offset) * 11.);
      target.xy += mark.z * force * (1.4 * offset + .09 * vec2(sin(speed), cos(speed)));
      // Overlap the two sweeps so particles are already converging on the
      // mark as the last cross-sections unfurl along the page boundary.
      float along = mod(id, 224.) / 223.;
      float across = floor(id / 224.) * .009 - .5;
      float twist = along * 8. - 1.7 + time * .44 + 3. * across + (travel - .5) * 5.;
      float wave = sin(twist) * .085 + across * .17;
      vec2 ribbon;
      ribbon.x = (.5 + (along - .5) * 1.1) * viewport.x;
      ribbon.y = seam + (wave - (along - .46) * .71) * min(viewport.x * 1.25, viewport.y);
      ribbon += vec2(sin(a), cos(phase)) * (1. + 72. * drift);
      vec3 pixel = mix(from, vec3(ribbon, 0.), smoothstep(.12, .57, travel));
      pixel = mix(pixel, target, smoothstep(.41, .91, travel));
      gl_Position = clipSpace(pixel);
      float light = smoothstep(seam - 20., seam + 10., pixel.y);
      float signal = smoothstep(.66, .9, .5 * ripple + .48) * (.65 + .35 * sin(p.y * 4. + time));
      float depth = .51 + 1.6 * samplePoint.z;
      vec3 bright = mix(vec3(.75, .81, .65), vec3(.81, 1., .06), clamp(depth + signal - force, .0, 1.));
      bright *= .32 + .82 * depth + .42 * force;
      vec3 ink = mix(vec3(.065, .07, .054), vec3(.58, .69, .035), step(.95, seed));
      float alpha = max(smoothstep(.045, .29, progress), change) * (.42 + .54 * scatter);
      alpha *= 1. - .64 * drift;
      tint = vec4(mix(ink, bright, light), alpha);
      gl_PointSize = max(1.2, pixelRatio * (1.1 + seed + .76 * depth + signal) * min(1.2, frame.z / 160.));
    }
  `;

  const pointFragment = `#version 300 es
    precision highp float;
    in vec4 tint;
    out vec4 color;
    void main() {
      float r = length(gl_PointCoord - .5);
      float alpha = tint.a * (1. - smoothstep(.3, .5, r));
      color = vec4(tint.rgb * alpha, alpha);
    }
  `;

  function program(vertex, fragment) {
    const handle = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader));
      }
      gl.attachShader(handle, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(handle);
    if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(handle));
    const uniforms = {};
    for (let i = 0; i < gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(handle, i);
      uniforms[name] = gl.getUniformLocation(handle, name);
    }
    return { handle, uniforms };
  }

  const solid = program(solidVertex, solidFragment);
  const points = program(pointVertex, pointFragment);
  const segments = 96;
  const strip = [];
  for (let row = 0; row < 7; row++) {
    for (let i = 0; i <= segments; i++) {
      const index = row * (segments + 1) + i;
      strip.push(index, index + segments + 1);
    }
    strip.push(0xffff); // primitive restart between strips
  }
  const plates = gl.createVertexArray();
  gl.bindVertexArray(plates);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(strip), gl.STATIC_DRAW);

  // Sample the same contours as signal/mark.svg in its 36-unit coordinate system.
  const samples = [];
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
  const cloud = gl.createVertexArray();
  gl.bindVertexArray(cloud);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(samples), gl.STATIC_DRAW);
  const attribute = gl.getAttribLocation(points.handle, 'samplePoint');
  gl.enableVertexAttribArray(attribute);
  gl.vertexAttribPointer(attribute, 3, gl.FLOAT, false, 0, 0);

  function use(material, state) {
    gl.useProgram(material.handle);
    const loc = material.uniforms;
    gl.uniform2f(loc.viewport, state.width, state.height);
    gl.uniform3fv(loc.frame, state.frame);
    gl.uniform2fv(loc.angle, state.angle);
    gl.uniform1f(loc.time, state.time);
    gl.uniform1f(loc.progress, state.progress);
    gl.uniform1f(loc.change, state.change);
    gl.uniform1f(loc.intro, state.intro);
    gl.uniform1i(loc.form, state.form);
    return loc;
  }

  return state => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (state.still || state.progress < .42) {
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(plates);
      const loc = use(solid, state.still ? { ...state, progress: 0 } : state);
      const sheets = [146, 180, 118][state.form];
      gl.uniform1f(loc.sheets, sheets);
      gl.uniform1i(loc.segments, segments);
      gl.drawElementsInstanced(gl.TRIANGLE_STRIP, strip.length, gl.UNSIGNED_SHORT, 0, sheets);
    }
    if (state.still || state.progress > .04 || state.change) {
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(cloud);
      const loc = use(points, state.still ? { ...state, progress: 1 } : state);
      gl.uniform3fv(loc.mark, state.mark);
      gl.uniform3fv(loc.cursor, state.cursor);
      gl.uniform1f(loc.pixelRatio, state.ratio);
      gl.uniform1f(loc.seam, state.seam);
      gl.drawArrays(gl.POINTS, 0, samples.length / 3);
    }
  };
};
