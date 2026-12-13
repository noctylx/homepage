#version 300 es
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
