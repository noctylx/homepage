#version 300 es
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
