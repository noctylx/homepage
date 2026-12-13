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
