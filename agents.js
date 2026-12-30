// The agents are the logos of their tools, up and walking: the Claude Code mascot, a dot that wears the OpenAI logo
// and the Antigravity arch. Outlines and colors are the official ones, drawn here. Nothing is loaded.
// These logos belong to their owners.

const KNOT = 'M9.205 8.658v-2.26c0-.19.072-.333.238-.428l4.543-2.616c.619-.357 1.356-.523 2.117-.523 2.854 0 4.662 2.212 4.662 4.566 0 .167 0 .357-.024.547l-4.71-2.759a.797.797 0 00-.856 0l-5.97 3.473zm10.609 8.8V12.06c0-.333-.143-.57-.429-.737l-5.97-3.473 1.95-1.118a.433.433 0 01.476 0l4.543 2.617c1.309.76 2.189 2.378 2.189 3.948 0 1.808-1.07 3.473-2.76 4.163zM7.802 12.703l-1.95-1.142c-.167-.095-.239-.238-.239-.428V5.899c0-2.545 1.95-4.472 4.591-4.472 1 0 1.927.333 2.712.928L8.23 5.067c-.285.166-.428.404-.428.737v6.898zM12 15.128l-2.795-1.57v-3.33L12 8.658l2.795 1.57v3.33L12 15.128zm1.796 7.23c-1 0-1.927-.332-2.712-.927l4.686-2.712c.285-.166.428-.404.428-.737v-6.898l1.974 1.142c.167.095.238.238.238.428v5.233c0 2.545-1.974 4.472-4.614 4.472zm-5.637-5.303l-4.544-2.617c-1.308-.761-2.188-2.378-2.188-3.948A4.482 4.482 0 014.21 6.327v5.423c0 .333.143.571.428.738l5.947 3.449-1.95 1.118a.432.432 0 01-.476 0zm-.262 3.9c-2.688 0-4.662-2.021-4.662-4.519 0-.19.024-.38.047-.57l4.686 2.71c.286.167.571.167.856 0l5.97-3.448v2.26c0 .19-.07.333-.237.428l-4.543 2.616c-.619.357-1.356.523-2.117.523zm5.899 2.83a5.947 5.947 0 005.827-4.756C22.287 18.339 24 15.84 24 13.296c0-1.665-.713-3.282-1.998-4.448.119-.5.19-.999.19-1.498 0-3.401-2.759-5.947-5.946-5.947-.642 0-1.26.095-1.88.31A5.962 5.962 0 0010.205 0a5.947 5.947 0 00-5.827 4.757C1.713 5.447 0 7.945 0 10.49c0 1.666.713 3.283 1.998 4.448-.119.5-.19 1-.19 1.499 0 3.401 2.759 5.946 5.946 5.946.642 0 1.26-.095 1.88-.309a5.96 5.96 0 004.162 1.713z';
// The arch is painted with spots of blurred color: how much blur, and an oval (middle, radii and turn) or an outline.
const SPOTS = [
  ['#ffe432', 8.1, 63.3, -8.7, 48.4, 57, 96.5], ['#fc413d', 39.2, 189.7, 57.2, 62.7, 64, 76.9],
  ['#00b95c', 33.3, 3.9, 71.1, 65.5, 84.8, 74.1], ['#00b95c', 33.3, 3.9, 71.1, 65.5, 84.8, 74.1], ['#00b95c', 33.3, 8.6, 73.7, 64.2, 70.7, 45.6],
  ['#3186ff', 31.7, 145.7, 205.3, 61.6, 59.4, 76.9], ['#fbbc04', 28.7, 102, -15.3, 71.3, 75.2, 114.2],
  ['#3186ff', 25.6, 'M-9.8 300.6C-48.9 285.3 17.9 159.2 34.5 116.9 51.1 74.6 96.2 52.8 135.2 68.1 174.2 83.5 220.5 167.9 203.9 210.1 187.3 252.4 29.2 315.9-9.8 300.6z'],
  ['#749bff', 22.9, 'M226.8 143.6C216.3 155.8 189 149.6 165.8 129.7 142.6 109.9 132.3 83.9 142.8 71.7 153.2 59.5 180.5 65.7 203.7 85.6 226.9 105.4 237.2 131.4 226.8 143.6z'],
  ['#fc413d', 19.4, 181.5, 33.1, 94, 58.4, 34.1], ['#ffee48', 24, 34.6, 45.5, 50.4, 29.3, 112.5]
];

// One square sheet per logo, for the workshop to print.
const printLogos = () => [
  pen => {
    // This sheet covers the whole dot, and the logo is on its belly.
    const sky = pen.createLinearGradient(0, 0, 0, 512);
    for (const [at, color] of [[0, '#b3a8ff'], [.34, '#8298ff'], [.62, '#5f7cff'], [1, '#3d48f6']]) sky.addColorStop(at, color);
    pen.fillStyle = sky;
    pen.fillRect(0, 0, 512, 512);
    pen.setTransform(11.13, 0, 0, 11.13, 122.4, 118);
    pen.fillStyle = '#fff';
    pen.fill(new Path2D(KNOT), 'evenodd');
  },
  pen => {
    const k = 512 / 207;
    pen.fillStyle = '#3186ff';
    pen.fillRect(0, 0, 512, 512);
    // A shape out of the sheet drops only its shadow on it. That is a blur every browser knows.
    pen.setTransform(k, 0, 0, k, -4000, 0);
    pen.shadowOffsetX = 4000;
    for (const [color, blur, ...shape] of SPOTS) {
      const spot = new Path2D(shape.length > 1 ? undefined : shape[0]), [x, y, wide, high, turn] = shape;
      if (shape.length > 1) spot.ellipse(x, y, wide, high, turn * rad, 0, 2 * Math.PI);
      Object.assign(pen, {fillStyle: color, shadowColor: color, shadowBlur: 2 * blur * k});
      pen.fill(spot);
    }
  }
].map(paint => {
  const sheet = Object.assign(document.createElement('canvas'), {width: 512, height: 512});
  paint(sheet.getContext('2d'));
  return sheet;
});

// The same poses for other bodies. The hands go where the body leaves them: how far apart, how close and how high.
// A pose can also have its own places.
function posesFor([x, y, z], [wide, high], own = {}) {
  const poses = {};
  for (const [name, mood] of Object.entries(MOODS)) {
    const pose = poses[name] = {...mood};
    for (const [hand, side] of [['r', 1], ['l', -1]]) if (hand + 'x' in mood) {
      pose[hand + 'x'] = side * (x + wide * (side * mood[hand + 'x'] - REST.rx));
      pose[hand + 'y'] = y + mood[hand + 'y'] - REST.ry;
      pose[hand + 'z'] = z + high * (mood[hand + 'z'] - REST.rz);
    }
    Object.assign(pose, own[name]);
  }
  return poses;
}
// They have no neck: the whole body looks around, nods and tilts.
const trunk = (p, {roll, bob}, middle = .19) => times(move(0, 0, middle + bob + p.rise), spin('z', .35 * p.look),
  spin('x', p.lean + .4 * p.nod), spin('y', p.sway + .6 * p.tip + 5.5 * roll), move(0, 0, -middle));
// They have no mouth either, so they stretch a little with each syllable.
const speak = p => scale(1 - .02 * p.jaw, 1 - .02 * p.jaw, 1 + .05 * p.jaw);

// The mascot is made of blocks on a grid of 24. Its arms come out of its sides as far as they need.
const PIXEL = 2.05 / 24;
const pixels = (w, x, z, wide, high, deep, finish = 'clay', y = 0) => w.box(x * PIXEL, y, z * PIXEL, wide * PIXEL, deep, high * PIXEL, finish, {bevel: .035});
const MASCOT = shaped(w => pixels(w, 0, 8.96, 18, 12.08, .74));
const LEG = shaped(w => pixels(w, 0, 2.5, 1.51, 5, .28));
const SLEEVE = shaped(w => w.box(0, 0, .5, .4, .265, 1, 'clay', {bevel: .035}));
const FIST = shaped(w => w.box(0, 0, 0, .4, .265, .29, 'clay', {bevel: .035}));
const EYE = shaped(w => pixels(w, 0, 0, 1.5, 2.85, .05, 'ink'));
const SMILE = shaped(w => [[-1.15, -.45], [0, .45], [1.15, -.45]].forEach(([x, z]) => pixels(w, x, z, 1.5, 1.5, .05, 'ink')));

// The dot is a pillow with six soft lobes and a high forehead. x goes right, y goes up and z comes to the reader.
function pillow(a, b) {
  const k = Math.max(0, Math.cos(a)) ** .55, s = Math.sin(a), lobes = .85 + .15 * Math.sqrt(Math.cos(3 * (b - Math.PI / 2)) ** 2 + .05);
  const r = k * mix(1, lobes, Math.min(1, 1.15 * k * k)), high = Math.sin(b);
  return [1.06 * r * Math.cos(b), (high > 0 ? 1.12 : 1.03) * r * high, .7 * Math.sign(s) * Math.abs(s) ** .85];
}
const DOT = shaped(w => {
  const rows = 32, columns = 84, e = 1e-3;
  w.sheet(rows, columns, (row, column) => {
    const p = row / rows * 2 - 1, a = Math.sign(p) * Math.acos(Math.min(1, Math.cos(p * Math.PI / 2) ** (1 / .55))), b = column / columns * 2 * Math.PI;
    if (row % rows === 0) return [[0, 0, .7 * p], [0, 0, p]];
    return [pillow(a, b), unit(cross(plus(pillow(a, b + e), pillow(a, b - e), -1), plus(pillow(a + e, b), pillow(a - e, b), -1)))];
  }, 'coat', spin('x', 90));
});
const PAW = shaped(w => w.ball(0, 0, 0, .17, .17, .17, 'coat'));
const SOLE = shaped(w => w.ball(0, 0, 0, .24, .3, .15, 'coat'));
const BEAD = shaped(w => w.ball(0, 0, 0, .085, .04, .125, 'jet'));
const GLINT = shaped(w => w.ball(-.024, -.036, .052, .026, .012, .03, 'spark'));
const WINK = shaped(w => {
  const at = i => [.115 * Math.cos((22 + 13.6 * i) * rad), 0, .092 * Math.sin((22 + 13.6 * i) * rad) - .05];
  for (let i = 0; i < 10; i++) w.stick(at(i), at(i + 1), .019, 'jet', {caps: true});
});

// The arch is a thick ribbon between its two edges. Points come from its drawing, 207 wide.
const ARCH = shaped(w => {
  const size = 1.95 / 207, soft = 5, columns = 4 * soft + 4, bevel = .1, deep = .5;
  const edge = points => {
    const half = Array.from({length: 30}, (_, i) => [0, 1].map(k => points.reduce((sum, p, n) => sum + [1, 3, 3, 1][n] * (i / 29) ** n * (1 - i / 29) ** (3 - n) * p[k], 0)));
    return [...half, ...half.slice(0, -1).reverse().map(([x, y]) => [206.8 - x, y])].map(([x, y]) => [(x - 103.4) * size, (103.5 - y) * size]);
  };
  const outer = edge([[20.38, 170.48], [61.27, 130.83], [52.6, 21.78], [103.4, 21.78]]), inner = edge([[31.53, 181.64], [69.95, 155.61], [67.47, 109.76], [103.4, 109.76]]);
  const last = outer.length - 1;
  w.sheet(last + 2, columns, (row, column) => {
    const i = clamp(row - 1, 0, last), [ox, oy] = outer[i], [ix, iy] = inner[i], half = Math.hypot(ox - ix, oy - iy) / 2, way = unit([ox - ix, oy - iy, 0]);
    const middle = [(ox + ix) / 2, (oy + iy) / 2, 0], end = row === 0 ? 1 : row === last + 2 ? -1 : 0;
    if (end) return [middle, [end * way[1], -end * way[0], 0]];
    const q = column % columns, corner = Math.floor(q / (soft + 1)), a = -(corner * 90 + q % (soft + 1) * 90 / soft) * rad, b = Math.min(bevel, half * .96);
    const across = [1, -1, -1, 1][corner] * (half - b) + b * Math.cos(a), depth = [-1, -1, 1, 1][corner] * (deep / 2 - b) + b * Math.sin(a);
    return [plus([middle[0], middle[1], depth], way, across), [way[0] * Math.cos(a), way[1] * Math.cos(a), Math.sin(a)]];
  }, 'print', spin('x', 90));
});
const GLOVE = shaped(w => w.ball(0, 0, 0, .12, .12, .12, 'cobalt'));

const AGENTS = {
  claude: {
    // Blocks for a throat too: square waves in steps, like an old game.
    voice: {wave: 'square', low: 2, breath: 0, bright: 1.4, crisp: true, loud: .3},
    name: 'Claude Code', size: 1, stride: .7, girth: .3, twist: .6, fit: {wide: 2.3, middle: [0, .66]},
    moods: posesFor([.888, 0, .641], [.6, .62], {look: {rx: .88, ry: -.45, rz: .47}, think: {rx: .62, ry: -.62, rz: .62, lx: -.8, ly: -.1, lz: .56}}),
    build(p, {add, shade, ahead, step, hands, ...walk}) {
      const body = times(trunk(p, walk), speak(p)), g = p.gait;
      add(MASCOT, body);
      for (const i of [-1, 1]) {
        const at = times(body, move(i * 5.26 * PIXEL + p.gx, -.365, 10.47 * PIXEL + p.gz));
        add(...p.happy > .5 ? [SMILE, at] : [EYE, times(at, scale(1, 1, Math.max(.12, p.eyes)))]);
      }
      // Eight short legs that take turns, like a crab.
      [-6.755, -3.755, 3.755, 6.755].forEach((x, n) => [-.2, .14].forEach((y, row) => {
        const {along, up} = step((n + row) % 2 ? 1 : -1);
        add(LEG, move(x * PIXEL + ahead[0] * along * g, y + ahead[1] * along * g, .1 * up * g));
      }));
      for (const [i, hand] of hands) {
        const shoulder = place(body, [i * .72, 0, .641]), z = unit(plus(hand, shoulder, -1)), x = unit(plus([0, 1, 0], z, -z[1]));
        const turned = [...x, 0, ...cross(z, x), 0, ...z, 0];
        add(SLEEVE, times([...turned, ...shoulder, 1], scale(1, 1, Math.hypot(...plus(hand, shoulder, -1)))));
        add(FIST, [...turned, ...hand, 1]);
        shade(.14, hand);
      }
      for (const i of [-1, 0, 1]) shade(.5, [.45 * i, 0, .8], body);
    }
  },
  codex: {
    // A low mumble through the plush, which opens and shuts with each syllable.
    voice: {low: -4, deep: 1.1, breath: .15, bright: .65, shut: .4, bend: .1, tail: 55, loud: 1.3},
    name: 'Codex', badge: true, size: .9, stride: 1.1, girth: .42, twist: .6, fit: {wide: 2.7, middle: [0, 1.13]},
    moods: posesFor([1.04, -.2, .84], [.68, .75], {look: {rx: .72, ry: -.7, rz: 1.48}, think: {rx: .9, ry: -.36, rz: 1.86, lx: -.9, ly: -.3, lz: .62}}),
    // Its eyes are close to its top, so it hardly leans back: they would leave its head.
    build(p, {add, shade, ahead, step, hands, size, ...walk}) {
      const upright = {...p, lean: Math.max(p.lean, .2 * p.lean), nod: Math.max(p.nod, .2 * p.nod)};
      const body = times(trunk(upright, walk), speak(p)), g = p.gait, coat = 'azure', fur = .045 * size;
      add(DOT, times(body, move(0, 0, 1.17)), {coat, fur: .055 * size, decal: [0, 0, 0, 2.3]});
      for (const i of [-1, 1]) {
        const at = times(body, move(i * .196 + p.gx, -.653, 1.995 + .6 * p.gz), spin('z', 6.4 * i), spin('x', -15.4));
        if (p.happy > .5) add(WINK, at);
        else {
          add(BEAD, times(at, scale(1, 1, Math.max(.13, p.eyes))));
          if (p.eyes > .5) add(GLINT, at);
        }
        const {along, up} = step(i), foot = [i * .36 + ahead[0] * along * g, -.1 + ahead[1] * along * g, .13 + .17 * up * g];
        add(SOLE, times(move(...foot), spin('x', (up * 24 - along * 18) * g)), {coat: 'indigo', fur});
        shade(.2, foot);
      }
      for (const [, hand] of hands) {
        add(PAW, move(...hand), {coat, fur});
        shade(.17, hand);
      }
      shade(.85, [0, 0, 1.17], body);
    }
  },
  antigravity: {
    // It whistles, with a lot of air and some echo.
    voice: {wave: 'sine', low: 5, deep: 1.1, breath: 2.2, bright: .8, hum: .3, tremble: .012, tail: 70, echo: .5, loud: .46},
    name: 'Antigravity', size: .95, stride: 1.4, girth: .3, twist: .6, floats: true, fit: {wide: 2.4, middle: [0, 1.22]},
    moods: posesFor([.98, -.2, 1.2], [.5, .5], {look: {rx: .78, ry: -.4, rz: 1.1}, think: {rx: .5, ry: -.5, rz: 1.1, lx: -.9, ly: -.2, lz: 1.05}}),
    // It floats, and leans the way it goes.
    build(p, {add, shade, ahead, hands, time, ...walk}) {
      const body = times(move(0, 0, .28 + .05 * Math.sin(time / 620)), trunk(p, walk, 1), spin('y', 9 * ahead[0] * p.gait), speak(p));
      add(ARCH, times(body, move(0, 0, .98)), {decal: [1, 0, 0, 1.95]});
      for (const [, hand] of hands) {
        add(GLOVE, move(...hand));
        shade(.12, hand);
      }
      shade(.4, [0, 0, 1.25], body);
      for (const i of [-1, 1]) shade(.2, [.55 * i, 0, .6], body);
    }
  }
};
