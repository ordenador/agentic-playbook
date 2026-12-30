// How a wooden helper moves. Its joints hang from springs, so every change of pose has weight:
// hands swing past the mark and settle, the head arrives a little late, and feet stay where they land.

const REST = {
  turn: 20, lean: 0, sway: 0, rise: 0,           // body: around, forward, sideways and up
  look: 0, nod: 0, tip: 0,                       // head: around, down and sideways
  rx: .55, ry: -.2, rz: .46,                     // the hand that works
  lx: -.55, ly: -.2, lz: .46,                    // the other one
  gx: 0, gz: 0, eyes: 1, happy: 0,               // where the eyes point, how open they are
  smile: 1, jaw: 0, lips: 1,
  lens: 0, pencil: 0, mallet: 0,                 // tools
  watch: .8                                      // how much it follows what happens on stage
};
const MOODS = {
  rest: REST,
  idle: {},
  blink: {eyes: 0, nod: 13, lean: 5, tip: 6, watch: 0},
  talk: {turn: 22, rx: .86, ry: -.42, rz: 1.04, jaw: .62, watch: .5},
  point: {turn: 26, rx: 1.12, ry: -.3, rz: 1.06, gx: .04, lean: 3, watch: .7},
  tap: {turn: 26, rx: .98, ry: -.46, rz: 1.5, gx: .05, gz: .035, lean: 5, nod: -8, watch: .3},
  think: {turn: 16, rx: .34, ry: -.7, rz: .985, lx: .02, ly: -.56, lz: .7, gx: .045, gz: .05, smile: 0, lips: .65, tip: 7, nod: -4, watch: .25},
  cheer: {turn: 8, rx: .86, ry: -.12, rz: 1.78, lx: -.86, ly: -.12, lz: 1.78, eyes: 0, happy: 1, jaw: 1, nod: -7, watch: 0},
  carry: {turn: 22, rx: .4, ry: -.74, rz: .74, lx: -.4, ly: -.74, lz: .74, lean: -4, watch: .5},
  look: {turn: 20, rx: .7, ry: -.8, rz: .86, gx: .03, lens: 1, lean: 7, watch: .35},
  write: {turn: 28, rx: .86, ry: -.52, rz: .98, gx: .05, gz: -.02, pencil: 1, nod: 5, lean: 4, watch: .2},
  oops: {turn: 14, rx: .56, ry: -.52, rz: 1.1, lx: -.56, ly: -.52, lz: 1.1, eyes: 1.32, smile: 0, jaw: .85, lips: .55, lean: -7, watch: .5},
  shrug: {turn: 10, rx: .92, ry: -.34, rz: .98, lx: -.92, ly: -.34, lz: .98, gz: .04, smile: 0, lips: .65, tip: 10, rise: .03, watch: .3},
  walk: {turn: 58, lean: 7, rx: .47, ry: -.08, rz: .58, lx: -.47, ly: -.08, lz: .58, watch: .15},
  build: {turn: 30, rx: .74, ry: -.5, rz: 1.05, gx: .05, gz: -.03, mallet: 1, lean: 8, nod: 7, watch: 0}
};
// How the mouth looks with each vowel, and closed. The rest of the face keeps its mood.
const LIPS = {
  a: {jaw: 1, lips: 1}, e: {jaw: .6, lips: 1.1}, i: {jaw: .4, lips: 1.2},
  o: {jaw: .85, lips: .62, smile: .1}, u: {jaw: .5, lips: .42, smile: .1}, '': {jaw: 0}
};
// How fast each spring is and how soon it stops swinging.
const SPRINGS = {turn: [3, .8], look: [2.6, .7], nod: [3, .62], tip: [2.6, .55], lean: [2.8, .5], sway: [2.6, .5], rise: [4, .5],
  eyes: [9, 1], happy: [9, 1], smile: [6, 1], jaw: [8, .8], lips: [7, 1], gx: [6, .9], gz: [6, .9],
  lens: [5, .62], pencil: [5, .62], mallet: [5, .62], watch: [3, 1], body: [4.6, .28], gait: [5, 1], aim: [6, .9]};
const HAND = [3.9, .6];

const SHOULDER = [.37, -.02, .78], NECK = .9;
const BODY = shaped(w => {
  w.cylinder(0, 0, .56, .43, .74, 'coat', {bevel: .14});
  w.cylinder(0, 0, .43, .44, .065, 'brass', {bevel: .02});
  for (const z of [.59, .77]) w.cylinder(0, -.427, z, .045, .04, 'brass', {bevel: .013, front: true});
});
const HEAD = shaped(w => w.inside(move(0, 0, -NECK), () => {
  w.cylinder(0, 0, 1.33, .59, .91, 'face', {bevel: .22});
  w.cylinder(0, 0, 1.75, .637, .14, 'coat', {bevel: .055});
  w.cylinder(0, 0, 1.858, .56, .245, 'coat', {bevel: .095});
  w.cylinder(0, 0, 1.993, .126, .09, 'walnut');
  w.ball(0, 0, 2.04, .118, .118, .07, 'brass');
  sides(i => w.ball(.567 * i, 0, 1.32, .082, .114, .137, 'wood'));
}));
const FOOT = shaped(w => w.ball(0, 0, 0, .2, .28, .148, 'walnut'));
const PALM = shaped(w => w.ball(0, 0, 0, .145, .15, .145, 'maple'));
const JOINT = shaped(w => w.ball(0, 0, 0, .116, .116, .116, 'coat'));
const BONE = shaped(w => w.stick([0, 0, 0], [0, 0, 1], .115, 'coat'));
// Tools start at the hand. Each one exists for both hands.
const both = build => new Map([-1, 1].map(i => [i, shaped(w => build(w, i))]));
const LENS = both((w, i) => {
  w.ring(-.43 * i, -.22, .51, .33, .055, 'brass');
  w.stick([-.23 * i, -.21, .23], [.06 * i, -.12, -.1], .058, 'walnut', {caps: true});
});
const GLASS = both((w, i) => w.cylinder(-.43 * i, -.21, .51, .31, .012, 'glass', {bevel: .003, front: true}));
const PENCIL = both((w, i) => {
  const [a, b, tip] = [[-.16 * i, -.1, .34], [.3 * i, -.16, -.3], [.38 * i, -.17, -.41]];
  w.stick(a, b, .062, 'honey');
  w.stick(a, [-.21 * i, -.094, .41], .064, 'rust');
  w.stick(b, tip, .062, 'maple', {taper: .16});
  w.ball(...tip, .02, .02, .02, 'ink');
});
const MALLET = both(w => {
  w.stick([0, 0, -.12], [0, 0, .5], .05, 'maple', {caps: true});
  w.stick([-.25, 0, .54], [.25, 0, .54], .155, 'walnut');
  sides(i => w.stick([.17 * i, 0, .54], [.225 * i, 0, .54], .165, 'brass'));
});
const PEG = shaped(w => w.cylinder(0, 0, -.2, .075, .4, 'maple', {bevel: .025}));
const STUMP = shaped(w => w.cylinder(0, 0, .11, .27, .22, 'walnut', {bevel: .05}));

// What sets one actor apart: its coat, its poses, how far it goes with two steps, how much wider than a wooden helper
// it is, how much it turns away from the reader, and how it is put together.
const WOODEN = {
  coat: 'honey', moods: MOODS, stride: 1.16, girth: 0, twist: 1,
  // A head, a body, two arms and two feet.
  build(p, {add, shade, ahead, step, roll, bob, hands}) {
    const feet = [-1, 1].map(i => {
      const {along, up} = step(i), g = p.gait, heading = Math.atan2(ahead[0], -ahead[1]) / rad;
      const at = [i * (.24 - .05 * g) + ahead[0] * along * g, -.1 * (1 - g) + ahead[1] * along * g, .15 + .17 * up * g];
      add(FOOT, times(move(...at), spin('z', clamp(heading, -80, 80) * g * .8), spin('x', (up * 24 - along * 18) * g)));
      return at;
    });
    const torso = times(move(0, 0, .19 + bob + p.rise), spin('x', p.lean), spin('y', p.sway + 5.5 * roll), move(0, 0, -.19));
    add(BODY, torso);
    const head = times(torso, move(0, 0, NECK), spin('z', p.look), spin('x', p.nod), spin('y', p.tip - 3 * roll));
    add(HEAD, head, {look: [p.gx, p.gz, p.eyes, p.happy], mouth: [p.smile, clamp(p.jaw, 0, 1.2), p.lips, 0]});
    for (const [i, hand] of hands) {
      const shoulder = place(torso, [i * SHOULDER[0], SHOULDER[1], SHOULDER[2]]);
      const far = Math.hypot(...plus(hand, shoulder, -1)), bend = Math.min(1, far / .7);
      const elbow = plus(plus(shoulder, plus(hand, shoulder, -1), .5), [i * .1, .05, -.1], bend);
      for (const [a, b] of [[shoulder, elbow], [elbow, hand]]) add(BONE, times(aim(a, b), scale(1, 1, Math.hypot(...plus(b, a, -1)))));
      add(JOINT, move(...shoulder));
      add(JOINT, move(...elbow));
      add(PALM, move(...hand));
    }
    shade(.62, [0, 0, 1.34 - NECK], head);
    shade(.43, [0, 0, .5], torso);
    for (const at of feet) shade(.2, at);
    for (const [, at] of hands) shade(.13, at);
  }
};

class Puppet {
  constructor(order = 0, looks = WOODEN) {
    this.now = {...looks.moods.rest, body: 1, gait: 0, aim: 0};
    this.speed = Object.fromEntries(Object.keys(this.now).map(key => [key, 0]));
    Object.assign(this, {looks, order, mood: 'idle', way: 1, time: order * 730, life: 0, steps: 0, going: [1, 0], peg: 1, next: 1, blow: 0});
  }
  // With a new mood comes a new face, and whatever it was saying is over.
  get mood() {
    return this.feels;
  }
  set mood(name) {
    Object.assign(this, {feels: name, mouth: undefined});
  }
  // Where every joint wants to be. Facing left is the same pose in a mirror.
  goals() {
    const {way, looks: {moods, twist}} = this, goal = {...moods.rest, ...moods[this.mood], body: 1, gait: Number(this.mood === 'walk'), aim: Number(Boolean(this.reaching))};
    if (way < 0) {
      for (const key of ['turn', 'sway', 'look', 'tip', 'gx']) goal[key] *= -1;
      for (const axis of 'xyz') [goal['r' + axis], goal['l' + axis]] = [goal['l' + axis], goal['r' + axis]];
      goal.rx *= -1;
      goal.lx *= -1;
    }
    // Whoever talks looks at the reader.
    if (this.mouth !== undefined) Object.assign(goal, {watch: .1, look: -.6 * goal.turn}, LIPS[this.mouth]);
    if (this.mood === 'walk') {
      const [x, y] = this.going;
      goal.turn = clamp(Math.atan2(x, -y) / rad, -58, 58);
    }
    // Look at whatever is happening, without turning away from the reader.
    if (this.focus) {
      const [x, z] = this.focus, k = goal.watch, around = clamp(Math.atan2(x, 1.5) / rad, -56, 56);
      goal.look += k * clamp(around - goal.turn, -48, 48);
      goal.nod -= k * clamp(Math.atan2(z, Math.hypot(x, 1.5)) / rad * .55, -16, 26);
      goal.gx += k * clamp(x * .035, -.05, .05);
      goal.gz += k * clamp(z * .03, -.03, .045);
    }
    goal.turn *= twist;
    return goal;
  }
  settle() {
    Object.assign(this.now, this.goals());
    for (const key in this.speed) this.speed[key] = 0;
    this.life = 0;
  }
  tick(ms) {
    this.time += ms;
    const goal = this.goals(), {now, speed} = this;
    for (let left = ms / 1000; left > 1e-5; left -= 1 / 120) {
      const dt = Math.min(left, 1 / 120);
      for (const key in now) {
        const [beat, stop] = SPRINGS[key] || HAND, w = 2 * Math.PI * beat;
        speed[key] += (w * w * (goal[key] - now[key]) - 2 * stop * w * speed[key]) * dt;
        now[key] += speed[key] * dt;
      }
    }
  }
  // Turn a point of the workshop into a target for the hand.
  reach(point, spot, size) {
    const [x, y, z] = plus(point, spot, -1).map(v => v / size), c = Math.cos(this.now.turn * rad), s = Math.sin(this.now.turn * rad);
    this.target = [x * c + y * s, y * c - x * s, z];
  }
  // Landing squeezes the body like a spring.
  land(force) {
    this.speed.body -= force;
  }
  // Small movements that never repeat exactly: breathing, talking, waving, hammering.
  gesture() {
    const p = {...this.now}, {life, mood, way} = this, s = this.time / 1000;
    const wave = (beat, shift = 0) => Math.sin((s * beat + shift) * 2 * Math.PI) * life;
    const [hand, other] = way > 0 ? 'rl' : 'lr';
    const shift = (key, by) => { p[key] += by; };
    shift('rise', .007 * wave(.42));
    shift('nod', .9 * wave(.42, .2));
    shift('sway', .8 * wave(.17));
    for (const side of 'rl') shift(side + 'z', .012 * wave(.42, .1));
    p.hover = .05 * wave(.257);
    if (mood === 'talk') {
      if (this.mouth === undefined) p.jaw += .45 * wave(3.1) * Math.sin(s * 5.3) - .12 * life;
      shift(hand + 'z', .1 * wave(1.1));
      shift(hand + 'x', .07 * way * wave(.8, .3));
      shift('nod', 3 * wave(1.1, .15));
    }
    if (mood === 'cheer') {
      shift(hand + 'x', .1 * way * wave(3.3));
      shift(other + 'x', .1 * way * wave(3.3));
      shift('tip', 5 * wave(1.65));
    }
    if (mood === 'think') {
      shift('tip', 2.5 * wave(.31));
      shift('gx', .03 * wave(.27));
    }
    if (mood === 'look') {
      shift(hand + 'x', .13 * wave(.45));
      shift('look', 7 * wave(.45, -.04));
    }
    if (mood === 'write') {
      shift(hand + 'x', way * (.055 * wave(4.3) + .1 * wave(.5)));
      shift(hand + 'z', .035 * wave(6.1));
    }
    if (mood === 'point') shift(hand + 'x', .035 * way * wave(1.2));
    if (mood === 'shrug') shift('rise', .012 * wave(.8));
    if (mood === 'oops') shift('sway', 1.2 * wave(6.5));
    if (mood === 'blink') shift('nod', 2.2 * wave(.3));
    // Eyes close now and then, sometimes twice.
    const blink = (this.time + 400) % 3700, lid = t => t > 0 && t < 150 ? Math.abs(t - 75) / 75 : 1;
    if (life > .5 && p.eyes > .5) p.eyes *= Math.min(lid(blink), this.time % 3 < 1 ? lid(blink - 240) : 1);
    return p;
  }
  // The parts to draw, standing at a point on the table. Also returns the round shapes that cast soft shade.
  parts(spot, size) {
    const p = this.gesture(), {way, steps, looks: {coat, stride, girth, build}} = this, parts = [], clear = [], blobs = [];
    const tall = p.body, wide = 1 / Math.sqrt(Math.max(.4, tall));
    const root = times(move(...spot), spin('z', p.turn), scale(size * wide, size * wide, size * tall));
    const add = (shape, matrix, more) => parts.push({shape, matrix: times(root, matrix), coat, ...more});
    const shade = (r, at, on = move(0, 0, 0)) => blobs.push([...place(times(root, on), at), r * size]);

    // Each foot stays put while the body passes over it, then swings to the next spot.
    const [gx, gy] = this.going, c = Math.cos(p.turn * rad), s = Math.sin(p.turn * rad), ahead = [gx * c + gy * s, gy * c - gx * s];
    const step = i => {
      const u = (steps + (i > 0 ? .5 : 0)) % 1, down = .56;
      const along = u < down ? 1 - 2 * u / down : -Math.cos((u - down) / (1 - down) * Math.PI);
      return {along: along * stride * down / 2, up: u < down ? 0 : Math.sin((u - down) / (1 - down) * Math.PI)};
    };
    const roll = Math.sin(steps * 2 * Math.PI) * p.gait, bob = Math.abs(Math.cos(steps * 2 * Math.PI)) * p.gait * .055;

    const peg = level => .3 + .2 * level;
    const hands = [['l', -1], ['r', 1]].map(([key, i]) => {
      const swing = i * Math.sin(steps * 2 * Math.PI + .5) * .34 * p.gait;
      let hand = [p[key + 'x'] + ahead[0] * swing, p[key + 'y'] + ahead[1] * swing, p[key + 'z'] + bob + p.rise + .05 * Math.abs(swing)];
      if (i === way) {
        // Reach for an exact place, or swing the mallet from beside the head to the top of the peg.
        const goal = [[this.target, p.aim], [[way * (girth + mix(.96, .62, this.blow)), mix(-.5, -.62, this.blow), mix(1.32, peg(this.next) + .19, this.blow)], p.mallet]];
        for (const [spot, k] of goal) if (spot && k > .01) hand = hand.map((v, n) => mix(v, spot[n], clamp(k)));
      }
      return [i, hand];
    });
    const [, grip] = hands[way > 0 ? 1 : 0], held = k => times(move(...grip), scale(Math.max(.001, k)));
    if (p.lens > .02) {
      add(LENS.get(way), held(p.lens));
      clear.push({shape: GLASS.get(way), matrix: times(root, held(p.lens))});
    }
    if (p.pencil > .02) add(PENCIL.get(way), held(p.pencil));
    if (p.mallet > .02) {
      add(MALLET.get(way), times(held(p.mallet), spin('y', way * mix(-14, 84, this.blow))));
      // The mallet pushes the peg into a log.
      const [x, y] = [way * (girth + 1.16), -.62], log = times(move(x, y, 0), scale(clamp(p.mallet)));
      const top = Math.min(peg(this.peg), this.blow > .7 ? grip[2] - .19 : 9);
      add(STUMP, log);
      add(PEG, times(log, move(0, 0, top)));
      shade(.27, [x, y, .1]);
      this.anvil = place(root, [x, y, .34]);
    }
    build(p, {add, shade, ahead, step, roll, bob, hands, size});
    return {parts, clear, blobs, solid: girth > 0};
  }
}
// An agent on its own, for a small picture. It can be busy: "agent-claude carry crate" has a crate in its hands.
// Nothing stands in front of a logo, so whoever wears it on the belly leaves the toy on the floor and points at it.
const AGENT = /^agent-/;
function busy(name) {
  const [agent, wish, toy] = name.split(' '), looks = AGENTS[agent.replace(AGENT, '')], held = wish === 'carry' && !looks.badge;
  return {agent, looks, toy, held, mood: wish === 'carry' && !held ? 'point' : wish};
}
function portrait(name) {
  const {looks, mood, toy, held} = busy(name), {fit} = looks, puppet = new Puppet(0, looks);
  if (mood) Object.assign(puppet, {mood}).settle();
  const parts = puppet.parts([0, 0, 0], 1).parts.map(({matrix, ...part}) => ({...part, pose: () => matrix}));
  if (toy) {
    const {parts: pieces, fit: {wide}} = measure(toy), {turn, rz} = puppet.now;
    const spot = held ? times(spin('z', turn), move(0, -1.05, rz - .55), scale(1 / wide)) : times(move(1.2, -.35, 0), scale(.85 / wide));
    parts.push(...pieces.map(({shape, pose}) => ({shape, pose: state => pose ? times(spot, pose(state)) : spot})));
  }
  // At work it needs more room for its arms and its toy.
  return {parts, fit: mood ? {wide: 1.3 * fit.wide, middle: [.2, fit.middle[1]]} : fit};
}
