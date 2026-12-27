// Each category keeps related tasks together.
const goals = [
  {
    id: 'create', es: 'Crear', en: 'Build',
    tasks: ['poteto-mode', 'make-bot-ui', 'visual-art-direction', 'automate-me', 'setup-pstack']
  },
  {
    id: 'learn', es: 'Entender', en: 'Understand',
    tasks: ['bro', 'how', 'why', 'teach', 'atlas', 'reframe', 'poteto-help']
  },
  {
    id: 'plan', es: 'Planificar', en: 'Plan',
    tasks: ['figure-it-out', 'pstack-swarm', 'statechart', 'architect', 'in-your-own-words', 'blast-radius']
  },
  {
    id: 'test', es: 'Probar', en: 'Test',
    tasks: ['tdd', 'interrogate', 'show-me-your-work', 'benchmark-checklist', 'create-verification-skill',
      'maintain-verification-skill', 'create-formal-verification-skill', 'maintain-formal-verification-skill']
  },
  {
    id: 'improve', es: 'Mejorar', en: 'Improve',
    tasks: ['sharpen', 'unslop', 'correct', 'deslop', 'typescript-best-practices', 'no-comments', 'no-prose', 'reflect']
  },
  {
    id: 'show', es: 'Mostrar', en: 'Show',
    tasks: ['ketchup-video', 'narrate-qa', 'ketchup', 'arena', 'technical-writing', 'recall']
  }
];
const ids = goals.flatMap(goal => goal.tasks);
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

// Plays one scene on a stage. The reader can pause it, or jump to the finished picture of any step.
// With a button, the scene can be controlled. With hands, what is on stage can be used once the story ends.
class Player {
  constructor(stage, slug, {button, hands = false, onChange = () => {}} = {}) {
    Object.assign(this, {stage, slug, button, hands, onChange, step: 0, state: 'done'});
    stage.player = this;
    button?.addEventListener('click', () => this.toggle());
    backstage.observe(stage);
    audience.observe(stage);
  }
  get ready() {
    return this.hands && this.state === 'done' && Boolean(examples[this.slug].hint);
  }
  setUp() {
    if (!this.scene) this.show();
    backstage.unobserve(this.stage);
  }
  look(visible) {
    this.visible = visible;
    this.wake();
  }
  set(state, step = this.step) {
    Object.assign(this, {state, step});
    this.stage.dataset.state = state;
    this.scene.layer.inert = !this.ready;
    for (const video of this.scene.layer.querySelectorAll('video')) video.controls = this.ready;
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
    const scene = this.scene = new Scene(layer, scenes[this.slug]);
    layer.inert = true;
    this.stage.dataset.scene = this.slug;
    this.stage.dataset.goal = goalOf(this.slug)?.id || 'plan';
    this.stage.replaceChildren(layer);
    for (const beat of scene.beats.slice(0, n)) await beat();
    return scene;
  }
  load(slug, {play = !calm.matches} = {}) {
    this.slug = slug;
    return play ? this.play() : this.show();
  }
  async show(step = Infinity) {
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
  }
  toggle() {
    if (this.state === 'playing') return this.set('paused');
    if (this.state === 'done') return this.play();
    if (this.halted) return this.play(this.step + 1);
    this.set('playing');
    this.wake();
  }
  wake() {
    if (this.frame || this.state !== 'playing' || !this.visible) return;
    let last = performance.now();
    const next = now => {
      this.frame = 0;
      if (this.state !== 'playing' || !this.visible) return;
      this.scene.tick(Math.max(0, Math.min(50, now - last)));
      last = now;
      this.frame = requestAnimationFrame(next);
    };
    this.frame = requestAnimationFrame(next);
  }
}

// The task list, the stage and the request always show the same example.
function setupExplorer() {
  const nav = document.querySelector('#goals');
  const tasks = document.querySelector('#tasks');
  const filter = document.querySelector('#quick-search');
  const steps = document.querySelector('#steps');
  const hint = document.querySelector('#hint');
  const ask = document.querySelector('#ask');
  let shown;

  const player = new Player(document.querySelector('#stage'), ids[0], {
    button: document.querySelector('#play'),
    hands: true,
    onChange({state, step, ready}) {
      hint.classList.toggle('on', ready);
      [...steps.children].forEach((item, i) => {
        item.classList.toggle('seen', i < step || state === 'done');
        if (i === step) item.firstChild.setAttribute('aria-current', 'step');
        else item.firstChild.removeAttribute('aria-current');
      });
    }
  });

  const tabs = goals.map((goal, i) => {
    const tab = element('button');
    const icon = new Image(96, 64);
    icon.src = 'assets/stage/' + goal.id + '.webp';
    icon.alt = '';
    tab.type = 'button';
    tab.append(icon, goal[lang]);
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

  function listTasks() {
    const matches = filter.value.trim() ? findTasks(filter.value, ids) : goalOf(shown).tasks;
    tasks.replaceChildren(...matches.map(slug => {
      const link = element('a');
      link.href = address(slug);
      link.dataset.example = slug;
      if (slug === shown) link.setAttribute('aria-current', 'true');
      link.append(element('span', examples[slug].task[lang]), element('code', '/' + slug));
      return link;
    }));
    if (!matches.length) tasks.append(element('p', t('Sin resultados. Prueba «video» o «plan».', 'No results. Try “video” or “plan”.')));
    // On a phone the tasks sit in a row that scrolls sideways.
    const current = tasks.querySelector('[aria-current]');
    if (current) tasks.scrollLeft = current.offsetLeft - tasks.offsetLeft - 16;
  }
  filter.addEventListener('input', listTasks);
  filter.addEventListener('keydown', event => {
    if (event.key === 'Enter') tasks.querySelector('a')?.click();
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      tasks.querySelector('a')?.focus();
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target.closest('input:not([type=checkbox]), select, textarea')) return;
    event.preventDefault();
    filter.focus();
    filter.select();
  });

  function openExample(slug) {
    shown = slug;
    const goal = goalOf(slug);
    const example = examples[slug];
    const place = ids.indexOf(slug);
    tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String(goals[i] === goal)));
    document.querySelector('#verb').textContent = goal[lang].toLowerCase() + '.';
    document.querySelector('#title').textContent = example.task[lang];
    document.querySelector('#position').textContent = `${place + 1} ${t('de', 'of')} ${ids.length}`;
    document.querySelector('#previous').href = address(ids.at(place - 1));
    document.querySelector('#next').href = address(ids[(place + 1) % ids.length]);
    ask.querySelector('code').textContent = '/' + slug;
    ask.querySelector('span').textContent = example.ask[lang];
    hint.textContent = example.hint?.[lang] || '';
    steps.replaceChildren(...example.steps[lang].map((caption, i) => {
      const item = element('li');
      const step = element('button', caption);
      step.type = 'button';
      step.addEventListener('click', () => calm.matches ? player.show(i) : player.play(i));
      item.append(step);
      return item;
    }));
    listTasks();
    player.load(slug);
  }
  return {player, openExample};
}
