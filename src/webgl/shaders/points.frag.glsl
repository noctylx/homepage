#version 300 es
precision highp float;
in vec4 tint;
out vec4 color;
void main() {
  float r = length(gl_PointCoord - .5);
  float alpha = tint.a * (1. - smoothstep(.3, .5, r));
  color = vec4(tint.rgb * alpha, alpha);
}
