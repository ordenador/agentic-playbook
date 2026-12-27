const language = document.querySelector('#language');
const gallery = document.querySelector('#ejemplos');
const query = document.querySelector('#query');
const mode = document.querySelector('#mode');
const results = document.querySelector('#results');
const cases = document.querySelector('#cases');

document.documentElement.lang = lang;
if (en) {
  document.title = 'Agentic Playbook · See what to ask a coding agent';
  for (const el of document.querySelectorAll('[data-en]')) el.textContent = el.dataset.en;
  for (const el of document.querySelectorAll('[data-en-label]')) el.setAttribute('aria-label', el.dataset.enLabel);
  for (const el of document.querySelectorAll('[data-en-placeholder]')) el.placeholder = el.dataset.enPlaceholder;
  for (const el of document.querySelectorAll('[data-en-href]')) el.href = el.dataset.enHref;
  language.lang = language.hreflang = 'es';
  language.textContent = 'Español';
}

const address = slug => `?lang=${lang}&example=${slug}#ejemplos`;

function copyButton(source, label) {
  const button = element('button', label, 'copy-request');
  button.type = 'button';
  button.setAttribute('aria-live', 'polite');
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(source.textContent);
      button.textContent = t('Copiado', 'Copied');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(source);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      button.textContent = t('Seleccionado · copia el texto', 'Selected · copy manually');
    }
    setTimeout(() => { button.textContent = label; }, 2400);
  });
  source.after(button);
}
copyButton(document.querySelector('#ask .request'), t('Copiar', 'Copy'));
copyButton(document.querySelector('#instalar pre'), t('Copiar los comandos', 'Copy the commands'));

// Match everyday requests as well as exact command names and trigger phrases.
const normalize = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const searchWords = value => normalize(value).split(/[^a-z0-9/-]+/).filter(Boolean);
const filler = new Set(('quiero necesito como puedo un una el la los las de del con para que me crear hacer haz ver '
  + 'i want to a an the how can me make create build see').split(' '));
const catalog = new Map(commands.map(item => [item.command.slice(1), item]));

// Both search boxes rank a command or task name above a mention in a sample request.
function findTasks(value, pool) {
  const tokens = searchWords(value);
  if (!tokens.length) return pool;
  const keywords = tokens.filter(word => !filler.has(word));
  const words = keywords.length ? keywords : tokens;
  const exact = [], byName = [], byExample = [];
  const matches = text => words.every(word => text.includes(word));
  for (const slug of pool) {
    const {task, ask, steps} = examples[slug];
    const name = normalize('/' + slug + ' ' + task[lang]);
    const aliases = catalog.get(slug)?.phrases || [];
    if (words.length === 1 && [slug, '/' + slug].includes(words[0])) exact.push(slug);
    else if (matches(name)) byName.push(slug);
    else if (matches(normalize([name, ...aliases, ask[lang], ...steps[lang]].join(' ')))) byExample.push(slug);
  }
  return [...exact, ...byName, ...byExample];
}

const {player, openExample} = setupExplorer();

// Every example at once. A card shows how its story ends and plays it under the pointer.
const cards = new Map(ids.map(slug => {
  const card = element('li');
  const thumb = element('div', undefined, 'thumb');
  const stage = element('div', undefined, 'stage');
  const link = element('a', examples[slug].task[lang]);
  link.href = address(slug);
  link.dataset.example = slug;
  thumb.inert = true;
  thumb.append(stage);
  card.append(thumb, link, element('code', '/' + slug));
  const scene = new Player(stage, slug);
  if (!calm.matches) {
    card.addEventListener('pointerenter', event => event.pointerType === 'mouse' && scene.play());
    card.addEventListener('pointerleave', event => event.pointerType === 'mouse' && scene.show());
    link.addEventListener('focus', () => link.matches(':focus-visible') && scene.play());
    link.addEventListener('blur', () => scene.show());
  }
  return [slug, card];
}));
// A thumbnail is a full-size stage scaled down, so its text wraps the same way.
new ResizeObserver(() => {
  const card = results.firstElementChild;
  if (card) results.style.setProperty('--shrink', card.clientWidth / 640);
}).observe(results);
const kind = slug => !catalog.has(slug) ? 'own' : catalog.get(slug).auto ? 'auto' : 'slash';

function updateResults() {
  const found = findTasks(query.value, ids.filter(slug => !mode.value || kind(slug) === mode.value));
  results.replaceChildren(...found.map(slug => cards.get(slug)));
  document.querySelector('#count').textContent = found.length ? found.length + ' ' + (found.length > 1 ? t('ejemplos', 'examples') : t('ejemplo', 'example'))
    : t('Sin resultados. Prueba con otra palabra.', 'No results. Try another word.');
}
query.addEventListener('input', updateResults);
mode.addEventListener('change', updateResults);
updateResults();

// One agent or two. Every case has its own scene.
const duo = new Player(document.querySelector('#duo'), 'separar', {button: document.querySelector('#play-case')});
function pickCase(slug) {
  for (const item of cases.children) {
    item.querySelector('button').setAttribute('aria-expanded', String(item.id === slug));
    item.querySelector('p').hidden = item.id !== slug;
  }
  duo.load(slug);
}
cases.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (button) pickCase(button.closest('.case').id);
});

// Links shared before the examples moved onto one stage.
const moved = {ritmo: 'ketchup-video', tocar: 'ketchup-video', reparto: 'pstack-swarm', prueba: 'show-me-your-work',
  casos: 'show-me-your-work', omisiones: 'show-me-your-work', variantes: 'narrate-qa'};

function route() {
  const hash = location.hash.slice(1);
  const params = new URLSearchParams(location.search);
  const wanted = moved[hash] || params.get('example');
  const slug = ids.includes(wanted) ? wanted : ids[0];
  if (slug !== player.slug || !player.scene) openExample(slug);
  params.set('lang', en ? 'es' : 'en');
  params.set('example', slug);
  language.href = `?${params}#${hash}`;
  const target = hash ? document.getElementById(hash) : null;
  if (target?.matches('.case')) {
    pickCase(hash);
    return cases;
  }
  return moved[hash] || hash === 'explorar' && params.has('example') ? gallery : target;
}

function visit(slug) {
  const url = new URL(address(slug), location.href);
  if (url.href !== location.href) history.pushState(null, '', url);
  route();
}

document.addEventListener('click', event => {
  if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a[data-example], .browse a');
  if (!link) return;
  event.preventDefault();
  visit(new URL(link.href).searchParams.get('example'));
  if (!gallery.contains(link)) {
    gallery.scrollIntoView();
    gallery.focus({preventScroll: true});
  }
});
window.addEventListener('popstate', route);
pickCase('separar');
const landing = route();
landing?.scrollIntoView({behavior: 'instant'});
