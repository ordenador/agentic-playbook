// A small theater for the examples: wooden actors, real text and its own clock.
// Owning the clock lets a scene pause, jump to any step, finish at once for readers
// who prefer less motion, or advance frame by frame while a video is recorded.
const params = new URLSearchParams(location.search);
const en = params.get('lang') ? params.get('lang') === 'en' : !navigator.language.startsWith('es');
const lang = en ? 'en' : 'es';
const t = (es, english) => en ? english : es;

const curves = {
  line: p => p,
  out: p => 1 - (1 - p) ** 3,
  both: p => p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2,
  back: p => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2
};

// Frame order in the sprite sheets.
const POSES = ['idle', 'blink', 'talk', 'point', 'tap', 'think', 'cheer', 'carry', 'look', 'write', 'oops', 'shrug',
  'walk-a', 'walk-b', 'build-a', 'build-b'];
const PROPS = ['bread', 'milk', 'apples', 'cheese', 'eggs', 'clip', 'crate', 'groceries', 'plant', 'ok', 'no', 'bug', 'flag',
  'gear', 'gear-small', 'books', 'clapper', 'watch', 'trophy', 'stamp', 'bulb', 'envelope', 'sign', 'on', 'off', 'drawer',
  'coin', 'block-green', 'block-amber', 'block-red', 'robot', 'scale', 'palette'];
const FOOD = [['bread', t('Pan', 'Bread')], ['milk', t('Leche', 'Milk')], ['apples', t('Manzanas', 'Apples')],
  ['cheese', t('Queso', 'Cheese')], ['eggs', t('Huevos', 'Eggs')]];

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function sprite(name) {
  const node = element('i', undefined, 'prop');
  const i = PROPS.indexOf(name);
  if (i < 0) throw Error('Unknown prop ' + name);
  node.style.setProperty('--c', i % 7);
  node.style.setProperty('--r', Math.floor(i / 7));
  return node;
}

// Inside a card, a picture is raised so its middle lines up with the text.
const RAISE = {bread: 30, apples: 13, cheese: 18, eggs: 13, on: 25, off: 25, clip: 12, bug: 18, envelope: 14};
function icon(name) {
  const node = sprite(name);
  node.style.translate = `0 -${RAISE[name] || 0}%`;
  return node;
}

// Anything on stage. Positions use a 100 × 75 board, so a scene fits a phone or a thumbnail.
class Actor {
  constructor(scene, node, {x = 0, y = 0, w, z, s = 1, r = 0, hidden = true} = {}) {
    Object.assign(this, {scene, node, x, y, s, r, o: hidden ? 0 : 1, flip: 1, since: 0});
    node.classList.add('actor');
    if (w) node.style.width = w + 'cqw';
    if (z !== undefined) node.style.zIndex = z;
    scene.layer.append(node);
    this.draw();
  }
  draw() {
    const n = value => Math.round(value * 100) / 100;
    this.node.style.transform = `translate(${n(this.x)}cqw, ${n(this.y)}cqw) rotate(${n(this.r)}deg) scale(${n(this.s * this.flip)}, ${n(this.s)})`;
    this.node.style.opacity = n(this.o);
  }
  // Nothing written leaves the stage before there has been time to read it.
  async read() {
    if (!this.node.classList.contains('text')) return;
    const words = this.node.textContent.trim().split(/\s+/).length;
    const left = this.since + 500 + 250 * words - this.scene.time;
    if (left > 0) await this.scene.wait(left);
  }
  async to(goal, ms = 450, curve = curves.both) {
    if (goal.o === 0) await this.read();
    const from = {};
    for (const key in goal) from[key] = this[key];
    return this.scene.tween(ms, p => {
      for (const key in goal) this[key] = from[key] + (goal[key] - from[key]) * p;
      this.draw();
    }, curve);
  }
  show(way = 'pop', ms = 420) {
    const goal = {o: 1};
    const start = {pop: {s: this.s * .6}, drop: {y: this.y - 12}, rise: {y: this.y + 7}, left: {x: this.x - 12}, right: {x: this.x + 12}}[way] || {};
    for (const key in start) goal[key] = this[key];
    Object.assign(this, start, {o: 0, since: this.scene.time + ms});
    return this.to(goal, ms, way === 'fade' ? curves.out : curves.back);
  }
  async hide(way = 'fade', ms = 320) {
    const {x, y, s} = this;
    const goal = {pop: {s: s * .6}, drop: {y: y + 10}, rise: {y: y - 8}, left: {x: x - 12}, right: {x: x + 12}}[way] || {};
    await this.to({...goal, o: 0}, ms);
    // Out of sight, but back in place in case it returns.
    Object.assign(this, {x, y, s}).draw();
  }
  shake(ms = 420) {
    const {x} = this;
    return this.scene.tween(ms, p => { this.x = x + Math.sin(p * Math.PI * 6) * (1 - p) * 1.4; this.draw(); }, curves.line);
  }
  pulse(by = 1.14, ms = 360) {
    const {s} = this;
    return this.scene.tween(ms, p => { this.s = s * (1 + (by - 1) * Math.sin(p * Math.PI)); this.draw(); }, curves.line);
  }
  mark(tone) {
    this.node.dataset.tone = tone;
    return this;
  }
}

// A wooden helper. Poses come from one sheet, so changing them never waits for the network.
class Helper extends Actor {
  constructor(scene, tone, {h = 23, look = 'right', ...place} = {}) {
    const node = element('div', undefined, 'helper ' + tone);
    node.style.setProperty('--h', h);
    super(scene, node, {hidden: false, ...place});
    this.h = h;
    this.skin = element('i', undefined, 'skin');
    node.append(element('i', undefined, 'shade'), this.skin);
    this.offset = scene.helpers.push(this) * 730;
    this.pose('idle').face(look);
  }
  draw() {
    this.node.style.zIndex = Math.round(this.y);
    super.draw();
  }
  frame(name) {
    const i = POSES.indexOf(name);
    if (i < 0) throw Error('Unknown pose ' + name);
    this.skin.style.setProperty('--c', i % 4);
    this.skin.style.setProperty('--r', Math.floor(i / 4));
  }
  pose(name) {
    this.mood = name;
    this.frame(name);
    return this;
  }
  face(way) {
    this.flip = way === 'left' ? -1 : 1;
    this.draw();
    return this;
  }
  lift(height) {
    this.skin.style.translate = `0 ${Math.round(-height * 100) / 100}cqw`;
  }
  blink(time) {
    if (this.mood === 'idle') this.frame((time + this.offset) % 3100 < 130 ? 'blink' : 'idle');
  }
  async walk(x, y = this.y, pace = 34) {
    const from = {x: this.x, y: this.y};
    const ms = Math.max(480, Math.hypot(x - from.x, y - from.y) * pace);
    this.mood = 'walk';
    this.face(x < from.x ? 'left' : 'right');
    await this.scene.tween(ms, p => {
      this.x = from.x + (x - from.x) * p;
      this.y = from.y + (y - from.y) * p;
      const step = p * ms / 150;
      this.frame(Math.floor(step) % 2 ? 'walk-b' : 'walk-a');
      this.lift(Math.abs(Math.sin(step * Math.PI)) * 1.1);
      this.draw();
    }, curves.line);
    this.lift(0);
    this.pose('idle');
  }
  async hop(times = 1, height = 3.4) {
    await this.scene.tween(times * 300, p => this.lift(Math.abs(Math.sin(p * times * Math.PI)) * height), curves.line);
    this.lift(0);
  }
  async work(ms = 900) {
    this.mood = 'build';
    await this.scene.tween(ms, p => this.frame(Math.floor(p * ms / 170) % 2 ? 'build-b' : 'build-a'), curves.line);
    this.pose('idle');
  }
  async leap(x, y, height = 9) {
    const from = {x: this.x, y: this.y};
    this.face(x < from.x ? 'left' : 'right');
    this.pose('cheer');
    await this.scene.tween(560, p => {
      this.x = from.x + (x - from.x) * p;
      this.y = from.y + (y - from.y) * p;
      this.lift(Math.sin(p * Math.PI) * height);
      this.draw();
    }, curves.line);
    this.pose('idle');
  }
  async cheer(times = 2) {
    this.pose('cheer');
    await this.hop(times);
  }
  // Jump up to something and press it. The raised hand sits half a body ahead and two thirds up.
  async press([x, y], action) {
    const way = x < this.x ? -1 : 1;
    const spot = x - way * .49 * this.h;
    if (Math.abs(spot - this.x) > 1) await this.walk(spot);
    this.face(way < 0 ? 'left' : 'right');
    const height = Math.max(1.5, this.y - .675 * this.h - y);
    this.pose('tap');
    await this.scene.tween(230, p => this.lift(p * height));
    const done = Promise.all([action?.(), this.scene.touch(x, y)]);
    await this.scene.tween(230, p => this.lift((1 - p) * height), p => p ** 2);
    await done;
    this.pose('idle');
  }
}

// The shopping list every example shares. Its boxes are real, so it also works after the story.
// The compact version shows pictures instead of names, for scenes that compare several lists.
class List extends Actor {
  constructor(scene, {items = [0, 1, 2], title = t('Compras', 'Groceries'), compact = false, w = 38, done = [], count, ...place} = {}) {
    const node = element('fieldset', undefined, 'list paper text' + (compact ? ' compact' : ''));
    super(scene, node, {w, ...place});
    this.compact = compact;
    if (!compact) {
      const clip = sprite('clip');
      clip.classList.add('clip');
      node.append(clip);
    }
    this.sum = element('output');
    this.number = element('em');
    this.sum.append(element('span', t('Faltan', 'Left')), this.number);
    node.append(element('legend', title), this.sum);
    this.rows = [];
    for (const i of items) this.add(i);
    for (const i of done) {
      this.rows[i].box.checked = true;
      this.strike(this.rows[i], true);
    }
    this.recount(count);
    node.addEventListener('change', () => {
      for (const row of this.rows) this.strike(row, row.box.checked);
      this.recount();
      this.changed?.();
    });
  }
  add(i) {
    const [picture, name] = FOOD[i];
    const row = element('label');
    row.box = element('input');
    row.box.type = 'checkbox';
    row.append(row.box, icon(picture), element('span', name));
    this.rows.push(row);
    this.sum.before(row);
    return row;
  }
  get left() {
    return this.rows.filter(row => !row.box.checked).length;
  }
  // Where a row's checkbox is, so a helper can press it.
  spot(i) {
    return this.compact ? [this.x + 5.6 + 8.4 * i, this.y + 18.5] : [this.x + 5.4, this.y + 15.4 + 7.7 * i];
  }
  // Put the rows up one by one.
  async build(pace = 260) {
    for (const row of this.rows) row.style.opacity = 0;
    await this.show('drop');
    for (const row of this.rows) await this.enter(row, pace);
  }
  enter(row, pace = 300) {
    return this.scene.tween(pace, p => {
      row.style.opacity = Math.round(p * 100) / 100;
      row.style.translate = `${Math.round((1 - p) * 500) / 100}cqw 0`;
    });
  }
  strike(row, on, p = 1) {
    row.classList.toggle('done', on);
    row.style.setProperty('--p', on ? p : 1 - p);
  }
  recount(value = this.left, tone = '') {
    this.number.textContent = value;
    this.sum.dataset.tone = tone;
  }
  async check(i, on = true, {value, tone} = {}) {
    const row = this.rows[i];
    row.box.checked = on;
    this.recount(value, tone);
    await Promise.all([
      this.scene.tween(280, p => this.strike(row, on, p)),
      this.scene.tween(340, p => { this.number.style.scale = Math.round((1 + .5 * Math.sin(p * Math.PI)) * 100) / 100; }, curves.line)
    ]);
  }
}

// One scene, on its own layer. Leaving a scene drops the layer, so nothing it had pending can touch the next one.
class Scene {
  constructor(layer, story) {
    this.layer = layer;
    this.tweens = new Set();
    this.helpers = [];
    this.seals = [];
    this.time = 0;
    this.instant = true;
    this.wires = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.wires.setAttribute('viewBox', '0 0 100 75');
    this.wires.classList.add('wires');
    layer.append(this.wires);
    this.beats = story(this);
  }
  tween(ms, step, curve = curves.out) {
    if (this.instant) {
      step(1);
      return Promise.resolve();
    }
    return new Promise(done => this.tweens.add({ms, step, curve, done, at: 0}));
  }
  wait(ms) {
    return this.tween(ms, () => {});
  }
  tick(ms) {
    this.time += ms;
    for (const tween of [...this.tweens]) {
      tween.at += ms;
      const p = Math.min(1, tween.at / tween.ms);
      tween.step(tween.curve(p));
      if (p < 1) continue;
      this.tweens.delete(tween);
      tween.done();
    }
    for (const helper of this.helpers) helper.blink(this.time);
  }
  helper(tone, place) { return new Helper(this, tone, place); }
  list(place) { return new List(this, place); }
  prop(name, {flat = false, ...place} = {}) {
    const node = element('div', undefined, 'thing');
    if (!flat) node.append(element('i', undefined, 'shade'));
    node.append(sprite(name));
    return new Actor(this, node, {w: 10, z: Math.round(place.y ?? 0), ...place});
  }
  // Paper with an optional heading and picture. The body takes text or nodes.
  note(body, {title, picture, kind = '', ...place} = {}) {
    const node = element('div', undefined, ('note paper text ' + kind).trim());
    if (picture) node.append(icon(picture));
    if (title) node.append(element('b', title));
    for (const part of [body].flat()) node.append(typeof part === 'string' ? element('p', part) : part);
    return new Actor(this, node, place);
  }
  // A part of a diagram.
  part(picture, name, place) {
    return this.note(name, {picture, kind: 'part', w: 21, ...place});
  }
  bubble(text, {tail = 'left', who, ...place} = {}) {
    const node = element('div', undefined, 'bubble text ' + tail);
    if (who) node.append(element('b', who));
    node.append(element('p', text));
    return new Actor(this, node, {z: 90, ...place});
  }
  // What you say comes from the person watching, not from an actor.
  you(text, place) {
    return this.bubble(text, {tail: 'you', who: t('Tú', 'You'), x: 4, y: 5, w: 42, ...place});
  }
  chip(text, {tone, ...place} = {}) {
    const actor = new Actor(this, element('span', text, 'chip text'), {z: 80, ...place});
    return tone ? actor.mark(tone) : actor;
  }
  code(lines, {title, ...place} = {}) {
    const node = element('div', undefined, 'code paper text');
    if (title) node.append(element('b', title));
    const actor = new Actor(this, node, place);
    actor.lines = lines.map(line => {
      const row = element('code', line);
      node.append(row);
      return row;
    });
    actor.tone = (i, tone) => { actor.lines[i].dataset.tone = tone; };
    actor.drop = (i, ms = 380) => {
      const row = actor.lines[i];
      return this.tween(ms, p => {
        row.style.opacity = Math.round((1 - p) * 100) / 100;
        row.style.translate = `${Math.round(p * 600) / 100}cqw 0`;
        row.style.maxHeight = `${Math.round((1 - p) * 600) / 100}cqw`;
        if (p === 1) row.hidden = true;
      });
    };
    actor.type = (i, text, ms = text.length * 26) => this.type(actor.lines[i], text, ms);
    return actor;
  }
  type(node, text, ms = text.length * 26) {
    return this.tween(ms, p => { node.textContent = text.slice(0, Math.round(text.length * p)); }, curves.line);
  }
  // A cable between two points. It can draw itself and carry a signal.
  wire(from, to, {bend = 0, tone = ''} = {}) {
    const make = tag => document.createElementNS('http://www.w3.org/2000/svg', tag);
    const path = make('path');
    const [x1, y1] = from, [x2, y2] = to;
    const mx = (x1 + x2) / 2 - (y2 - y1) * bend, my = (y1 + y2) / 2 + (x2 - x1) * bend;
    path.setAttribute('d', `M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`);
    path.setAttribute('pathLength', 1);
    const tip = make('path');
    tip.setAttribute('d', 'M-2.4 -1.7 L0 0 L-2.4 1.7');
    tip.setAttribute('transform', `translate(${x2} ${y2}) rotate(${Math.round(Math.atan2(y2 - my, x2 - mx) * 180 / Math.PI)})`);
    const line = make('g');
    line.dataset.tone = tone;
    const edge = make('g');
    edge.classList.add('edge');
    edge.append(path.cloneNode(), tip.cloneNode());
    line.append(edge, path, tip);
    this.wires.append(line);
    const reveal = p => {
      for (const [stroke, head] of [edge.children, [path, tip]]) {
        stroke.style.strokeDashoffset = Math.round((1 - p) * 1000) / 1000;
        stroke.style.visibility = p > .01 ? 'visible' : 'hidden';
        head.style.visibility = p > .97 ? 'visible' : 'hidden';
      }
    };
    reveal(0);
    return {
      draw: (ms = 420) => this.tween(ms, reveal, curves.both),
      hide: (ms = 300) => this.tween(ms, p => { line.style.opacity = Math.round((1 - p) * 100) / 100; }),
      mark: name => { line.dataset.tone = name; },
      send: async (ms = 620) => {
        const dot = make('circle');
        dot.setAttribute('r', 1.4);
        line.append(dot);
        await this.tween(ms, q => {
          const k = 1 - q;
          dot.setAttribute('cx', k * k * x1 + 2 * k * q * mx + q * q * x2);
          dot.setAttribute('cy', k * k * y1 + 2 * k * q * my + q * q * y2);
        }, curves.both);
        dot.remove();
      }
    };
  }
  // The ring you see under a finger in screen recordings.
  async touch(x, y) {
    const ring = new Actor(this, element('i', undefined, 'touch'), {x, y, z: 95});
    ring.s = .4;
    ring.o = .9;
    await ring.to({s: 1.5, o: 0}, 380, curves.out);
    ring.node.remove();
  }
  async verdict(ok, {x, y, w = 13, ...place}) {
    const seal = this.prop(ok ? 'ok' : 'no', {x, y, w, flat: true, z: 92, r: -18, ...place});
    this.seals.push(seal);
    await Promise.all([seal.show('pop', 380), seal.to({r: 0}, 380, curves.back)]);
    return seal;
  }
}
