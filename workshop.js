// A small workshop that draws the wooden actors in 3D, live, on the reader's graphics card.
// No library and no picture is loaded: shapes, grain, light and shadows are all worked out here.
// x goes right, y goes away from the reader and z goes up. A helper is a little over two units tall.

const rad = Math.PI / 180;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const mix = (a, b, p) => a + (b - a) * p;
const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unit = v => { const n = Math.hypot(...v) || 1; return [v[0] / n, v[1] / n, v[2] / n]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// 4 × 4 matrices, one column after the other.
const times = (...all) => all.reduce((a, b) => {
  const m = new Array(16);
  for (let c = 0; c < 16; c += 4)
    for (let r = 0; r < 4; r++) m[c + r] = a[r] * b[c] + a[r + 4] * b[c + 1] + a[r + 8] * b[c + 2] + a[r + 12] * b[c + 3];
  return m;
});
const move = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const scale = (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
function spin(axis, degrees) {
  const c = Math.cos(degrees * rad), s = Math.sin(degrees * rad);
  if (axis === 'x') return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
  if (axis === 'y') return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
  return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}
// Stand on point a with the z axis looking at point b.
function aim(a, b) {
  const z = unit(plus(b, a, -1));
  const x = unit(cross(Math.abs(z[2]) > .99 ? [0, 1, 0] : [0, 0, 1], z));
  return [...x, 0, ...cross(z, x), 0, ...z, 0, ...a, 1];
}
const place = (m, [x, y, z]) => [0, 1, 2].map(i => m[i] * x + m[i + 4] * y + m[i + 8] * z + m[i + 12]);

// Every finish has a color, the color of its grain, its roughness and how much metal it has.
// The coat takes the color of whoever wears it.
const FINISHES = {
  coat: ['ffffff'], face: ['fbdcaa', 'dfab70'], table: ['f3d3a2', 'dcae72', .46], glass: ['cfe9ea', 0, .1],
  wood: ['fac990', 'c8884d'], maple: ['fbdcaa', 'dfab70'], walnut: ['ad6436', '67391e'], crust: ['e9a24a', 'b9672a'],
  rust: ['f34d2b', 'd53019'], honey: ['ffbd29', 'e88607'], pine: ['14877c', '07514c'], mint: ['94d7af', '58ab8a'],
  navy: ['213e4d', '122634'], brass: ['de9f3b', 0, .32, .85], ink: ['231a1b'], cream: ['fffae6'], rose: ['f28661'],
  green: ['78ab40'], sky: ['74bec4'], lip: ['8e2b1c']
};
const FINISH = Object.keys(FINISHES);
const linear = hex => [0, 2, 4].map(i => ((parseInt(hex.slice(i, i + 2), 16) / 255 + .055) / 1.055) ** 2.4);

// Shapes are turned and sanded like wooden toys, so every edge is round.
class Shape {
  constructor(build) {
    this.points = [];
    this.faces = [];
    this.pose = move(0, 0, 0);
    build(this);
  }
  // Whatever is built inside moves along.
  inside(matrix, build) {
    const {pose} = this;
    this.pose = times(pose, matrix);
    build();
    this.pose = pose;
    return this;
  }
  turn(degrees, build) {
    return this.inside(spin('z', degrees), build);
  }
  // A sheet of points, each with the way it faces, wrapped around a solid.
  sheet(rows, columns, point, finish, matrix) {
    const m = times(this.pose, matrix), still = [...m.slice(0, 12), 0, 0, 0, 1];
    const first = this.points.length / 10, id = FINISH.indexOf(finish);
    if (id < 0) throw Error('Unknown finish ' + finish);
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= columns; c++) {
      const [spot, facing] = point(r, c);
      // Grain runs level, however a part is turned.
      this.points.push(...place(m, spot), ...unit(place(still, facing)), ...place(still, spot), id);
      if (r === rows || c === columns) continue;
      const i = first + r * (columns + 1) + c, up = i + columns + 1;
      this.faces.push(i, i + 1, up, i + 1, up + 1, up);
    }
    return this;
  }
  ball(x, y, z, w, d, h, finish, turned = move(0, 0, 0)) {
    const n = Math.round(clamp(9 + 24 * Math.max(w, d, h), 9, 26));
    return this.sheet(n, n * 2, (r, c) => {
      const a = (r / n - .5) * Math.PI, b = c / n * Math.PI, k = Math.cos(a);
      const p = [k * Math.cos(b), k * Math.sin(b), Math.sin(a)];
      return [[p[0] * w, p[1] * d, p[2] * h], [p[0] / w, p[1] / d, p[2] / h]];
    }, finish, times(move(x, y, z), turned));
  }
  // A solid between two equal lids. Its outline goes around some corners: each one is
  // [x, y, radius, from, to] and turns between two angles. A circle is a single corner.
  prism(corners, h, bevel, finish, matrix, taper = 1) {
    const soft = bevel > .03 ? 5 : 3;
    const rim = corners.flatMap(([x, y, r, from, to]) => {
      const n = to - from > 180 ? Math.round(clamp(16 + 34 * (r + bevel), 16, 60)) : soft;
      return Array.from({length: n + 1}, (_, i) => [x, y, r, (from + (to - from) * i / n) * rad]);
    });
    rim.push(rim[0]);
    const middle = [0, 1].map(i => corners.reduce((sum, corner) => sum + corner[i], 0) / corners.length);
    const levels = [[-1, -90, true]];
    for (const end of [-1, 1]) for (let i = 0; i <= soft; i++) levels.push([end, 90 * (i / soft - (end < 0))]);
    levels.push([1, 90, true]);
    return this.sheet(levels.length - 1, rim.length - 1, (row, column) => {
      const [end, tilt, center] = levels[row], [x, y, r, a] = rim[column];
      const out = Math.cos(tilt * rad), up = Math.sin(tilt * rad), z = end * (h / 2 - bevel) + bevel * up;
      const k = mix(1, taper, z / h + .5), wide = r + bevel * out;
      return [center ? [...middle, z] : [(x + Math.cos(a) * wide) * k, (y + Math.sin(a) * wide) * k, z], [Math.cos(a) * out, Math.sin(a) * out, up]];
    }, finish, matrix);
  }
  cylinder(x, y, z, r, h, finish, {bevel = .035, front = false, taper} = {}) {
    const b = Math.min(bevel, r, h / 2);
    return this.prism([[0, 0, r - b, 0, 360]], h, b, finish, times(move(x, y, z), spin('x', front ? 90 : 0)), taper);
  }
  box(x, y, z, w, d, h, finish, {bevel = .045, turned = move(0, 0, 0)} = {}) {
    const b = Math.min(bevel, w / 2, d / 2, h / 2);
    const corners = [[1, -1], [1, 1], [-1, 1], [-1, -1]].map(([i, j], n) => [i * (w / 2 - b), j * (d / 2 - b), 0, n * 90 - 90, n * 90]);
    return this.prism(corners, h, b, finish, times(move(x, y, z), turned));
  }
  // A slab with straight sides. Its outline goes counterclockwise, seen from above.
  slab(outline, h, finish, bevel, matrix) {
    const next = i => outline[(i + 1) % outline.length];
    const facing = outline.map(([x, y], i) => Math.atan2(x - next(i)[0], next(i)[1] - y) / rad);
    const corners = outline.map(([x, y], i) => {
      const from = facing.at(i - 1), to = from + (facing[i] - from + 720) % 360;
      const middle = (from + to) / 2 * rad, back = bevel / Math.cos((to - from) / 2 * rad);
      return [x - Math.cos(middle) * back, y - Math.sin(middle) * back, 0, from, to];
    });
    return this.prism(corners, h, bevel, finish, matrix);
  }
  // The same slab, standing up and facing the reader.
  board(outline, y, depth, finish, bevel = .03) {
    return this.slab(outline, depth, finish, bevel, times(move(0, y, 0), spin('x', 90)));
  }
  stick(a, b, r, finish, {caps = false, taper} = {}) {
    const way = plus(b, a, -1), bevel = Math.min(.02, r / 2);
    this.prism([[0, 0, r - bevel, 0, 360]], Math.hypot(...way), bevel, finish, aim(plus(a, way, .5), b), taper);
    if (caps) for (const p of [a, b]) this.ball(...p, r, r, r, finish);
    return this;
  }
  ring(x, y, z, r, tube, finish, front = true) {
    const n = 56, m = 12;
    return this.sheet(n, m, (row, column) => {
      const a = row / n * 2 * Math.PI, b = -column / m * 2 * Math.PI;
      const facing = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
      return [plus([Math.cos(a) * r, Math.sin(a) * r, 0], facing, tube), facing];
    }, finish, times(move(x, y, z), spin('x', front ? 90 : 0)));
  }
}

// The reader looks down at the table from the front. One unit is ten steps of the 100 × 75 board,
// measured where helpers usually stand.
const VIEW = {far: 30, tilt: 20.3, x: 50, y: 64, unit: 10};

class Camera {
  // The table turns under the reader, around a point behind the helpers.
  constructor(yaw = 0, pitch = 0) {
    const {far, tilt, y, unit} = VIEW, low = Math.sin((tilt + pitch) * rad), high = Math.cos((tilt + pitch) * rad);
    const world = times(move(0, .8, 0), spin('z', yaw), move(0, -.8, 0));
    // Rows: right, up, and how far away.
    const see = times([1, 0, 0, 0, 0, low, high, 0, 0, high, -low, 0, 0, 0, far, 1], world);
    const near = far - 12, back = far + 16, a = (back + near) / (back - near), b = -2 * back * near / (back - near);
    const k = unit * far;
    this.matrix = times([k / 50, 0, 0, 0, 0, k / 37.5, 0, 0, 0, (37.5 - y) / 37.5, a, 1, 0, 0, b, 0], see);
    this.world = world;
    this.eye = place([...spin('z', -yaw)], [0, -far * high - .8, far * low]);
    this.eye[1] += .8;
  }
  // The place on the sheet of cards that covers a point of the workshop.
  sheet(p) {
    const {tilt, x, y, unit} = VIEW, low = Math.sin(tilt * rad), high = Math.cos(tilt * rad), {eye} = this, way = plus(p, eye, -1);
    const [right, back, up] = plus(eye, way, (eye[2] * low - eye[1] * high) / (way[1] * high - way[2] * low));
    return [x + right * unit, y - (back * low + up * high) * unit];
  }
}
// Places on the board, seen from the reader's chair: a spot on the table, a point
// in the air at a given depth, and a point on the sheet where the cards hang.
function ground(x, y) {
  const {far, tilt, unit} = VIEW, up = (VIEW.y - y) / unit;
  const deep = up * far / (far * Math.sin(tilt * rad) - up * Math.cos(tilt * rad));
  return [(x - VIEW.x) / unit * (far + deep * Math.cos(tilt * rad)) / far, deep, 0];
}
// Actors step on the table a little closer together than on the board, so nobody falls off the edge.
const tread = y => VIEW.y + (y - VIEW.y) * .6;
function hang(x, y, deep) {
  const {far, tilt, unit} = VIEW, up = (VIEW.y - y) / unit, low = Math.sin(tilt * rad), high = Math.cos(tilt * rad);
  const z = (up * (far + deep * high) - deep * far * low) / (far * high + up * low);
  return [(x - VIEW.x) / unit * (far + deep * high - z * low) / far, deep, z];
}
function pin(x, y) {
  const up = (VIEW.y - y) / VIEW.unit;
  return [(x - VIEW.x) / VIEW.unit, up * Math.sin(VIEW.tilt * rad) - .3, up * Math.cos(VIEW.tilt * rad)];
}

// The same turn for the sheets of cards, so they stay in place around the table.
function turnSheet(yaw, pitch) {
  const {tilt, unit} = VIEW, low = Math.sin(tilt * rad), high = Math.cos(tilt * rad), up = .8 * low * unit, back = .8 * high * unit;
  return `rotateX(${-pitch}deg) translate3d(0, ${-up}cqw, ${-back}cqw) rotate3d(0, ${high}, ${-low}, ${yaw}deg) translate3d(0, ${up}cqw, ${back}cqw)`;
}

const SOLID = `#version 300 es
layout(location = 0) in vec3 point;
layout(location = 1) in vec3 facing;
layout(location = 2) in vec4 fiber;
uniform mat4 model, camera;
out vec3 at, normal, grain;
flat out int finish;
void main() {
  mat3 m = mat3(model);
  vec4 world = model * vec4(point, 1);
  at = world.xyz;
  // Cofactors keep a surface facing out when it is squashed.
  normal = mat3(cross(m[1], m[2]), cross(m[2], m[0]), cross(m[0], m[1])) * facing;
  grain = fiber.xyz;
  finish = int(fiber.w);
  gl_Position = camera * world;
}`;
const NOTHING = `#version 300 es
void main() {}`;

const PAINT = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;
precision highp sampler2DShadow;
in vec3 at, normal, grain;
flat in int finish;
uniform vec3 eye, color[${FINISH.length}], vein[${FINISH.length}];
uniform vec2 surface[${FINISH.length}];
uniform vec4 look, mouth, middle, blobs[28];
uniform int coat, crowd;
uniform ivec2 own;
uniform float night;
uniform mat4 sun;
uniform sampler3D dust;
uniform sampler2D depths;
uniform sampler2DShadow shadow;
out vec4 result;

const vec3 SUN = normalize(vec3(-4., -4.4, 6.8)), WINDOW = normalize(vec3(4.6, -3.2, 4.)), BACK = normalize(vec3(1.6, 4.4, 4.6));

float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  return textureLod(dust, (i + f * f * (3. - 2. * f) + .5) / 32., 0.).r;
}
// The grain gets coarser before its fibers are thinner than a pixel, so nothing flickers when the table turns.
float layer(vec3 p, float size, float wide) {
  p.z *= size;
  vec3 weight = vec3(1, vec2(.6, .36) * smoothstep(1.4, .7, wide * size * vec2(2.03, 4.1)));
  return dot(vec3(noise(p), noise(p * 2.03 + 7.), noise(p * 4.1 + 3.)), weight) / dot(weight, vec3(1));
}
float fibers(vec3 p, float wide) {
  float level = max(0., log2(wide * 1.7)), size = exp2(-floor(level));
  return mix(layer(p, size, wide), layer(p, size * .5, wide), fract(level));
}

vec2 leaf(int i, int n, float turn) {
  float a = float(i) * 2.4 + turn;
  return sqrt((float(i) + .5) / float(n)) * vec2(cos(a), sin(a));
}
// How much of the main lamp arrives. The farther an object is from its shadow, the softer the edge.
float lamp(vec3 p, vec3 n) {
  vec3 s = (sun * vec4(p + n * .03, 1)).xyz * .5 + .5;
  if (any(greaterThan(abs(s - .5), vec3(.5)))) return 1.;
  float turn = 6.283 * fract(52.983 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))));
  float gap = 0., hits = 0.;
  for (int i = 0; i < 9; i++) {
    float d = textureLod(depths, s.xy + leaf(i, 9, turn) * .034, 0.).r;
    if (d < s.z - .0012) { gap += s.z - d; hits++; }
  }
  if (hits < .5) return 1.;
  float soft = clamp(gap / hits * .36, .0016, .03), light = 0.;
  for (int i = 0; i < 18; i++) light += textureLod(shadow, vec3(s.xy + leaf(i, 18, turn) * soft, s.z - .0012), 0.);
  return light / 18.;
}
// Round things nearby cover part of the sky. The ones a toy brings are for the rest, not for itself.
float open(vec3 p, vec3 n) {
  float sky = 1.;
  for (int i = 0; i < crowd; i++) {
    if (i >= own.x && i < own.y) continue;
    vec3 d = blobs[i].xyz - p;
    float l = length(d), h = max(1., l / blobs[i].w);
    sky *= 1. - .92 * clamp(dot(n, d / l) * .9 + .1, 0., 1.) / (h * h);
  }
  return sky;
}

float oval(vec2 p, vec2 r) {
  float a = length(p / r), b = length(p / (r * r));
  return b > 0. ? a * (a - 1.) / b : -min(r.x, r.y);
}
float cover(float d) { return clamp(.5 - d / fwidth(d), 0., 1.); }

// Eyes, cheeks and mouth are painted on the round front of the head, so they can move freely.
// look: gaze across, gaze up, how open the eyes are, how happy. mouth: smile, how open, width, shift.
void face(inout vec3 base, inout float rough) {
  if (grain.y > 0.) return;
  vec2 p = vec2(atan(grain.x, -grain.y) * .59, grain.z);
  vec2 cheek = vec2(abs(p.x) - .365, p.y + .11);
  base = mix(base, color[${FINISH.indexOf('rose')}], .82 * smoothstep(1.25, .75, length(cheek / vec2(.092, .056))));

  float side = p.x < look.x ? -1. : 1., line = 1. - smoothstep(.12, .42, look.z);
  vec2 q = p - vec2(look.x + side * .212, .035 + look.y);
  vec2 r = mix(vec2(.07 * max(1., look.z), .096 * look.z), vec2(.094, .02), line);
  float bend = line * mix(-.014, .052, look.w);
  float d = oval(q - vec2(0, bend * (1. - q.x * q.x / (r.x * r.x))), r), eyes = cover(d);
  base = mix(base, color[${FINISH.indexOf('ink')}], eyes);
  base = mix(base, vec3(1), eyes * (1. - line) * cover(length((q - vec2(-.02, .04)) / vec2(.021, .025)) * .022 - .022));
  rough = mix(rough, .16, eyes);

  vec2 m = p - vec2(mouth.w + look.x * .5, -.125);
  float w = .085 * mouth.z, x = clamp(m.x, -w, w), smile = length(vec2(m.x - x, m.y - .046 * mouth.x * x * x / (w * w))) - .0185;
  float shut = 1. - smoothstep(.1, .3, mouth.y), lips = cover(smile) * shut;
  base = mix(base, vein[${FINISH.indexOf('walnut')}], lips);
  // A happy mouth opens below a curved lip. A surprised one is round.
  vec2 gape = vec2(.105 * mouth.z, .082 * max(mouth.y, .02)), g = m + vec2(0, .02);
  float lip = gape.y * mix(1.1, .12, mouth.x) + .022 * mouth.x * (g.x * g.x / (gape.x * gape.x) - .5);
  float hole = cover(max(oval(g, gape), g.y - lip)) * (1. - shut);
  base = mix(base, color[${FINISH.indexOf('lip')}] * .8, hole);
  base = mix(base, color[${FINISH.indexOf('rose')}], hole * cover(oval(g + vec2(0, gape.y * .72), gape * vec2(.62, .42))));
  rough = mix(rough, .3, max(lips, hole));
}

// The top is made of long planks, with a brass line that follows its edge. One bent board goes around them.
void planks(inout vec3 base, inout vec2 skin, vec3 pixel) {
  float row = at.y / 1.5 + .3, seam = (.5 - abs(fract(row) - .5)) * 1.5, tone = noise(vec3(floor(row) * 5.3, 1, 2));
  base *= mix(.94, 1.04, tone);
  float wide = max(.02, 1.5 * pixel.y);
  base *= 1. - .3 * .02 / wide * (1. - smoothstep(0., wide, seam));
  float line = abs(length((at.xy - middle.xy) / vec2(middle.z, 1)) - middle.w) - .026, inlay = cover(line);
  base = mix(base, color[${FINISH.indexOf('brass')}], inlay);
  skin = mix(skin, surface[${FINISH.indexOf('brass')}], inlay);
}

vec3 shine(vec3 n, vec3 v, vec3 l, vec3 f0, float rough) {
  vec3 h = normalize(l + v);
  float a = rough * rough + .05, nh = max(dot(n, h), 0.), nl = max(dot(n, l), 0.), nv = max(dot(n, v), .05);
  float d = nh * nh * (a * a - 1.) + 1., k = a * .5;
  return (f0 + (1. - f0) * pow(1. - max(dot(h, v), 0.), 5.)) * a * a / (3.1416 * d * d) * nl / (4. * mix(nl, 1., k) * mix(nv, 1., k));
}
// What polished things reflect: a bright room with a warm wooden floor.
vec3 room(vec3 r) {
  vec3 wall = mix(vec3(.50, .34, .22), vec3(.86, .85, .84), smoothstep(-.35, .55, r.z));
  return wall + vec3(1.5, 1.25, .95) * smoothstep(.72, .97, dot(r, SUN)) + vec3(.8, .95, 1.1) * smoothstep(.8, .98, dot(r, WINDOW));
}

void main() {
  int id = finish == 0 ? coat : finish;
  vec3 n = normalize(normal), v = normalize(eye - at), base = color[id];
  vec2 skin = surface[id];
  if (vein[id].x >= 0.) {
    vec3 p = grain * vec3(3., 6., 64.) + 11., pixel = vec3(fwidth(grain.z) * 64., fwidth(at.yz));
    float wide = pixel.x;
    bool top = id == ${FINISH.indexOf('table')}, level = top && normal.z > .9;
    if (level) p = vec3(at.x * .55, floor(at.y / 1.5 + .3) * 9.1, at.y * 24.), wide = pixel.y * 24.;
    else if (top) p = vec3(at.x * .55, 3., at.z * 34.), wide = pixel.z * 34.;
    p.z += 2.2 * noise(p * vec3(.55, .55, .05) + 5.);
    base = mix(vein[id], base, smoothstep(.12, .58, fibers(p, wide)));
    if (level) planks(base, skin, pixel);
    if (id == ${FINISH.indexOf('face')}) face(base, skin.x);
  }
  float key = lamp(at, n), sky = open(at, n), day = 1. - night, stage = id == ${FINISH.indexOf('table')} ? .0 : 1.;
  vec3 body = base * (1. - skin.y), f0 = mix(vec3(.04), base, skin.y);
  vec3 a = vec3(1., .88, .72) * 3.3 * mix(.8, 1., day), b = vec3(.72, .85, 1.) * .75 * mix(.4, 1., day), c = vec3(1., .86, .64) * 2. * mix(.75, 1., day);
  vec3 light = a * key * max(0., (dot(n, SUN) + .1) / 1.1) + b * sky * max(0., (dot(n, WINDOW) + .3) / 1.3) + c * stage * mix(.3, 1., sky) * max(0., dot(n, BACK));
  vec3 around = mix(vec3(.46, .31, .20), vec3(.45, .50, .60), n.z * .5 + .5) * sky * mix(.4, 1., day);
  vec3 glow = body * (light / 3.1416 + around)
    + a * key * shine(n, v, SUN, f0, skin.x) + b * sky * shine(n, v, WINDOW, f0, skin.x) + c * stage * shine(n, v, BACK, f0, skin.x);
  float edge = pow(1. - max(dot(n, v), 0.), 5.);
  glow += room(reflect(-v, n)) * sky * mix(.4, 1., day) * (f0 + (1. - f0) * edge * (1. - skin.x) * .5) * mix(.5, 1., skin.y);
  // Bright areas roll off gently, like film.
  glow *= 1.12;
  glow = glow * (1. + glow * .1) / (1. + glow * .5);
  glow = mix(vec3(dot(glow, vec3(.21, .72, .07))), glow, 1.14);
  glow = max(glow, 0.);
  float alpha = id == ${FINISH.indexOf('glass')} ? .26 + .5 * edge : 1.;
  result = vec4(mix(12.92 * glow, 1.055 * pow(glow, vec3(1. / 2.4)) - .055, step(.0031308, glow)) * alpha, alpha);
}`;

class Workshop {
  // Without a graphics card that can keep up there is no workshop, and the stage uses its pictures.
  static open() {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', {antialias: true, failIfMajorPerformanceCaveat: true});
    return gl && new Workshop(canvas, gl);
  }
  constructor(canvas, gl) {
    Object.assign(this, {canvas, gl, pictures: new Map()});
    this.prepare();
    // The system may take the graphics card away for a moment. The last drawing stays until it comes back.
    canvas.addEventListener('webglcontextlost', event => event.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => this.prepare());
  }
  // Some cards need a while to learn the shaders. The page goes on, and the stages hear when everything is ready.
  prepare() {
    const {gl} = this, news = gl.getExtension('KHR_parallel_shader_compile');
    const programs = [PAINT, NOTHING].map(fragment => this.program(SOLID, fragment));
    const later = ms => { clearTimeout(this.timer); this.timer = setTimeout(look, ms); };
    const look = () => {
      if (gl.isContextLost()) return;
      if (news && !programs.every(program => gl.getProgramParameter(program, news.COMPLETION_STATUS_KHR))) return later(10);
      this.broken = !programs.every(program => gl.getProgramParameter(program, gl.LINK_STATUS));
      // The card may leave in the middle of this. It will call when it comes back.
      if (gl.isContextLost()) return;
      if (this.broken) console.error(...programs.flatMap(program =>
        [gl.getProgramInfoLog(program), ...gl.getAttachedShaders(program).map(shader => gl.getShaderInfoLog(shader))]));
      else this.setUp(...programs.map(program => this.inspect(program)));
      this.ready = true;
      this.onReady?.();
    };
    clearTimeout(this.timer);
    this.ready = false;
    // Firefox has no such news, and asking too soon would freeze the page. So the page goes first, however slowly it comes.
    if (news) look();
    else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => later(200), {once: true});
    else later(200);
  }
  setUp(solid, dark) {
    const {gl} = this, {at} = solid;
    // Pictures taken before this point are blank.
    Object.assign(this, {solid, dark, meshes: new Map(), pictures: new Map()});
    gl.useProgram(this.solid.program);
    const list = Object.values(FINISHES);
    gl.uniform3fv(at.color, list.flatMap(([color]) => linear(color)));
    gl.uniform3fv(at.vein, list.flatMap(([, vein]) => vein ? linear(vein) : [-1, -1, -1]));
    gl.uniform2fv(at.surface, list.flatMap(([, , rough = .4, metal = 0]) => [rough, metal]));
    gl.uniform1i(at.dust, 0);
    gl.uniform1i(at.depths, 1);
    gl.uniform1i(at.shadow, 2);

    // A cube of random grains. The card blends them into wood.
    let seed = 7;
    const grains = Uint8Array.from({length: 32 ** 3}, () => (seed = seed * 16807 % 2147483647) >> 8 & 255);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_3D, gl.createTexture());
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, 32, 32, 32, 0, gl.RED, gl.UNSIGNED_BYTE, grains);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

    // What the lamp sees. It is read twice: as distances, and as lit or not.
    this.reach = 2048;
    const seen = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, seen);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.reach, this.reach);
    for (const [slot, filter, compare] of [[1, gl.NEAREST, gl.NONE], [2, gl.LINEAR, gl.COMPARE_REF_TO_TEXTURE]]) {
      const sampler = gl.createSampler();
      for (const side of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.samplerParameteri(sampler, side, filter);
      for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.samplerParameteri(sampler, side, gl.CLAMP_TO_EDGE);
      gl.samplerParameteri(sampler, gl.TEXTURE_COMPARE_MODE, compare);
      gl.activeTexture(gl.TEXTURE0 + slot);
      gl.bindTexture(gl.TEXTURE_2D, seen);
      gl.bindSampler(slot, sampler);
    }
    this.shade = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shade);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, seen, 0);
    gl.drawBuffers([gl.NONE]);
    const z = unit([4, 4.4, -6.8]), x = unit(cross(z, [0, 0, 1])), y = cross(x, z), wide = 6.8, deep = 12;
    const from = [0, 1.2, 0];
    this.sun = times(scale(1 / wide, 1 / wide, 1 / deep), [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, 0, 0, 0, 1], move(...from.map(v => -v)));
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  program(vertex, fragment) {
    const {gl} = this, program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    return program;
  }
  inspect(program) {
    const {gl} = this, at = {};
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const name = gl.getActiveUniform(program, i).name.replace('[0]', '');
      at[name] = gl.getUniformLocation(program, name);
    }
    return {program, at};
  }
  // A shape is sent to the card the first time somebody needs it.
  mesh(shape) {
    const {gl} = this;
    if (!this.meshes.has(shape)) {
      const skin = gl.createVertexArray();
      gl.bindVertexArray(skin);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shape.points), gl.STATIC_DRAW);
      for (const [slot, size, start] of [[0, 3, 0], [1, 3, 12], [2, 4, 24]]) {
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 40, start);
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(shape.faces), gl.STATIC_DRAW);
      this.meshes.set(shape, {skin, count: shape.faces.length});
    }
    return this.meshes.get(shape);
  }
  pieces({at}, parts) {
    const {gl} = this;
    for (const {shape, matrix, coat = 'maple', own = [0, 0], look, mouth} of parts) {
      const {skin, count} = this.mesh(shape);
      gl.bindVertexArray(skin);
      gl.uniformMatrix4fv(at.model, false, matrix);
      if (at.coat) {
        gl.uniform1i(at.coat, FINISH.indexOf(coat));
        gl.uniform2iv(at.own, own);
        if (look) gl.uniform4fv(at.look, look);
        if (mouth) gl.uniform4fv(at.mouth, mouth);
      }
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
    }
  }
  // Draw the actors and the table on two canvases, so that cards can hang in between.
  draw({parts, clear = [], blobs, table, camera, width, height, night = 0}, cast, floor) {
    const {gl, canvas, solid, dark, reach} = this;
    if (!this.ready || gl.isContextLost()) return;
    const low = floor ? floor.canvas.height : 0;
    if (canvas.width < width || canvas.height < height + low) {
      canvas.width = Math.max(canvas.width, width);
      canvas.height = Math.max(canvas.height, height + low);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shade);
    gl.viewport(0, 0, reach, reach);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(dark.program);
    gl.uniformMatrix4fv(dark.at.camera, false, this.sun);
    this.pieces(dark, parts.filter(part => !part.air));

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.SCISSOR_TEST);
    gl.useProgram(solid.program);
    gl.uniformMatrix4fv(solid.at.camera, false, camera.matrix);
    gl.uniformMatrix4fv(solid.at.sun, false, this.sun);
    gl.uniform3fv(solid.at.eye, camera.eye);
    if (blobs.length) gl.uniform4fv(solid.at.blobs, blobs.slice(0, 28).flat());
    gl.uniform1i(solid.at.crowd, Math.min(28, blobs.length));
    gl.uniform1f(solid.at.night, night);
    // The stage sits at the top of the canvas and the table right below it.
    const views = [[canvas.height - height, height, parts]];
    if (floor) {
      gl.uniform4fv(solid.at.middle, table.middle);
      views.push([canvas.height - height - low, low, [table]]);
    }
    for (const [y, tall, things] of views) {
      gl.viewport(0, y, width, height);
      gl.scissor(0, y, width, tall);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      this.pieces(solid, things);
      if (things === parts && clear.length) {
        gl.enable(gl.BLEND);
        this.pieces(solid, clear);
        gl.disable(gl.BLEND);
      }
    }
    gl.disable(gl.SCISSOR_TEST);
    for (const [context, y, tall] of [[cast, 0, height], [floor, height, low]]) {
      context?.clearRect(0, 0, width, tall);
      context?.drawImage(canvas, 0, y, width, tall, 0, 0, width, tall);
    }
  }
  // Draw a toy or a helper on a square, a bit smaller while its corners pass by.
  sketch(name, paper, turn = 0) {
    const {width, height} = paper.canvas, {parts, fit} = HELPER.test(name) ? portrait(name) : measure(name);
    const {unit, y} = VIEW, camera = new Camera(), half = fit.wide * unit / 2 / .963;
    const [a, b] = [50 / half, 37.5 / half], [right, up] = fit.middle.map(v => v * unit);
    camera.matrix = times([a, 0, 0, 0, 0, b, 0, 0, 0, 0, 1, 0, -a * right / 50, -b * (up + 37.5 - y) / 37.5, 0, 1], camera.matrix);
    const root = times(spin('z', turn), scale(1 - .12 * Math.abs(Math.sin(turn * rad))));
    this.draw({parts: parts.map(({pose, ...part}) => ({...part, matrix: pose ? times(root, pose({time: 0, beat: 0})) : root})), blobs: [], camera, width, height}, paper);
  }
  // A small picture of a toy, for the cards. It is taken once and copied.
  picture(name) {
    if (!this.pictures.has(name)) {
      const print = Object.assign(document.createElement('canvas'), {width: 128, height: 128});
      this.sketch(name, print.getContext('2d'));
      this.pictures.set(name, print);
    }
    return this.pictures.get(name);
  }
}
// The table takes this much of the stage, from the bottom up, however it turns.
const FLOOR = .5;
