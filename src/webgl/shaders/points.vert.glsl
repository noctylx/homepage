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
