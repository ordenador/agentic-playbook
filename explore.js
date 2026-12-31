// Each category keeps related tasks together.
const goals = [
  {
    id: 'create', es: 'Crear', en: 'Build', toy: 'groceries',
    tasks: ['poteto-mode', 'pstack-swarm', 'make-bot-ui', 'visual-art-direction', 'automate-me', 'setup-pstack']
  },
  {
    id: 'learn', es: 'Entender', en: 'Understand', toy: 'books',
    tasks: ['bro', 'how', 'why', 'teach', 'atlas', 'reframe', 'poteto-help']
  },
  {
    id: 'plan', es: 'Planificar', en: 'Plan', toy: 'sign',
    tasks: ['figure-it-out', 'statechart', 'architect', 'in-your-own-words', 'blast-radius']
  },
  {
    id: 'test', es: 'Probar', en: 'Test', toy: 'ok',
    tasks: ['tdd', 'interrogate', 'show-me-your-work', 'benchmark-checklist', 'create-verification-skill',
      'maintain-verification-skill', 'create-formal-verification-skill', 'maintain-formal-verification-skill']
  },
  {
    id: 'improve', es: 'Mejorar', en: 'Improve', toy: 'gear',
    tasks: ['sharpen', 'unslop', 'correct', 'deslop', 'typescript-best-practices', 'no-comments', 'no-prose', 'reflect']
  },
  {
    id: 'show', es: 'Mostrar', en: 'Show', toy: 'clapper',
    tasks: ['ketchup-video', 'narrate-qa', 'ketchup', 'arena', 'technical-writing', 'recall']
  }
];
const ids = goals.flatMap(goal => goal.tasks);
// One agent does it all, or several share it. They are compared side by side.
const rivals = ['poteto-mode', 'pstack-swarm'];
const goalOf = slug => goals.find(goal => goal.tasks.includes(slug));
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Scenes are set up just before they come into view, and only move while someone can see them.
const backstage = new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) if (isIntersecting) target.player.setUp();
}, {rootMargin: '600px'});
const audience = new IntersectionObserver(entries => {
  for (const {target, intersectionRatio} of entries) target.player.look(intersectionRatio >= .3);
}, {threshold: .3});

const ICONS = {playing: 'M8 5v14M16 5v14', paused: 'M8 5l11 7-11 7z', done: 'M19 12a7 7 0 1 1-2.2-5.1M19 4v4h-4'};
const ACTIONS = {playing: t('Pausar', 'Pause'), paused: t('Seguir', 'Resume'), done: t('Repetir', 'Replay')};

// The band comes in when the reader or the link asks for sound, and rests once nothing moves for a while.
let band, rest;
const sound = document.querySelector('#sound');
const SPEAKER = 'M4 9.5v5h3.6l4.4 4v-13l-4.4 4z';
function hear(name, what) {
  if (!band?.on) return;
  clearTimeout(rest);
  rest = setTimeout(() => band.context.suspend(), 3000);
  // A phone call can hold the loudspeaker. The next sound tries again.
  band.context.resume().catch(() => {});
  band.play(name, what);
}
function setSound(on) {
  // Without this, an iPhone on silent stays quiet even after asking for sound.
  if (navigator.audioSession) navigator.audioSession.type = on ? 'playback' : 'auto';
  if (on) band ||= new Band(new AudioContext());
  if (band) {
    band.on = on;
    band.out.gain.setTargetAtTime(on ? Band.LEVEL : 0, band.context.currentTime, .015);
    if (!on) setTimeout(() => band.on || band.context.suspend(), 100);
  }
  for (const film of document.querySelectorAll('#stage video')) film.muted = !on;
  sound.title = on ? t('Silenciar', 'Mute') : t('Activar sonido', 'Turn sound on');
  sound.setAttribute('aria-label', sound.title);
  sound.classList.toggle('on', on);
  sound.querySelector('path').setAttribute('d', SPEAKER + (on ? 'M15.6 9.2a4 4 0 0 1 0 5.6M18.2 6.6a7.6 7.6 0 0 1 0 10.8' : 'M16 9.5l5 5M21 9.5l-5 5'));
}
setSound(params.get('sound') === 'on' && Boolean(window.AudioContext));
if (!window.AudioContext) sound.remove();

// The lamps go down with the page's dark mode.
const theme = document.querySelector('meta[name="color-scheme"]');
const players = new Set();
new MutationObserver(() => { for (const player of players) player.paint(); }).observe(theme, {attributes: true});

// Slow machines get a smaller drawing, never a slower one, and in the end none at all. A screen can also
// slow down to save battery. There a smaller drawing does not help, so the size comes back.
class Pace {
  constructor() {
    Object.assign(this, {size: 1, frames: []});
  }
  // Takes note of how long a frame took. Says whether the size has just changed.
  frame(ms) {
    const {size, frames, before} = this;
    if (frames.push(ms) < 30) return false;
    const now = frames.sort((a, b) => a - b)[15];
    Object.assign(this, {frames: [], before: undefined});
    if (before && now > .85 * before) Object.assign(this, {size: size + .25, tried: true});
    else if (now > 22 && size > .5 && !this.tried) Object.assign(this, {size: size - .25, before: now});
    else if (now > 50 && (size === .5 || this.tried)) this.size = 0;
    return this.size !== size;
  }
}
const pace = new Pace();

// Every stage starts its step again when the workshop opens, and when it comes back after the system took
// the graphics card. If the card cannot draw, or only very slowly, the pictures take over.
function restage() {
  if (workshop?.broken || !pace.size) workshop = null;
  for (const player of players) player.dress();
  drawIcons();
}
// The small pictures of the page. In the first steps one agent does everything: the reader's, if the first step names it.
function drawIcons() {
  const named = [...document.querySelectorAll('#start header [data-toy]')].map(({dataset}) => dataset.toy);
  const one = [casting.tool, ...casting.order].map(tool => 'agent-' + tool).find(name => named.includes(name));
  for (const {dataset} of document.querySelectorAll('[data-busy]')) dataset.toy = one + ' ' + dataset.busy;
  for (const spot of document.querySelectorAll('[data-toy]')) spot.replaceChildren(icon(spot.dataset.toy));
}
if (workshop) workshop.onReady = restage;
restage();

// The toy on a button turns around once.
function twirl(button, name) {
  const paper = button.querySelector('canvas')?.getContext('2d'), start = performance.now();
  if (!paper || !workshop?.ready || calm.matches) return;
  const step = now => {
    const p = clamp((now - start) / 800);
    workshop?.sketch(name, paper, 360 * curves.both(p));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Several stages can be in sight, but only one is heard: the first to start, until it ends or the reader goes to another.
let floor;

// Plays one scene on a stage. The reader can pause it, or jump to the finished picture of any step.
// With a button, the scene can be controlled and heard. With hands, what is on stage can be used once the story ends.
class Player {
  constructor(stage, slug, {button, heard = Boolean(button), hands = false, onChange = () => {}} = {}) {
    Object.assign(this, {stage, slug, button, heard, hands, onChange, step: 0, state: 'done', restless: 0});
    stage.player = this;
    players.add(this);
    button?.addEventListener('click', () => this.toggle());
    // What the reader presses sounds like what a helper presses.
    if (hands) stage.addEventListener('click', event => {
      const box = event.target.closest('.layer :is(button, input)')?.getBoundingClientRect(), {left, width} = stage.getBoundingClientRect();
      if (box) hear('tap', {x: (box.left + box.width / 2 - left) / width * 100});
    });
    stage.addEventListener('click', () => this.call(), true);
    backstage.observe(stage);
    audience.observe(stage);
    this.dress();
    if (!workshop) return;
    this.view = {yaw: 0, pitch: 0, speed: [0, 0], aim: [0, 0]};
    new ResizeObserver(() => { this.width = 0; this.paint(); }).observe(stage.closest('.thumb') || stage);
    if (heard) this.hold();
  }
  // Get the stage ready for the workshop or for the pictures, and start the step again.
  dress() {
    const {stage, scene, state, step} = this, invitation = stage.querySelector('.invitation');
    stage.classList.toggle('live', Boolean(workshop));
    stage.classList.toggle('flat', !workshop);
    if (!workshop) this.view = undefined;
    const again = scene && (state === 'playing' ? this.play(step) : this.show(step));
    if (invitation) stage.append(invitation);
    return again;
  }
  get ready() {
    return this.hands && this.state === 'done' && Boolean(examples[this.slug].hint);
  }
  setUp() {
    if (!this.scene) this.show();
    else if (this.late) this.dress();
    backstage.unobserve(this.stage);
  }
  // Other actors take over now, or just before the scene comes into view.
  recast(later) {
    this.late = later;
    return later ? backstage.observe(this.stage) : this.dress();
  }
  look(visible) {
    this.visible = visible;
    this.wake();
  }
  set(state, step = this.step) {
    Object.assign(this, {state, step});
    this.stage.dataset.state = state;
    this.scene.layer.inert = !this.ready;
    this.scene.lively = state === 'playing';
    for (const video of this.scene.layer.querySelectorAll('video')) Object.assign(video, {controls: this.ready, muted: !this.button || !band?.on});
    if (this.button) {
      this.button.setAttribute('aria-label', ACTIONS[state]);
      this.button.title = ACTIONS[state];
      this.button.querySelector('path').setAttribute('d', ICONS[state]);
    }
    this.onChange(this);
  }
  // A new scene with the first n steps already finished.
  async open(n) {
    const layer = element('div', undefined, 'layer');
    const scene = this.scene = new Scene(layer, scenes[this.slug], Object.keys(scenes).indexOf(this.slug));
    this.late = false;
    if (this.heard) scene.hear = (name, what) => this.hear(name, what);
    layer.inert = true;
    this.stage.dataset.scene = this.slug;
    this.stage.dataset.goal = goalOf(this.slug)?.id || 'plan';
    this.stage.replaceChildren(layer);
    for (const beat of scene.beats.slice(0, n)) await beat();
    if (scene === this.scene) {
      this.lean(0);
      this.paint(true);
    }
    return scene;
  }
  // The reader goes to this one.
  call() {
    floor = this;
  }
  get telling() {
    return this.visible && this.state === 'playing';
  }
  // Once a story is over, only the reader makes something sound there. That is always heard.
  hear(name, what) {
    if (!floor?.telling) this.call();
    if (this.state !== 'playing' || floor === this) hear(name, what);
  }
  // The table can arrive turning, from one side or the other.
  load(slug, {play = !calm.matches, swing = 0} = {}) {
    this.call();
    this.slug = slug;
    if (play && this.view) this.view.yaw = swing;
    if (play && swing) hear('slide', {x: 50 + 2 * swing, to: 50 - swing, far: 26, ms: 700});
    return play ? this.play() : this.show();
  }
  // A still picture is seen from the front.
  async show(step = Infinity) {
    if (this.view) Object.assign(this.view, {yaw: 0, pitch: 0, speed: [0, 0]});
    const scene = await this.open(step + 1);
    if (scene !== this.scene) return;
    const last = scene.beats.length - 1;
    this.halted = true;
    this.set(step < last ? 'paused' : 'done', Math.min(step, last));
  }
  async play(from = 0) {
    const opening = this.open(from);
    this.halted = false;
    this.set('playing', from);
    const scene = await opening;
    scene.instant = false;
    this.wake();
    for (const [i, beat] of [...scene.beats.entries()].slice(from)) {
      if (scene !== this.scene) return;
      if (i > from) this.set('playing', i);
      await beat();
      if (i < scene.beats.length - 1) await scene.wait(900);
    }
    if (scene !== this.scene) return;
    for (const helper of scene.helpers) helper.pose(helper.mood);
    this.set('done');
    this.stir();
  }
  toggle() {
    this.call();
    if (this.stage.querySelector('.invitation')) return this.play();
    if (this.state === 'playing') {
      this.set('paused');
      return this.stir();
    }
    if (this.state === 'done') return this.play();
    if (this.halted) return this.play(this.step + 1);
    this.set('playing');
    this.wake();
  }
  get busy() {
    return this.visible && workshop?.ready !== false && (this.state === 'playing' || performance.now() < this.restless);
  }
  // Keep the workshop awake a little longer, so everything settles before it stops.
  stir(ms = 2400) {
    if (workshop) this.restless = Math.max(this.restless, performance.now() + ms);
    this.wake();
  }
  wake() {
    if (this.frame || !this.busy) return;
    let last = performance.now();
    const next = now => {
      this.frame = 0;
      this.project();
      if (!this.busy) return;
      const ms = clamp(now - last, 0, 50);
      if (workshop && pace.frame(now - last)) {
        if (!pace.size) return restage();
        for (const player of players) player.width = 0;
      }
      last = now;
      if (this.state === 'playing' || this.state === 'done' && !calm.matches) this.scene.tick(ms);
      if (workshop) {
        this.lean(ms / 1000);
        this.paint();
      }
      this.frame = requestAnimationFrame(next);
    };
    this.frame = requestAnimationFrame(next);
  }
  // A film runs and stops with its story, also when it is stopped from the keyboard. If the browser refuses to play it,
  // the story ends and the reader has the controls.
  project() {
    const {film} = this.scene, rolling = () => film === this.scene.film && this.state === 'playing' && this.visible && !document.hidden;
    if (!film || film.ended) return;
    if (!rolling()) film.pause();
    else if (film.paused) {
      film.onpause = () => film.ended || rolling() && this.set('paused');
      film.play().catch(({name}) => name === 'AbortError' || film.dispatchEvent(new Event('error')));
    }
  }
  paint(still = false) {
    if (!workshop || !this.scene) return;
    if (still) this.scene.settle();
    this.width ||= Math.round(this.stage.getBoundingClientRect().width * Math.min(devicePixelRatio, 2) * pace.size);
    this.scene.paint({width: this.width, camera: new Camera(this.view.yaw, this.view.pitch), night: Number(theme.content === 'dark')});
  }
  // The table and its cards turn together.
  lean(dt) {
    const {view} = this;
    if (!view) return;
    if (calm.matches) [view.yaw, view.pitch] = view.aim;
    else for (const [i, key] of ['yaw', 'pitch'].entries()) for (let n = 0; n < 4; n++) {
      view.speed[i] += (70 * (view.aim[i] - view[key]) - 13 * view.speed[i]) * dt / 4;
      view[key] += view.speed[i] * dt / 4;
    }
    const front = Math.abs(view.yaw) + Math.abs(view.pitch) < .02;
    if (front) view.yaw = view.pitch = 0;
    for (const sheet of [this.scene.back, this.scene.front]) sheet.style.transform = front ? 'none' : turnSheet(view.yaw, view.pitch);
  }
  // Move the pointer and the actors look at it. Drag to turn the table. Touch a helper to say hello.
  // For readers who prefer less motion, only the drag moves something.
  hold() {
    const {stage, view} = this;
    let start, turned;
    const spot = event => {
      const box = stage.getBoundingClientRect();
      return [(event.clientX - box.left) / box.width * 100, (event.clientY - box.top) / box.height * 75];
    };
    const near = on => {
      if (!workshop || !this.scene || calm.matches) return;
      if (this.state === 'done') {
        this.scene.lively = on;
        for (const {puppet, mood} of this.scene.helpers) puppet.mood = on ? 'idle' : mood;
      }
      this.stir();
    };
    stage.addEventListener('pointerdown', event => {
      if (event.button || event.target.closest('button, label, input, video')) return;
      stage.setPointerCapture(event.pointerId);
      start = {x: event.clientX, yaw: view.yaw};
      turned = false;
    });
    stage.addEventListener('pointermove', event => {
      const [x, y] = spot(event);
      if (start && (turned ||= Math.abs(event.clientX - start.x) > 6)) {
        const far = start.yaw + (event.clientX - start.x) / stage.clientWidth * 100;
        view.aim = [50 * Math.tanh(far / 50), 0];
        this.stir();
      } else if (event.pointerType === 'mouse' && !calm.matches) view.aim = [(50 - x) * .09, (y - 40) * .05];
      if (this.state === 'done' && !calm.matches) this.scene.focus = [x, y];
      near(true);
    });
    const drop = event => {
      if (start && !turned && this.state === 'done') {
        const [x, y] = spot(event);
        const touched = this.scene.helpers.find(helper => Math.abs(helper.x - x) < 7 && helper.y - y > 0 && helper.y - y < helper.h);
        if (touched) this.greet(touched);
      }
      if (turned || event.pointerType !== 'mouse') view.aim = [0, 0];
      start = undefined;
      this.stir();
    };
    stage.addEventListener('pointerup', drop);
    stage.addEventListener('pointercancel', drop);
    stage.addEventListener('pointerleave', () => {
      if (start) return;
      view.aim = [0, 0];
      if (this.state === 'done') this.scene.focus = undefined;
      near(false);
    });
    // They celebrate what you do with the list, too.
    stage.addEventListener('change', () => this.state === 'done' && this.scene.helpers[0] && this.greet(this.scene.helpers[0]));
  }
  async greet(helper) {
    const {scene} = this, {mood} = helper;
    if (!workshop || helper.greeting || calm.matches) return;
    helper.greeting = true;
    scene.instant = false;
    this.stir(3000);
    await helper.cheer(2);
    helper.greeting = false;
    helper.pose(mood);
    if (scene.lively) helper.puppet.mood = 'idle';
  }
}

// Two stories of the same request, side by side and on time. The one with the button leads, and lasts as long as the other.
// It is also the first to be heard. The other one is heard while the leader is quiet.
class Pair extends Player {
  constructor(stage, slug, options, other) {
    super(stage, slug, options);
    this.other = other;
    other.call = () => this.call();
    other.hear = (name, what) => { if (other.state !== 'playing' || this.scene.time - this.spoke > 250) super.hear(name, what); };
    // On a phone this stage is under the other one. Both wait until it can be seen.
    audience.unobserve(other.stage);
  }
  look(visible) {
    this.other.look(visible);
    super.look(visible);
  }
  hear(name, what) {
    this.spoke = this.scene.time;
    super.hear(name, what);
  }
  show(step) {
    this.other.show(step);
    return super.show(step);
  }
  play(from) {
    this.other.play(from);
    return super.play(from);
  }
  set(state, step) {
    super.set(state, step);
    if (state === this.other.state || [state, this.other.state].includes('done')) return;
    this.other.set(state);
    this.other.stir();
  }
}

// The phrases the agent listens for stand out in a request. Returns them.
function markPhrases(node, text, slug) {
  const heard = commands[slug][lang].filter(phrase => text.toLowerCase().includes(phrase.toLowerCase()));
  node.replaceChildren(...text.split(RegExp(`(${heard.join('|')})`, 'i')).map((part, i) => i % 2 ? element('mark', part) : part));
  return heard;
}

// A request in plain words, and the other phrases that would also work.
function fillRequest(ask, slug) {
  const [spoken, typed] = ask.querySelectorAll('.request');
  const heard = markPhrases(spoken, examples[slug].say[lang], slug);
  const others = new Intl.ListFormat(lang).formatToParts(commands[slug][lang].filter(phrase => !heard.includes(phrase)));
  ask.querySelector('#phrases').replaceChildren(
    t('Con esa frase el agente abre ', 'That phrase makes the agent open '), element('code', '/' + slug), t('. También entiende ', '. It also understands '),
    ...others.map(({type, value}) => type === 'element' ? element('q', value) : value), '.');
  if (rivals.includes(slug)) {
    const link = element('a', t('¿Uno o varios? Compáralos', 'One or several? Compare them'));
    link.href = '#uno-o-varios';
    ask.querySelector('#phrases').append(' ', link);
  }
  typed.firstChild.textContent = '/' + slug;
  typed.lastChild.textContent = examples[slug].ask[lang];
}

// The task list, the stage and the request always show the same example.
function setupExplorer() {
  const nav = document.querySelector('#goals');
  const tasks = document.querySelector('#tasks');
  const filter = document.querySelector('#quick-search');
  const steps = document.querySelector('#steps');
  const hint = document.querySelector('#hint');
  const ask = document.querySelector('#ask');
  const turn = element('span', t(' Arrastra la mesa para girarla.', ' Drag the table to turn it.'));
  turn.setAttribute('aria-hidden', 'true');
  let shown;

  sound.addEventListener('click', () => {
    setSound(!band?.on);
    visit(shown, 'ejemplos');
    if (!band.on) return;
    hear('mark', {x: 50, tone: 'ok'});
    // With the story already over, there would be nothing else to hear. Unless the reader is watching its film again.
    if (player.state === 'done' && !calm.matches && document.querySelector('#stage video')?.paused !== false) player.play();
  });

  const player = new Player(document.querySelector('#stage'), ids[0], {
    button: document.querySelector('#play'),
    hands: true,
    onChange({state, step}) {
      hint.classList.toggle('on', state === 'done');
      if (!workshop) turn.remove();
      [...steps.children].forEach((item, i) => {
        item.classList.toggle('seen', i < step || state === 'done');
        if (i === step) item.firstChild.setAttribute('aria-current', 'step');
        else item.firstChild.removeAttribute('aria-current');
      });
    }
  });
  // Behind another tab the story stands still, and nobody else would tell the film.
  document.addEventListener('visibilitychange', () => player.project());

  // The reader chooses who plays the agents. If the story is over, the new ones say hello.
  const agent = document.querySelector('#agent');
  const markAgent = () => {
    for (const button of agent.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.value === casting.tool));
  };
  markAgent();
  agent.addEventListener('click', async ({target}) => {
    const choice = target.closest('button'), {state} = player;
    if (!choice) return;
    casting.tool = choice.value;
    if (!casting.tool) reshuffle(1);
    try {
      localStorage.setItem('agent', casting.tool);
    } catch {
      // The choice lasts as long as this visit.
    }
    markAgent();
    drawIcons();
    visit(shown, 'ejemplos');
    hear('pop', {x: 50});
    // Forty cards at once are too many. Each one waits until someone is about to see it.
    for (const one of players) if (one !== player) one.recast(Boolean(one.stage.closest('.thumb')));
    await player.recast();
    if (state !== 'done') return;
    for (const one of player.scene.agents) player.greet(one);
  });

  const tabs = goals.map((goal, i) => {
    const tab = element('button'), toy = element('i');
    tab.type = 'button';
    toy.dataset.toy = goal.toy;
    toy.append(icon(goal.toy));
    tab.append(toy, goal[lang]);
    tab.addEventListener('pointerenter', () => twirl(tab, goal.toy));
    tab.addEventListener('click', () => { filter.value = ''; visit(goal.tasks[0]); });
    tab.addEventListener('keydown', event => {
      const way = {ArrowLeft: -1, ArrowRight: 1}[event.key];
      if (!way) return;
      event.preventDefault();
      const next = tabs[(i + way + goals.length) % goals.length];
      next.focus();
      next.click();
    });
    nav.append(tab);
    return tab;
  });

  function listTasks(chosen) {
    const matches = filter.value.trim() ? findTasks(filter.value).found : goalOf(shown).tasks;
    const held = tasks.contains(document.activeElement);
    tasks.replaceChildren(...matches.map(slug => {
      const link = element('a');
      link.href = address(slug);
      link.dataset.example = slug;
      if (slug === chosen) link.setAttribute('aria-current', 'true');
      link.append(element('span', examples[slug].task[lang]), element('code', '/' + slug));
      return link;
    }));
    if (!matches.length) tasks.append(element('p', t('Sin resultados. Prueba «video» o «plan».', 'No results. Try “video” or “plan”.')));
    // On a phone the tasks sit in a row that scrolls sideways. It goes to the chosen one or back to the start.
    const current = tasks.querySelector('[aria-current]');
    tasks.scrollLeft = current ? current.offsetLeft - tasks.offsetLeft - 16 : 0;
    // The keyboard goes on from the task it chose.
    if (held) current?.focus({preventScroll: true});
  }
  // A search has a best answer, the first one, and none is chosen yet.
  filter.addEventListener('input', () => listTasks(filter.value.trim() ? null : shown));
  filter.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const first = tasks.querySelector('a');
    first?.focus();
    if (event.key === 'Enter') first?.click();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target.closest('input:not([type=checkbox]), select, textarea')) return;
    event.preventDefault();
    filter.focus();
    filter.select();
  });

  // A link can ask for sound, but most browsers hold it back until the first touch. Every story waits for one, anywhere on the page.
  function invite(guest, slug = guest.slug) {
    const button = element('button', t('Ver con sonido', 'Play with sound'), 'play-button invitation');
    button.type = 'button';
    button.prepend(guest.button.firstChild.cloneNode(true));
    button.querySelector('path').setAttribute('d', ICONS.paused);
    button.addEventListener('click', () => {
      guest.play();
      (guest === player ? sound : guest.button).focus({preventScroll: true});
    });
    guest.slug = slug;
    guest.show(0);
    guest.stage.append(button);
    const touch = new Promise(resolve => document.addEventListener('click', resolve, {once: true}));
    Promise.race([touch, band.context.resume().catch(() => touch)]).then(() => {
      if (guest === player) hear('mark', {x: 50, tone: 'ok'});
      if (button.isConnected) calm.matches ? guest.show() : guest.play();
    });
  }

  function openExample(slug) {
    const first = !shown, way = first ? 1 : Math.sign(ids.indexOf(slug) - ids.indexOf(shown));
    shown = slug;
    listTasks(slug);
    // Chosen again, its story goes on.
    if (!way) return;
    const goal = goalOf(slug);
    const example = examples[slug];
    const place = ids.indexOf(slug);
    tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(goals[i] === goal)));
    document.querySelector('#verb').textContent = goal[lang].toLowerCase() + '.';
    document.querySelector('#title').textContent = example.task[lang];
    document.querySelector('#position').textContent = `${place + 1} ${t('de', 'of')} ${ids.length}`;
    document.querySelector('#previous').href = address(ids.at(place - 1));
    document.querySelector('#next').href = address(ids[(place + 1) % ids.length]);
    fillRequest(ask, slug);
    hint.textContent = example.hint?.[lang] || '';
    if (workshop) hint.append(turn);
    steps.replaceChildren(...example.steps[lang].map((caption, i) => {
      const item = element('li');
      const step = element('button', caption);
      step.type = 'button';
      step.addEventListener('click', () => {
        player.call();
        if (calm.matches) player.show(i);
        else player.play(i);
      });
      item.append(step);
      return item;
    }));
    if (first && band?.on) invite(player, slug);
    else player.load(slug, {swing: 24 * way});
  }
  return {player, openExample, invite};
}
