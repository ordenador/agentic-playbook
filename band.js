// The band follows the stage and plays whatever happens on it. Nothing is recorded: when the reader asks for
// sound, it is worked out here from what things are made of.

// Wood, brass and glass each ring at several pitches at once, and how those pitches relate is what tells them
// apart. Most were measured on real things: https://csound.com/manual/misc/modalfreq/. Then comes the lowest one,
// how many times it swings before it fades, how dull the others are, how much of the knock itself is heard and
// how loud it all is.
const MATERIALS = {
  table: {rings: [1, 1.47, 2.09, 2.56, 3.9], pitch: 185, swings: 8, dull: .5, knock: .5, loud: 1},
  wood: {rings: [1, 2.572, 4.644, 6.984], pitch: 640, swings: 11, dull: .6, knock: .35, loud: .8},
  bar: {rings: [1, 3, 6.1], pitch: 523.25, swings: 24, dull: .85, knock: .5, loud: 1},
  brass: {rings: [1, 2.756, 5.423, 8.988], pitch: 1046.5, swings: 300, dull: 1.1, knock: .05, loud: .5},
  glass: {rings: [1, 2.32, 4.25, 6.63], pitch: 1568, swings: 170, dull: 1, knock: .08, loud: .6}
};
// Toys are made of wood, except these.
const MADE_OF = {trophy: 'brass', watch: 'brass', bulb: 'glass'};

// Notes come from one scale of five, so whatever sounds together sounds well together. Zero is a C.
const tune = n => 2 ** (Math.floor(n / 5) + [0, 2, 4, 7, 9][(n % 5 + 5) % 5] / 12);
// Of the three places on stage, amber is the deepest and red the brightest. When they celebrate, they make a chord.
// People and toys talk around a note of their own, and the robot never leaves it. Agents bring their own voice.
const VOICES = {
  amber: {deep: .84, chord: [0, 2, 3], low: -3}, green: {deep: 1, chord: [2, 3, 5]}, red: {deep: 1.19, chord: [3, 5, 7]},
  you: {deep: .92, low: -1}, robot: {flat: true}
};
// Every voice is a reed with some breath in it, heard through a mouth, except for what it changes: the note it talks
// around, how small its mouth is, how clear the upper hollows are, how long each syllable goes on and how loud it is.
const REED = {wave: 'sawtooth', low: 0, deep: 1, breath: .5, bright: .6, tail: 25, bend: 0, tremble: 0, loud: 1.16};
// A mouth is three hollows that ring at these pitches. Going from one shape to the next turns a buzz into vowels.
const MOUTH = {a: [940, 1540, 3050], e: [550, 2300, 3250], i: [350, 2850, 3700], o: [580, 1050, 3050], u: [390, 880, 2950]};
// The fewer items left on the list, the higher the note.
const LEFT = [5, 3, 2, 0, -2];
const STRUMMED = new Set(['hop', 'say', 'pop', 'mark', 'check', 'arrive']);
const side = x => clamp((x - 50) / 55, -.85, .85);

// How everything that happens on stage sounds. Places go from 0 to 100, like on the board.
const CUES = {
  step(band, {x, who = 'green', foot = 0}) {
    const {deep} = VOICES[who];
    band.hit('table', {x, pitch: (1.9 + .13 * foot) * deep, force: .22});
    band.hit('wood', {x, pitch: (1.5 + .1 * foot) * deep, force: .08});
  },
  hop(band, {x, who, voice = VOICES[who], n}) {
    const i = (n - 1) % 3, to = VOICES[who].chord[i];
    band.note(to, {x, force: .2});
    band.talk(voice, {x, mouth: 'eao'[i], ms: 230, force: .32, from: to - 1, to});
  },
  // The deeper the peg, the higher it sounds.
  hammer(band, {x, who, deep}) {
    band.hit('wood', {x, pitch: (1 + .3 * deep) * VOICES[who].deep, force: .5});
    band.hit('table', {x, pitch: 1.25, force: .4});
  },
  chip(band, {x, force}) {
    band.hit('wood', {x, pitch: 2.2 + 1.2 * Math.random(), force: .2 * force});
  },
  // Big things land deeper than small ones.
  land(band, {x, what, size}) {
    const pitch = (18 / size) ** .5;
    band.hit(MADE_OF[what] || 'wood', {x, pitch, force: .34});
    band.hit('table', {x, pitch, force: .42});
  },
  crack(band, {x}) {
    band.hit('table', {x, pitch: .8, force: .4});
    [.8, 1.3, 1.05].forEach((pitch, i) => band.hit('wood', {x, pitch, force: .4 - .1 * i, at: .024 * i}));
  },
  rattle(band, {x, what, force, beat}) {
    if (!what) return band.air({x, ms: 90, force: .12 * force, from: 3200, until: 2400});
    band.hit('wood', {x, pitch: (what === 'watch' ? 2.9 : 1.2) * (1 + .16 * beat), force: .16 * force});
  },
  card(band, {x}) {
    band.air({x, ms: 70, force: .16, from: 3600, until: 2200, rise: .1});
    band.hit('table', {x, pitch: 3.1, force: .24});
  },
  pop(band, {x}) {
    const pitch = tune(band.climb('pop', -2, 4));
    band.tone({x, ms: 70, force: .2, from: 380 * pitch, until: 1150 * pitch, rise: .15});
  },
  // The faster it goes, the more it rubs.
  slide(band, {x, to, ms, far, rise}) {
    const [low, high] = [700, 1500];
    band.air({x, to, ms, force: clamp(5 * far / ms, .06, .16), from: rise ? low : high, until: rise ? high : low});
  },
  line(band, {x, to, ms}) {
    band.air({x, to, ms, force: .06, from: 2600, until: 3600, rise: .3});
  },
  // A marble that goes down its track.
  send(band, {x, to, ms}) {
    for (let p = 0; p < .9; p += .15) band.hit('wood', {x: x + (to - x) * p, pitch: 1.6 * 2 ** p, force: .1, at: p * ms / 1000});
  },
  arrive(band, {x}) {
    band.hit('glass', {x, pitch: tune(band.climb('arrive', -3, 2)), force: .2});
  },
  tap(band, {x}) {
    band.hit('table', {x, pitch: 2.6, force: .4});
    band.hit('wood', {x, pitch: 1.7, force: .16});
  },
  click(band, {x, on}) {
    band.hit('wood', {x, pitch: on ? 1.6 : 1.15, force: .38});
  },
  key(band, {x}) {
    band.hit('wood', {x, pitch: 3 + Math.random(), force: .1 + .06 * Math.random()});
  },
  // Each syllable slides from the last note to its own. Hard letters clap a wooden jaw, and only people and toys have one.
  say(band, {x, who, voice, mouth, from, to, ms, hard, strong}) {
    band.talk(voice || VOICES[who], {x, mouth, from, to, ms, hard, force: strong ? .42 : .32});
    if (hard && !voice && who !== 'you') band.hit('wood', {x, pitch: 2.1 * (VOICES[who].deep || 1), force: .14});
  },
  check(band, {x, left, bad}) {
    band.hit('table', {x, pitch: 2.6, force: .2});
    if (bad) CUES.wrong(band, {x});
    else band.note(LEFT[Math.min(left, 4)], {x, force: .3});
  },
  wrong(band, {x}) {
    [-5, -7].forEach((n, i) => band.note(n, {x, force: .16, at: .1 * i}));
  },
  mark(band, {x, tone}) {
    if (tone === 'bad') CUES.wrong(band, {x});
    else band.hit('brass', {x, pitch: tune(band.climb('mark', 0, 4)), force: tone === 'ok' ? .22 : .1});
  },
  // Four notes of the same chord. When several things are finished in a row, each one starts a step higher.
  verdict(band, {x, ok}) {
    const step = ok && band.climb('verdict', 0, 2);
    (ok ? [0, 2, 3, 5, 7, 8].slice(step, step + 4) : [-3, -5]).forEach((n, i) => band.note(n, {x, force: ok ? .32 : .22, at: (ok ? .075 : .17) * i}));
    if (ok) band.hit('brass', {x, force: .2, at: .3});
  },
  oops(band, {x, who, voice = VOICES[who]}) {
    [-2, -3].forEach((to, i) => {
      band.note(to, {x, pitch: VOICES[who].deep, force: .16, at: .16 * i});
      band.talk(voice, {x, mouth: 'uo'[i], ms: 150, force: .32, from: to + 2, to, at: .16 * i});
    });
  },
  beep(band, {x}) {
    [880, 1318.5].forEach((from, i) => band.tone({x, ms: 85, force: .06, from, type: 'square', at: .11 * i}));
  }
};

class Band {
  constructor(context) {
    Object.assign(this, {context, last: new Map(), runs: new Map(), now: 0});
    this.desk = new GainNode(context, {gain: .7});
    this.out = new GainNode(context, {gain: Band.LEVEL});
    // However much sounds at once, the sum bends softly instead of breaking.
    this.desk.connect(new WaveShaperNode(context, {curve: Float32Array.from({length: 1025}, (_, i) => Math.tanh(3 * (i / 512 - 1)))}))
      .connect(this.out).connect(context.destination);
    this.echo = new ConvolverNode(context, {buffer: this.room()});
    this.echo.connect(new GainNode(context, {gain: .3})).connect(this.desk);
    this.noise = this.fill(1, 1.5, () => 2 * Math.random() - 1);
    this.struck = Object.fromEntries(Object.entries(MATERIALS).map(([name, material]) => [name, this.strike(material)]));
  }
  // Notes that come at once are heard one right after the other, like a strum. Any other sound that several make at once is heard as one.
  play(name, what = {}, now = this.context.currentTime) {
    const next = Math.max(now, (this.last.get(name) ?? -1) + .035);
    if (next > now + (STRUMMED.has(name) ? .15 : 0)) return;
    this.last.set(name, next);
    this.now = next;
    CUES[name](this, what);
  }
  // Things that come one after the other climb the scale. After a pause, they start over.
  climb(name, low, high) {
    const {n, at} = this.runs.get(name) || {n: 0, at: -9}, next = this.now - at < 1.2 ? n + 1 : 0;
    this.runs.set(name, {n: next, at: this.now});
    return low + next % (high - low + 1);
  }
  fill(sides, seconds, value) {
    const {context} = this, rate = context.sampleRate, sound = context.createBuffer(sides, Math.round(seconds * rate), rate);
    for (let i = 0; i < sides; i++) {
      const wave = sound.getChannelData(i);
      for (let n = 0; n < wave.length; n++) wave[n] = value(n / rate, n / wave.length);
    }
    return sound;
  }
  // The echo of a small room. The bright part dies out first.
  room() {
    let soft = 0;
    return this.fill(2, .7, (_, p) => (soft += (2 * Math.random() - 1 - soft) * (.6 - .5 * p)) * (1 - p) ** 3);
  }
  // What a material sounds like when it is struck once.
  strike({rings, pitch, swings, dull, knock, loud}) {
    const sound = this.fill(1, 7 * swings / pitch + .01, t => {
      let v = knock * (2 * Math.random() - 1) * Math.exp(-t / .0018);
      for (const ring of rings) {
        const swung = t * pitch * ring;
        if (swung < 7 * swings) v += ring ** -dull * Math.exp(-swung / swings) * Math.sin(2 * Math.PI * swung);
      }
      return v;
    });
    const wave = sound.getChannelData(0), top = wave.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
    wave.forEach((v, n) => { wave[n] = v * loud / top; });
    return sound;
  }
  // The harder the hit, the brighter it is. No two are quite the same, except when they carry a tune. Only hits
  // echo in the room: a rub with an echo sounds like a shot.
  hit(material, {x, pitch = 1, force, at = 0}) {
    const {context} = this, loose = material === 'table' || material === 'wood' ? .05 : 0;
    const sound = new AudioBufferSourceNode(context, {buffer: this.struck[material], playbackRate: pitch * (1 + loose * (Math.random() - .5))});
    const last = sound.connect(new BiquadFilterNode(context, {frequency: 900 + 11000 * force})).connect(new GainNode(context, {gain: force}))
      .connect(new StereoPannerNode(context, {pan: side(x)}));
    last.connect(this.desk);
    last.connect(this.echo);
    sound.start(this.now + at);
  }
  note(n, {pitch = 1, ...more}) {
    this.hit('bar', {pitch: tune(n) * pitch, ...more});
  }
  tone({type = 'sine', ...more}) {
    const sound = new OscillatorNode(this.context, {type});
    this.sweep(sound, sound, sound.frequency, more);
  }
  air(more) {
    const sound = new AudioBufferSourceNode(this.context, {buffer: this.noise, loop: true}), near = new BiquadFilterNode(this.context, {type: 'bandpass', Q: .8});
    this.sweep(sound, sound.connect(near), near.frequency, more);
  }
  // One syllable. The mouth opens at the start and ends in the shape of the last vowel, unless this voice shuts it again.
  talk(voice, {x, mouth, hard, ms, force, from, to, at = 0}) {
    const {wave, low, flat, deep, breath, bright, tail, bend, tremble, shut, crisp, hum, echo, loud} = {...REED, ...voice};
    const {context} = this, start = this.now + at, seconds = (crisp ? .85 * ms : ms + tail) / 1000;
    const draw = shape => [Float32Array.from({length: 65}, (_, i) => shape(i / 64)), start, seconds], note = n => tune(flat ? low : n + low);
    const tone = new OscillatorNode(context, {type: wave}), air = new AudioBufferSourceNode(context, {buffer: this.noise, loop: true});
    const last = new GainNode(context, {gain: 0}), pan = new StereoPannerNode(context, {pan: side(x)}), breeze = air.connect(new GainNode(context, {gain: breath}));
    // A crisp voice goes up and down in steps, with a tick on hard letters. The others slide.
    tone.frequency.setValueCurveAtTime(...draw(p => 261.63 * (crisp ? note(to) * (hard && p * seconds < .011 ? 3 : 1) : note(from) * (note(to) / note(from)) ** p)
      * (1 + bend * Math.sin(Math.PI * p)) * (1 + tremble * Math.sin(39 * (start + p * seconds)))));
    last.gain.setValueCurveAtTime(...draw(p => force * loud * (crisp ? Math.min(1, 32 * p, 10 * (1 - p)) : Math.sin(Math.PI * p) ** 2)));
    MOUTH[mouth[0]].forEach((ring, i) => {
      const hollow = new BiquadFilterNode(context, {type: 'bandpass', Q: 7 + 2 * i}), end = MOUTH[mouth.at(-1)][i];
      hollow.frequency.setValueCurveAtTime(...draw(p => deep * mix(ring, end, p)
        * (shut ? mix(shut, 1, Math.sin(Math.PI * p)) : mix(hard && !i ? .3 : .8, 1, Math.min(1, p * seconds / .04)))));
      if (!hum) tone.connect(hollow);
      breeze.connect(hollow).connect(new GainNode(context, {gain: bright ** i})).connect(last);
    });
    // A whistle does not go through the mouth. Only its breath does.
    if (hum) tone.connect(new GainNode(context, {gain: hum})).connect(last);
    last.connect(pan).connect(this.desk);
    if (echo) pan.connect(new GainNode(context, {gain: echo})).connect(this.echo);
    for (const sound of [tone, air]) {
      sound.start(start);
      sound.stop(start + seconds);
    }
  }
  // Something that travels: its pitch and its place change on the way. It swells and fades like a breath, and
  // `rise` says how far along it is the loudest.
  sweep(sound, last, pitch, {x, to = x, ms, force, from, until = from, rise = .4, at = 0}) {
    const start = this.now + at, seconds = ms / 1000, end = start + seconds, skew = Math.log(.5) / Math.log(rise);
    const loud = new GainNode(this.context, {gain: 0}), pan = new StereoPannerNode(this.context);
    pitch.setValueAtTime(from, start);
    pitch.exponentialRampToValueAtTime(until, end);
    pan.pan.setValueAtTime(side(x), start);
    pan.pan.linearRampToValueAtTime(side(to), end);
    loud.gain.setValueCurveAtTime(Float32Array.from({length: 65}, (_, i) => force * Math.sin(Math.PI * (i / 64) ** skew) ** 2), start, seconds);
    last.connect(loud).connect(pan).connect(this.desk);
    sound.start(start);
    sound.stop(end);
  }
}
Band.LEVEL = .8;
