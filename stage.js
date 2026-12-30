// A small theater for the examples: wooden actors, real text and its own clock.
// Owning the clock lets a scene pause, jump to any step, finish at once for readers
// who prefer less motion, or advance frame by frame while a video is recorded.
// The workshop draws the actors live. Without it, the same scenes use pictures of them.
let workshop = Workshop.open();
const params = new URLSearchParams(location.search);
const en = params.get('lang') ? params.get('lang') === 'en' : !navigator.language.startsWith('es');
const lang = en ? 'en' : 'es';
const t = (es, english) => en ? english : es;

const curves = {
  line: p => p,
  out: p => 1 - (1 - p) ** 3,
  both: p => p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2,
  back: p => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2,
  // A walk starts and stops softly.
  stroll: p => p < .15 ? p * p / .255 : p > .85 ? 1 - (1 - p) ** 2 / .255 : (p - .075) / .85
};

// Frame order in the sprite sheets.
const POSES = ['idle', 'blink', 'talk', 'point', 'tap', 'think', 'cheer', 'carry', 'look', 'write', 'oops', 'shrug',
  'walk-a', 'walk-b', 'build-a', 'build-b'];
const PROPS = ['bread', 'milk', 'apples', 'cheese', 'eggs', 'clip', 'crate', 'groceries', 'plant', 'ok', 'no', 'bug', 'flag',
  'gear', 'gear-small', 'books', 'clapper', 'watch', 'trophy', 'stamp', 'bulb', 'envelope', 'sign', 'on', 'off', 'drawer',
  'coin', 'block-green', 'block-amber', 'block-red', 'robot', 'scale', 'palette'];
const FOOD = [['bread', t('Pan', 'Bread')], ['milk', t('Leche', 'Milk')], ['apples', t('Manzanas', 'Apples')],
  ['cheese', t('Queso', 'Cheese')], ['eggs', t('Huevos', 'Eggs')]];

// Who plays the agents: the tool in the link, the one this reader chose last time, or a different one each.
// Then no visit has to start like the last one.
function kept() {
  try {
    return localStorage.getItem('agent');
  } catch {
    // This browser keeps nothing.
  }
}
const casting = {tool: [params.get('agent'), kept()].find(tool => Object.hasOwn(AGENTS, tool)) || '', order: Object.keys(AGENTS)};
const reshuffle = n => casting.order.push(...casting.order.splice(0, n));
reshuffle(Math.random() * casting.order.length);
const playedBy = n => casting.tool || casting.order[n % casting.order.length];

// The same letters, without accents or capitals.
const normalize = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  // A drawing says nothing that the text does not say.
  if (tag === 'canvas') node.setAttribute('aria-hidden', 'true');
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

// A helper or an agent, for computers without a graphics card. Its poses share one sheet.
function skin(name, pose = 'idle') {
  const node = element('i', undefined, name.startsWith('agent') ? 'skin agent' : 'skin'), i = POSES.indexOf(pose);
  node.style.cssText = `--c: ${i % 4}; --r: ${Math.floor(i / 4)}; background-image: url(assets/stage/${name}.webp)`;
  return node;
}

// A small picture inside a card. In the sheet some stand low, so they are raised to line up with the text.
const RAISE = {bread: 30, apples: 13, cheese: 18, eggs: 13, on: 25, off: 25, clip: 12, bug: 18};
function icon(name) {
  if (workshop) {
    const print = workshop.picture(name), node = element('canvas', undefined, 'prop');
    Object.assign(node, {width: print.width, height: print.height}).getContext('2d').drawImage(print, 0, 0);
    return node;
  }
  if (AGENT.test(name)) {
    const {agent, mood, toy, held} = busy(name), body = skin(agent, mood);
    if (toy) body.append(sprite(toy));
    body.classList.toggle('loaded', held);
    return body;
  }
  const node = sprite(name);
  node.style.translate = `0 -${RAISE[name] || 0}%`;
  return node;
}

// How a text sounds when someone says it. Each vowel opens the mouth, makes a syllable and lasts longer than the other
// letters. Every letter has its moment, so the words can appear as they are heard.
function speech(text) {
  // Letters that nobody says keep their place.
  let plain = normalize(text).replace(/([qg])u(?=[ei])/g, '$1-').replace(/y(?=[aeiou])/g, 'j');
  if (en) plain = plain.replace(/([aeiouy][a-z]*[^\Waeiouy])e\b/g, '$1-');
  const when = [], beats = [];
  let ms = 0;
  for (const letter of plain) {
    when.push(ms);
    ms += /[aeiouy\d]/.test(letter) ? 58 : /[.,:?]/.test(letter) ? 200 : letter === ' ' ? 14 : 32;
  }
  for (const {0: sentence, index: start} of plain.matchAll(/[^.?]+[.?]*/g)) {
    const mine = [];
    for (const {0: word, index} of sentence.matchAll(/[\w-]+/g)) {
      const parts = [...word.matchAll(/([^aeiouy\d]*)([aeiouy\d]+)/g)].map(({1: before, 2: vowels, index: i}) =>
        ({hard: /[bcdgkpqt]/.test(before), vowels, at: start + index + i + before.length, lead: Math.min(1, before.length)}));
      // The syllable that carries the weight is higher and louder: the one with an accent, or the usual one.
      const marked = parts.findIndex(({vowels, at}) => /[áéíóú]/i.test(text.slice(at, at + vowels.length)));
      const usual = word.length < 4 ? -1 : en || !parts[1] ? 0 : parts.length - (/[aeiouns]$/.test(word) ? 2 : 1);
      parts.forEach(({hard, vowels, at, lead}, i) => mine.push({
        at: when[at - lead], mouth: vowels.replace(/y/g, 'i').replace(/\d/g, 'o'), hard, strong: i === (marked < 0 ? usual : marked)
      }));
    }
    // One note slides into the next. The sentence sinks little by little and ends low, or high if it asks something.
    mine.forEach((beat, i) => {
      beat.from = i ? mine[i - 1].to : 1;
      beat.to = i < mine.length - 1 ? 2 * beat.strong - Math.floor(2 * i / mine.length) : sentence.endsWith('?') ? 3 : -2;
    });
    beats.push(...mine);
  }
  beats.forEach((beat, i) => { beat.ms = Math.min(190, (beats[i + 1]?.at ?? ms) - beat.at); });
  return {when, beats, ms};
}

// Anything on stage. Positions use a 100 × 75 board, so a scene fits a phone or a thumbnail.
class Actor {
  constructor(scene, node, {x = 0, y = 0, w, z, s = 1, r = 0, hidden = true} = {}) {
    Object.assign(this, {scene, node, x, y, s, r, o: hidden ? 0 : 1, flip: 1, since: 0});
    node.classList.add('actor');
    if (w) node.style.width = w + 'cqw';
    if (z !== undefined) node.style.zIndex = z;
    // Most cards hang behind the actors. A few float in front of them.
    (z >= 70 ? scene.front : scene.back).append(node);
    this.draw();
  }
  // Where its middle is, from side to side.
  get middle() {
    return this.x + (parseFloat(this.node.style.width) || 24) / 2;
  }
  // Helpers look at whatever moved last.
  notice() {
    this.scene.focus = [this.middle, this.y + 9];
  }
  cue(name, what) {
    this.scene.cue(name, {x: this.middle, ...what});
  }
  draw() {
    const n = value => Math.round(value * 100) / 100;
    this.node.style.transform = `translate(${n(this.x + (this.dx || 0))}cqw, ${n(this.y + (this.dy || 0))}cqw) rotate(${n(this.r)}deg) scale(${n(this.s * this.flip)}, ${n(this.s)})`;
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
    else this.notice();
    const from = {}, {x = this.x, y = this.y} = goal, far = Math.hypot(x - this.x, y - this.y);
    for (const key in goal) from[key] = this[key];
    if (far > 1) this.cue('slide', {to: this.middle + x - this.x, far, ms, rise: y < this.y});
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
    // It touches its place a third of the way in, and then rocks a little.
    if (way !== 'fade') this.scene.wait(way === 'pop' ? 0 : ms * .37).then(() => this.arrive());
    return this.to(goal, ms, way === 'fade' ? curves.out : curves.back);
  }
  arrive() {
    this.cue(this.node.classList.contains('paper') ? 'card' : 'pop');
  }
  async hide(way = 'fade', ms = 320) {
    const {x, y, s} = this;
    const goal = {pop: {s: s * .6}, drop: {y: y + 10}, rise: {y: y - 8}, left: {x: x - 12}, right: {x: x + 12}}[way] || {};
    await this.to({...goal, o: 0}, ms);
    // Out of sight, but back in place in case it returns.
    Object.assign(this, {x, y, s}).draw();
  }
  // It swings three times and rattles at both ends of each.
  shake(ms = 420) {
    const {x} = this;
    let beat = 0;
    this.notice();
    return this.scene.tween(ms, p => {
      this.x = x + Math.sin(p * Math.PI * 6) * (1 - p) * 1.4;
      this.draw();
      if (p * 6 > beat) this.cue('rattle', {what: this.name, force: 1 - p, beat: beat++ % 2});
    }, curves.line);
  }
  pulse(by = 1.14, ms = 360) {
    const {s} = this;
    this.cue('pop');
    return this.scene.tween(ms, p => { this.s = s * (1 + (by - 1) * Math.sin(p * Math.PI)); this.draw(); }, curves.line);
  }
  mark(tone) {
    this.node.dataset.tone = tone;
    if (tone) this.cue('mark', {tone});
    return this;
  }
}

// A label stuck to the front of a toy. It goes wherever the toy goes, also when the table turns.
class Tag extends Actor {
  constructor(scene, toy, node, place) {
    super(scene, node, {z: 80, ...place});
    this.toy = toy;
    this.follow();
    scene.tags.push(this);
  }
  follow(camera) {
    [this.dx, this.dy] = this.toy.front(camera);
    this.draw();
  }
}

// What someone says. The words appear as they are heard.
class Bubble extends Actor {
  constructor(scene, node, {by, ...place}) {
    super(scene, node, place);
    this.by = by;
  }
  async show(way, ms) {
    await Promise.all([super.show(way, ms), this.say()]);
  }
  // Every letter is in its place from the start, hidden until someone says it. So nothing moves.
  async say() {
    const {scene, by, node: {lastChild: line}} = this, {when, beats, ms} = speech(line.textContent);
    const letters = [...line.textContent].map(letter => element('span', letter)), who = by ? by.who || by.name : 'you';
    const write = now => letters.forEach((letter, i) => { letter.style.visibility = when[i] > now ? 'hidden' : ''; });
    let said = 0;
    line.replaceChildren(...letters);
    write(-1);
    await scene.wait(160);
    await scene.tween(ms, p => {
      const now = p * ms;
      write(now);
      for (; beats[said]?.at <= now; said++) (by || this).cue('say', {who, ...beats[said]});
      const beat = beats[said - 1], along = (now - beat?.at) / beat?.ms;
      by?.open(along < .7 ? beat.mouth.at(along < .35 ? 0 : -1) : '');
    }, curves.line);
  }
}

// Anything made of wood stands on the table, or floats above it.
class Wooden extends Actor {
  get middle() {
    return this.x;
  }
  notice() {
    this.scene.focus = [this.x, this.y - 10];
  }
}

// A prop. It lands, wobbles and hides like a solid thing. It can also stand on another one.
class Toy extends Wooden {
  constructor(scene, name, {flat, on, w = 10, ...place} = {}) {
    const node = element('div', undefined, 'thing');
    if (!workshop) {
      if (!flat) node.append(element('i', undefined, 'shade'));
      node.append(sprite(name));
    }
    super(scene, node, {w, z: Math.round(place.y), ...place});
    // Seals are pinned to the cards. The rest has a place on the table.
    Object.assign(this, {name, wide: w, on, rest: this.y, base: flat ? 66 : this.y, pinned: place.z > 90, beat: 0});
    scene.toys.push(this);
  }
  arrive() {
    this.cue('land', {what: this.name, size: this.wide});
  }
  async hide(way, ms) {
    if (way === 'pop') {
      this.scene.burst(this.spot(), 14, ['wood', TOY_CHIPS[this.name] || 'honey'], 1.5);
      this.cue('crack');
    }
    await super.hide(way, ms);
  }
  async shake(ms = 420) {
    await Promise.all([super.shake(ms), this.scene.tween(ms, p => { this.r = Math.sin(p * Math.PI * ms / 70) * (1 - p) * 5; this.draw(); }, curves.line)]);
  }
  async pulse(by = 1.14, ms = 360) {
    if (this.name === 'robot') this.cue('beep');
    if (SHUTS[this.name]) this.scene.wait(ms * 1.6 * SHUTS[this.name]).then(() => this.arrive());
    await Promise.all([super.pulse(by, ms), this.scene.tween(ms * 1.6, p => { this.beat = Math.sin(p * Math.PI); }, curves.line)]);
  }
  // A toy that talks only opens and closes its mouth.
  open(vowel) {
    this.beat = Number(Boolean(vowel));
  }
  // A switch slides from one side to the other.
  flick(on, ms = 160) {
    const {beat} = this;
    this.cue('click', {on});
    if (!workshop) this.node.lastChild.replaceWith(sprite(on ? 'on' : 'off'));
    return this.scene.tween(ms, p => { this.beat = mix(beat, on, p); });
  }
  spot() {
    if (this.on) return plus(this.on[0].top(this.on[1]), [0, 0, (this.rest - this.y) / VIEW.unit]);
    const below = this.shape.fit.below * this.size * VIEW.unit, up = Math.max(0, this.base - this.y), y = tread(this.base) - below;
    return this.pinned ? pin(this.x, this.y - below) : hang(this.x, y - up, ground(this.x, y)[1]);
  }
  get shape() {
    return measure(this.name);
  }
  get size() {
    return this.wide * .963 / VIEW.unit / this.shape.fit.wide;
  }
  // The middle of its upper side, or a bit to one side, for whoever wants to stand there.
  top(side = 0) {
    return plus(this.spot(), [side * this.size, 0, this.shape.fit.top * this.size]);
  }
  // Where the middle of its front looks to be.
  front(camera = new Camera()) {
    return workshop ? camera.sheet(plus(this.spot(), this.shape.fit.front, this.size)) : [this.x, this.y - .36 * this.wide];
  }
  parts() {
    const spot = this.spot(), {parts, fit} = this.shape, grown = Math.max(.001, this.size * this.s * Math.min(1, this.o));
    const root = times(move(...spot), spin('y', this.r), scale(grown));
    const state = {time: this.scene.time, beat: this.beat};
    return {
      solid: true,
      parts: parts.map(({shape, pose}) => ({shape, matrix: pose ? times(root, pose(state)) : root, air: this.pinned})),
      clear: [],
      blobs: this.pinned ? [] : fit.blobs.map(([x, y, z, r]) => [...place(root, [x, y, z]), r * grown])
    };
  }
}

// How long a jump of joy lasts.
const HOP = 300;
// A helper: a wooden one, or an agent that looks like its tool. The puppet does the moving; without a workshop its
// poses come from one sheet of pictures.
class Helper extends Wooden {
  constructor(scene, tone, {h = 23, look = 'right', tool, ...place} = {}) {
    const node = element('div', undefined, 'helper ' + tone), looks = AGENTS[tool];
    node.style.setProperty('--h', h);
    super(scene, node, {hidden: false, ...place});
    Object.assign(this, {h, looks, who: tone, voice: looks?.voice, up: 0});
    this.offset = scene.helpers.push(this) * 730;
    if (workshop) this.puppet = new Puppet(scene.helpers.length, looks);
    else {
      this.skin = skin(tool ? 'agent-' + tool : 'helper-' + tone);
      node.append(element('i', undefined, 'shade'), this.skin);
    }
    this.pose('idle').face(look);
  }
  draw() {
    this.node.style.zIndex = Math.round(this.y);
    super.draw();
    // Its name comes and goes with it.
    if (!this.name) return;
    this.name.o = this.o;
    this.name.follow();
  }
  frame(name) {
    const i = POSES.indexOf(name);
    if (i < 0) throw Error('Unknown pose ' + name);
    this.skin?.style.setProperty('--c', i % 4);
    this.skin?.style.setProperty('--r', Math.floor(i / 4));
  }
  cue(name, what) {
    super.cue(name, {who: this.who, voice: this.voice, ...what});
  }
  pose(name) {
    if (name === 'oops' && this.mood !== name) this.cue('oops');
    this.mood = name;
    this.frame(name);
    if (this.puppet) this.puppet.mood = name;
    return this;
  }
  // Its mouth takes the shape of a vowel, or closes.
  open(vowel) {
    if (this.puppet) this.puppet.mouth = vowel;
  }
  face(way) {
    this.flip = way === 'left' ? -1 : 1;
    if (this.puppet) this.puppet.way = this.flip;
    this.draw();
    return this;
  }
  lift(height) {
    if (this.up > 0 && height <= 0) {
      this.puppet?.land(3.2);
      this.stamp();
    }
    this.up = height;
    if (this.skin) this.skin.style.translate = `0 ${Math.round(-height * 100) / 100}cqw`;
  }
  // A foot touches the table. Whoever floats has none.
  stamp(foot) {
    if (!this.looks?.floats) this.cue('step', {foot});
  }
  blink(time) {
    if (this.skin && this.mood === 'idle') this.frame((time + this.offset) % 3100 < 130 ? 'blink' : 'idle');
  }
  async walk(x, y = this.y, pace = 34) {
    const from = {x: this.x, y: this.y}, {puppet} = this, way = Math.hypot(x - from.x, y - from.y);
    if (way < 1) return;
    const ms = Math.max(480, way * pace);
    this.mood = 'walk';
    this.stand = undefined;
    this.face(x < from.x ? 'left' : 'right');
    // Every time a foot touches the table. Whoever floats only moves the air.
    let feet = Math.floor((puppet?.steps || 0) * 2);
    const tap = n => { if (n > feet) this.stamp((feet = n) % 2); };
    if (this.looks?.floats) this.cue('slide', {to: x, far: way, ms, rise: true});
    if (puppet) {
      const going = plus(ground(x, tread(y)), ground(from.x, tread(from.y)), -1), far = Math.hypot(...going);
      Object.assign(puppet, {mood: 'walk', going: unit(going)});
      let last = 0;
      await this.scene.tween(ms, p => {
        this.x = from.x + (x - from.x) * p;
        this.y = from.y + (y - from.y) * p;
        puppet.steps += (p - last) * far / puppet.looks.stride / this.size;
        tap(Math.floor(puppet.steps * 2));
        last = p;
        this.draw();
      }, curves.stroll);
    } else {
      await this.scene.tween(ms, p => {
        this.x = from.x + (x - from.x) * p;
        this.y = from.y + (y - from.y) * p;
        const step = p * ms / 150;
        this.frame(Math.floor(step) % 2 ? 'walk-b' : 'walk-a');
        this.lift(Math.abs(Math.sin(step * Math.PI)) * 1.1);
        tap(Math.floor(step));
        this.draw();
      }, curves.line);
      this.lift(0);
    }
    this.pose('idle');
  }
  async hop(times = 1, height = 3.4) {
    let done = 0;
    await this.scene.tween(times * HOP, p => {
      const n = Math.floor(p * times);
      this.lift(n > done ? 0 : Math.abs(Math.sin(p * times * Math.PI)) * height);
      if (n > done) this.cue('hop', {n: done = n});
    }, curves.line);
  }
  // Those who work at the same time take turns with the hammer: each one starts some part of a beat later.
  async work(ms = 900, late = 0) {
    const {puppet, scene} = this, hits = Math.max(1, Math.round(ms / 420));
    if (late) await scene.wait(late * ms / hits);
    this.mood = 'build';
    if (puppet) Object.assign(puppet, {mood: 'build', peg: 1, next: 1, blow: 0});
    let done = 0;
    await scene.tween(ms, p => {
      const u = p * hits % 1, hit = Math.floor(p * hits + .4);
      this.frame(u < .6 ? 'build-a' : 'build-b');
      // Up slowly, down fast, and a short rest on the peg.
      if (puppet) puppet.blow = u < .45 ? 1 - curves.both(u / .45) : u < .6 ? ((u - .45) / .15) ** 2 : 1;
      if (puppet && u >= .45) puppet.next = 1 - Math.ceil(p * hits) / hits;
      if (hit <= done) return;
      done = hit;
      this.cue('hammer', {deep: hit / hits});
      if (!puppet) return;
      puppet.peg = puppet.next;
      puppet.land(1.1);
      scene.burst(puppet.anvil, 4, ['maple', 'honey'], .9);
    }, curves.line);
    this.pose('idle');
  }
  // Jump onto a toy.
  async leap(toy, side = 0) {
    const from = {x: this.x, y: this.y}, x = toy.x + side * .87 * toy.wide, y = toy.y - .83 * toy.wide;
    const start = this.puppet && this.spot(), end = start && toy.top(side);
    this.face(x < from.x ? 'left' : 'right');
    this.pose('cheer');
    await this.scene.tween(560, p => {
      this.x = mix(from.x, x, p);
      this.y = mix(from.y, y, p);
      if (end) this.stand = plus(start, plus(end, start, -1), p);
      this.lift(Math.sin(p * Math.PI) * 9);
      this.draw();
    }, curves.line);
    this.lift(0);
    toy.arrive();
    this.pose('idle');
  }
  async cheer(times = 2) {
    this.pose('cheer');
    await this.hop(times);
  }
  // Jump up to something and press it. The raised hand sits half a body ahead and two thirds up, and a wide body stays behind.
  async press([x, y], action) {
    const way = x < this.x ? -1 : 1;
    await this.walk(x - way * (.49 * this.h + (this.looks?.girth || 0) * this.size * VIEW.unit));
    this.face(way < 0 ? 'left' : 'right');
    const height = Math.max(1.5, this.y - .675 * this.h - y);
    this.scene.focus = this.goal = [x, y];
    this.pose('tap');
    await this.scene.tween(230, p => this.lift(p * height));
    // The hand lets go as soon as the body starts to fall.
    this.goal = undefined;
    const done = Promise.all([action?.(), this.scene.touch(x, y)]);
    await this.scene.tween(230, p => this.lift((1 - p) * height), p => p ** 2);
    this.lift(0);
    await done;
    this.pose('idle');
  }
  get size() {
    return this.h / 22.3 * (this.looks?.size || 1);
  }
  // Where its name goes: right below its feet, without leaving the stage.
  front(camera = new Camera()) {
    const [x, y] = workshop ? camera.sheet(this.spot()) : [this.x, this.y];
    return [x, Math.min(y + 3.4, 72.4)];
  }
  // Its feet, in the workshop. The board measures from the bottom of the old pictures.
  spot() {
    if (this.stand) return this.stand;
    return ground(this.x, tread(this.y) - .076 * this.h);
  }
  parts() {
    const {puppet, size} = this, spot = this.spot(), up = (this.up || 0) / VIEW.unit;
    const [x, y] = this.scene.focus || [];
    puppet.focus = this.scene.focus && [(x - this.x) / 10, (this.y - .62 * this.h - y) / 10];
    puppet.reaching = this.goal;
    if (this.goal) puppet.reach(hang(...this.goal, spot[1] - .5), plus(spot, [0, 0, up]), size);
    return puppet.parts(plus(spot, [0, 0, up]), size);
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
      const clip = icon('clip');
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
      this.scene.hear?.('check', {x: this.middle, left: this.left});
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
    return this.compact ? [this.x + 6.6 + 8.4 * i, this.y + 18.1] : [this.x + 5.35, this.y + 15.28 + 7.4 * i];
  }
  // Put the rows up one by one.
  async build(pace = 260) {
    for (const row of this.rows) row.style.opacity = 0;
    await this.show('drop');
    for (const row of this.rows) await this.enter(row, pace);
  }
  enter(row, pace = 300) {
    this.cue('pop');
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
    this.cue('check', {x: this.spot(i)[0], left: value ?? this.left, bad: tone === 'bad'});
    await Promise.all([
      this.scene.tween(280, p => this.strike(row, on, p)),
      this.scene.tween(340, p => { this.number.style.scale = Math.round((1 + .5 * Math.sin(p * Math.PI)) * 100) / 100; }, curves.line)
    ]);
  }
}

// One scene, on its own layer. Leaving a scene drops the layer, so nothing it had pending can touch the next one.
// Its place among the stories says who comes on first, so two in a row never start with the same agent.
class Scene {
  constructor(layer, story, place = 0) {
    Object.assign(this, {layer, turn: place + Math.floor(place / 3), tweens: new Set(), helpers: [], agents: [], toys: [], tags: [], seals: [], bits: [], time: 0, instant: true});
    [this.floor, this.back, this.cast, this.front] = [['canvas', 'floor'], ['div', 'back'], ['canvas', 'cast'], ['div', 'front']]
      .map(([tag, name]) => element(tag, undefined, name));
    layer.append(this.floor, this.back, this.cast, this.front);
    this.wires = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.wires.setAttribute('viewBox', '0 0 100 75');
    this.wires.classList.add('wires');
    this.back.append(this.wires);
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
  // The story waits until a film ends or breaks, but not much longer than it lasts. Whoever plays the story also runs the film.
  async watch(film, ms = 20000) {
    if (this.instant || film.error) return;
    this.film = film;
    await Promise.race([this.wait(ms), new Promise(done => { film.onended = film.onerror = done; })]);
    this.film = undefined;
  }
  // Tell whoever is listening what has just happened. Skipped steps make no sound.
  cue(name, what) {
    if (!this.instant) this.hear?.(name, what);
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
    for (const helper of this.helpers) {
      helper.blink(this.time);
      const {puppet} = helper;
      if (!puppet) continue;
      puppet.life += (Number(this.lively) - puppet.life) * Math.min(1, ms / 350);
      puppet.tick(ms);
    }
    // Chips fly, bounce once or twice and are gone.
    const dt = ms / 1000;
    this.bits = this.bits.filter(bit => (bit.left -= dt) > 0);
    for (const bit of this.bits) {
      bit.speed[2] -= 9 * dt;
      bit.at = plus(bit.at, bit.speed, dt);
      if (bit.at[2] < .03 && bit.speed[2] < 0) {
        if (bit.speed[2] < -1) this.cue('chip', {x: VIEW.x + VIEW.unit * bit.at[0], force: Math.min(1, bit.speed[2] / -4)});
        Object.assign(bit, {at: [bit.at[0], bit.at[1], .03], speed: [bit.speed[0] * .5, bit.speed[1] * .5, -bit.speed[2] * .35], twist: bit.twist * .5});
      }
      bit.angle += bit.twist * dt;
    }
  }
  // A few chips jump out of a point.
  burst(at, n, finishes, force = 1) {
    if (this.instant || !workshop || !at) return;
    for (let i = 0; i < n; i++) {
      const a = (this.bits.length + i) * 2.4 + this.time, up = 1.6 + (i * 37 % 10) / 7;
      this.bits.push({at: plus(at, [0, 0, .1]), speed: [Math.cos(a) * .9 * force, Math.sin(a) * .7 * force, up * force], angle: a * 50, twist: 500 - 90 * (i % 9), left: .55 + (i * 13 % 7) / 14, coat: finishes[i % finishes.length]});
    }
  }
  // Every joint goes straight to its place, for a still picture.
  settle() {
    for (const {puppet} of this.helpers) puppet?.settle();
  }
  // Ask the workshop for a picture as wide as the stage looks on this screen.
  paint({width, camera, night}) {
    if (!workshop || !width) return;
    const height = Math.round(width * .75), {cast, floor} = this;
    if (cast.width !== width) {
      Object.assign(cast, {width, height});
      Object.assign(floor, {width, height: Math.round(height * FLOOR)});
    }
    for (const tag of this.tags) tag.follow(camera);
    const actors = [...this.toys, ...this.helpers].filter(actor => actor.o > .02).map(actor => actor.parts()), blobs = [];
    for (const actor of actors) {
      if (actor.solid) for (const part of actor.parts) part.own = [blobs.length, blobs.length + actor.blobs.length];
      blobs.push(...actor.blobs);
    }
    const chips = this.bits.map(({at, angle, coat, left}) => ({shape: CHIP, matrix: times(move(...at), spin('x', angle), spin('z', angle * .7), scale(Math.min(1, left * 5))), coat}));
    workshop.draw({
      parts: [...actors.flatMap(actor => actor.parts), ...chips], clear: actors.flatMap(actor => actor.clear), blobs,
      table: TABLE, camera, width, height, night
    }, cast.getContext('2d'), floor.getContext('2d'));
  }
  helper(tone, place) { return new Helper(this, tone, place); }
  // The name of an actor goes at its feet.
  sign(actor, name) {
    actor.name = this.tag(actor, name, {hidden: false});
    actor.name.node.classList.add('who');
    return actor;
  }
  // The people in a story are made of wood, so nobody takes them for agents.
  person({name, ...place}) {
    const person = this.sign(this.helper('amber', place), name || t('Tú', 'You'));
    // You always sound the same, on stage or not.
    if (!name) person.voice = VOICES.you;
    return person;
  }
  // An agent looks like the tool that plays it.
  agent(tone, place) {
    const agent = this.helper(tone, {tool: playedBy(this.turn + this.agents.length), ...place}), {looks} = agent;
    this.sign(agent, looks.name);
    this.agents.push(agent);
    // Several of the same tool are told apart by a number.
    const twins = this.agents.filter(one => one.looks === looks);
    if (twins.length > 1) twins.forEach((one, i) => { one.name.node.textContent = `${looks.name} ${i + 1}`; });
    return agent;
  }
  // Several celebrate one jump after the other, from the lowest voice to the highest, and everyone is heard.
  celebrate(helpers, times = 2) {
    const up = [...helpers].sort((a, b) => VOICES[a.who].chord[0] - VOICES[b.who].chord[0]);
    return Promise.all(up.map(async (helper, i) => {
      if (i) await this.wait(HOP * i / helpers.length);
      await helper.cheer(times);
    }));
  }
  list(place) { return new List(this, place); }
  prop(name, place) { return new Toy(this, name, place); }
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
  // The helper or the toy that talks says it `by` itself. Otherwise it is the person watching.
  bubble(text, {tail = 'left', who, ...place} = {}) {
    const node = element('div', undefined, 'bubble text ' + tail);
    if (who) node.append(element('b', who));
    node.append(element('p', text));
    return new Bubble(this, node, {z: 90, ...place});
  }
  // What you say comes from the person watching, not from an actor.
  you(text, place) {
    return this.bubble(text, {tail: 'you', who: t('Tú', 'You'), x: 4, y: 5, w: 42, ...place});
  }
  chip(text, {tone, ...place} = {}) {
    const actor = new Actor(this, element('span', text, 'chip text'), {z: 80, ...place});
    return tone ? actor.mark(tone) : actor;
  }
  tag(toy, text, place) { return new Tag(this, toy, element('span', text, 'chip tag text'), place); }
  code(lines, {title, ...place} = {}) {
    const node = element('div', undefined, 'code paper text');
    if (title) node.append(element('b', title));
    const actor = new Actor(this, node, place);
    actor.lines = lines.map(line => {
      const row = element('code', line);
      node.append(row);
      return row;
    });
    actor.tone = (i, tone) => {
      actor.lines[i].dataset.tone = tone;
      if (tone) actor.cue('mark', {tone});
    };
    actor.drop = (i, ms = 380) => {
      const row = actor.lines[i];
      return this.tween(ms, p => {
        row.style.opacity = Math.round((1 - p) * 100) / 100;
        row.style.translate = `${Math.round(p * 600) / 100}cqw 0`;
        row.style.maxHeight = `${Math.round((1 - p) * 600) / 100}cqw`;
        if (p === 1) row.hidden = true;
      });
    };
    actor.type = (i, text, ms) => this.type(actor.lines[i], text, ms, actor.middle);
    return actor;
  }
  type(node, text, ms = text.length * 26, x = 50) {
    let keys = 0;
    return this.tween(ms, p => {
      node.textContent = text.slice(0, Math.round(text.length * p));
      if (p * ms / 80 <= keys) return;
      keys++;
      this.cue('key', {x});
    }, curves.line);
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
      draw: (ms = 420) => {
        this.cue('line', {x: x1, to: x2, ms});
        return this.tween(ms, reveal, curves.both);
      },
      hide: (ms = 300) => this.tween(ms, p => { line.style.opacity = Math.round((1 - p) * 100) / 100; }),
      mark: name => { line.dataset.tone = name; },
      send: async (ms = 620) => {
        const dot = make('circle');
        dot.setAttribute('r', 1.4);
        line.append(dot);
        this.cue('send', {x: x1, to: x2, ms});
        await this.tween(ms, q => {
          const k = 1 - q;
          dot.setAttribute('cx', k * k * x1 + 2 * k * q * mx + q * q * x2);
          dot.setAttribute('cy', k * k * y1 + 2 * k * q * my + q * q * y2);
        }, curves.both);
        this.cue('arrive', {x: x2});
        dot.remove();
      }
    };
  }
  // The ring you see under a finger in screen recordings.
  async touch(x, y) {
    const ring = new Actor(this, element('i', undefined, 'touch'), {x, y, z: 95});
    ring.s = .4;
    ring.o = .9;
    this.cue('tap', {x});
    await ring.to({s: 1.5, o: 0}, 380, curves.out);
    ring.node.remove();
  }
  async verdict(ok, {x, y, w = 13, ...place}) {
    const seal = this.prop(ok ? 'ok' : 'no', {x, y, w, flat: true, z: 92, r: -18, ...place});
    this.seals.push(seal);
    this.cue('verdict', {x, ok});
    await Promise.all([seal.show('pop', 380), seal.to({r: 0}, 380, curves.back)]);
    return seal;
  }
}
