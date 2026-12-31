const language = document.querySelector('#language');
const gallery = document.querySelector('#ejemplos');
const query = document.querySelector('#query');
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

const address = (slug, place = 'ejemplos') => `?lang=${lang}&example=${slug}#${place}`;

function copyButton(source, label) {
  const button = element('button', label, 'copy-request');
  button.type = 'button';
  Object.assign(button.dataset, {label, done: t('Copiado', 'Copied')});
  button.setAttribute('aria-live', 'polite');
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(source.textContent);
      button.textContent = button.dataset.done;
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
for (const request of document.querySelectorAll('#ask .request')) copyButton(request, t('Copiar', 'Copy'));
for (const message of document.querySelectorAll('#start > :not(:last-child) .said p')) copyButton(message, t('Copiar', 'Copy'));
copyButton(document.querySelector('#instalar pre'), t('Copiar los comandos', 'Copy the commands'));

// What each search box knows about a command: its phrases, other ways to ask for it, its names and the words of its example.
const filler = new Set(('quiero necesito ayudame como puedo un una el la los las de del con para que me crear hacer haz ver algo '
  + 'i want to a an the how can help me make create build see something what this that').split(' '));
const wordsOf = value => normalize(value).split(/[^a-z0-9/-]+/).filter(Boolean), sentence = value => ` ${wordsOf(value).join(' ')} `;
const about = new Map(ids.map(slug => {
  const {task, say, also, steps} = examples[slug], phrases = [task[lang], ...Object.values(commands[slug]).flat()].map(normalize);
  const ways = also[lang].split(', ').map(sentence), name = normalize('/' + slug + ' ' + task[lang]);
  const own = [name, ...phrases, ...ways].join('\n');
  return [slug, {phrases, ways, name, own, text: own + '\n' + normalize([say[lang], ...steps[lang]].join('\n'))}];
}));

// The command whose phrase or name was typed comes first, then the ones that people ask for like that, and then the tasks.
// Without a phrase or a name, the closest ones follow.
function findTasks(value) {
  const typed = normalize(value), said = sentence(value), tokens = wordsOf(value);
  if (!tokens.length) return {found: ids};
  const keywords = tokens.filter(word => !filler.has(word)), words = keywords.length ? keywords : tokens;
  const exact = [], asked = [], byName = [];
  for (const [slug, {phrases, ways, name}] of about) {
    const way = Math.max(0, ...ways.filter(way => said.includes(way)).map(way => way.length));
    if (phrases.some(phrase => typed.includes(phrase)) || words.length === 1 && [slug, '/' + slug].includes(words[0])) exact.push(slug);
    else if (way) asked.push([way, slug]);
    else if (words.every(word => name.includes(word))) byName.push(slug);
  }
  // «No entiendo» asks for one command and «no entiendo este código» for another. The longest one knows best.
  const found = [...exact, ...asked.sort(([a], [b]) => b - a).map(([, slug]) => slug), ...byName];
  return exact.length || byName.length && !asked.length ? {found} : {found: [...new Set([...found, ...closest(words)])].slice(0, 3), near: true};
}

// Said another way, a request still shares some words, or at least how they begin.
// The rarest say the most, and count twice when they name the command.
function closest(words) {
  const scores = new Map(ids.map(slug => [slug, 0]));
  for (const root of new Set(words.filter(word => word.length > 2).map(word => word.slice(0, 5)))) {
    const holders = ids.filter(slug => about.get(slug).text.includes(root)), rare = Math.log(ids.length / holders.length);
    for (const slug of holders) scores.set(slug, scores.get(slug) + rare * (about.get(slug).own.includes(root) ? 2 : 1));
  }
  return ids.filter(slug => scores.get(slug)).sort((a, b) => scores.get(b) - scores.get(a)).slice(0, 3);
}

const {player, openExample, invite} = setupExplorer();

// The first messages. What someone says, the command it opens and the brief that goes to the agent.
function fillTurn(turn, slug, message) {
  const opened = turn.querySelector('a');
  Object.assign(opened, {href: address(slug), textContent: '/' + slug}).dataset.example = slug;
  markPhrases(turn.querySelector('.said p'), message, slug);
}
const [swarm, sample] = document.querySelectorAll('#start .turn:has(a)'), team = swarm.querySelector('ul');
const everyday = document.querySelector('#everyday'), pile = document.querySelector('.pile');
fillTurn(swarm, 'pstack-swarm', swarm.querySelector('.said p').textContent);
// Each phrase has its own turn. They share one place, so nothing below moves when another one comes to the front.
const turns = new Map(['bro', 'ketchup', 'recall', 'interrogate', 'poteto-mode', 'sharpen'].map(slug => {
  const {chat, brief, busy} = examples[slug], turn = sample.cloneNode(true);
  fillTurn(turn, slug, chat[lang]);
  const button = element('button', turn.querySelector('mark').textContent);
  turn.querySelector('.got p').textContent = brief[lang];
  turn.querySelector('[data-busy]').dataset.busy = busy;
  button.type = 'button';
  button.value = slug;
  everyday.append(button);
  return [slug, turn];
}));
sample.replaceWith(...turns.values());
drawIcons();
function pickPhrase(slug) {
  for (const button of everyday.children) {
    button.setAttribute('aria-pressed', String(button.value === slug));
    turns.get(button.value).classList.toggle('on', button.value === slug);
  }
  if (!unseen.has(pile)) convert(turns.get(slug));
}
everyday.addEventListener('click', ({target}) => {
  if (!target.value) return;
  unseen.delete(pile);
  visit(target.value, 'frases');
});

// The first time a step comes into view, it shows what happens to its message.
const unseen = new Set([team, pile]);
const firstLook = new IntersectionObserver(entries => {
  for (const {target, intersectionRatio} of entries) {
    if (intersectionRatio < .8 || !unseen.delete(target)) continue;
    if (target === team) share();
    else convert(pile.querySelector('.on'));
  }
}, {threshold: .8});
for (const part of unseen) firstLook.observe(part);

// One agent steps aside and there are three. Each one takes its part of the work.
function share() {
  if (calm.matches) return;
  const parts = [...team.children], [home, ...places] = parts.map(part => part.firstChild.getBoundingClientRect());
  parts.forEach(({children: [agent, ...words]}, i) => {
    const {left, top} = i ? places[i - 1] : home;
    agent.animate([{translate: `${home.left - left}px ${home.top - top}px`, opacity: i ? 0 : 1}, {opacity: 1, offset: .1}, {translate: '0 0'}],
      {duration: 380 + 220 * i, delay: 250, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'backwards'});
    for (const word of words) word.animate([{opacity: 0}, {opacity: 1}], {duration: 260, delay: 520 + 220 * i, fill: 'backwards'});
  });
}

// The words that nobody has said yet. They are in their place from the start, out of sight, so nothing moves.
const unsaid = window.Highlight ? new Highlight() : new Set();
CSS.highlights?.set('unsaid', unsaid);
// Says a line word by word. Returns when it ends.
function tell(line, ms, every) {
  const texts = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) for (const {0: word, index} of texts.currentNode.data.matchAll(/\S+/g)) {
    const range = document.createRange();
    range.setStart(texts.currentNode, index);
    range.setEnd(texts.currentNode, index + word.length);
    unsaid.add(range);
    setTimeout(() => unsaid.delete(range), ms += every);
  }
  return ms;
}
// You say it. The words that the Playbook knows light up and travel to your agent, and there they become the brief.
function convert(turn) {
  if (calm.matches) return;
  const [said, brief] = turn.querySelectorAll('p'), known = said.querySelectorAll('mark'), command = turn.querySelector('a');
  const lit = tell(said, 0, 75) + 100, sent = lit + 500, there = sent + 520;
  tell(brief, there + 120, 38);
  for (const mark of known) mark.animate([{backgroundSize: '0% 100%', color: 'inherit'}, {backgroundSize: '100% 100%'}],
    {duration: 500, delay: lit, easing: 'ease-out', fill: 'backwards'});
  // A copy of those words makes the trip. They can take two lines, so it leaves from the first one.
  const flyer = element('span', known[0].textContent, 'flyer'), [from] = known[0].getClientRects(), [to, home] = [command, turn].map(el => el.getBoundingClientRect());
  flyer.setAttribute('aria-hidden', 'true');
  flyer.style.cssText = `left: ${from.left - home.left}px; top: ${from.top - home.top}px`;
  turn.querySelector('.flyer')?.remove();
  turn.append(flyer);
  flyer.animate([{opacity: 1, transform: 'none'}, {opacity: 1, offset: .85}, {opacity: 0, transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(.85)`}],
    {duration: 520, delay: sent, easing: 'cubic-bezier(.5, 0, .2, 1)'}).finished.then(() => flyer.remove());
  turn.querySelector('.got b').animate([{opacity: 0}, {opacity: 1}], {duration: 120, delay: there - 80, fill: 'backwards'});
  turn.querySelector('.got [data-busy]').animate([0, -9, 0, -5, 0].map(y => ({translate: `0 ${y}px`})), {duration: 620, delay: there, easing: 'ease-out'});
}

// Every example at once. A card shows how its story ends and plays it under the pointer.
const cards = new Map(ids.map(slug => {
  const card = element('li');
  const thumb = element('div', undefined, 'thumb');
  const stage = element('div', undefined, 'stage');
  const link = element('a', examples[slug].task[lang]);
  const phrases = element('p');
  link.href = address(slug);
  link.dataset.example = slug;
  thumb.inert = true;
  thumb.append(stage);
  phrases.append(...commands[slug][lang].map(phrase => element('q', phrase)));
  card.append(thumb, link, phrases, element('code', '/' + slug));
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

function updateResults() {
  const {found, near} = findTasks(query.value);
  results.replaceChildren(...found.map(slug => cards.get(slug)));
  document.querySelector('#count').textContent = !found.length ? t('Sin resultados. Prueba con otra palabra.', 'No results. Try another word.')
    : near ? t('Lo más parecido', 'Closest matches') : found.length + ' ' + (found.length > 1 ? t('comandos', 'commands') : t('comando', 'command'));
}
query.addEventListener('input', updateResults);
updateResults();

// One agent or several. The same request on both stages, and only its last sentence changes.
document.querySelectorAll('.versus > *').forEach((way, i) => fillTurn(way, rivals[i], way.querySelector('.said p').textContent));
const pair = new Pair(document.querySelector('#varios'), 'varios', {button: document.querySelector('#play-pair')},
  new Player(document.querySelector('#uno'), 'uno', {heard: true}));

// When each one helps. Every case has its own scene.
const duo = new Player(document.querySelector('#duo'), 'separar', {button: document.querySelector('#play-case')});
function pickCase(slug) {
  for (const item of cases.children) {
    const button = item.querySelector('button');
    button.setAttribute('aria-expanded', String(button.value === slug));
    item.querySelector('p').hidden = button.value !== slug;
  }
  duo.load(slug);
}
cases.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (button) visit(button.value, 'flujo');
});

// Links from before every example had an address like the others.
const moved = {ritmo: 'ketchup-video', tocar: 'ketchup-video', reparto: 'pstack-swarm', prueba: 'show-me-your-work',
  casos: 'show-me-your-work', omisiones: 'show-me-your-work', variantes: 'narrate-qa',
  separar: 'separar', arreglar: 'arreglar', esperar: 'esperar'};

const onTable = place => ['', 'ejemplos', 'explorar'].includes(place);

// The address says which example and where: on the table (#ejemplos), among the phrases (#frases) or among the cases (#flujo).
// Written by hand, any words that find a task will do.
function route() {
  const hash = location.hash.slice(1), params = new URLSearchParams(location.search);
  const name = moved[hash] || params.get('example') || '', place = moved[hash] ? '' : hash;
  const isCase = [...cases.querySelectorAll('button')].some(button => button.value === name);
  const slug = isCase ? player.slug : ids.includes(name) ? name : findTasks(name).found[0] || ids[0];
  // A phrase and a case are in other parts of the page. Choosing one leaves the table as it was.
  if (!player.scene || slug !== player.slug && onTable(place)) openExample(slug);
  if (turns.has(slug) && place === 'frases') pickPhrase(slug);
  if (isCase && ['', 'flujo'].includes(place)) pickCase(name);
  params.set('lang', en ? 'es' : 'en');
  params.set('example', isCase ? name : slug);
  language.href = `?${params}#${hash}`;
  // The browser goes to the place too, once the page has loaded. Any other landing would last only until then.
  const target = place || (isCase ? 'flujo' : moved[hash] && 'ejemplos');
  return target && document.getElementById(target);
}

// Copying the address shares the last example chosen, with its agent if there is one, and with sound if it is on.
function write(url, how) {
  for (const [name, value] of Object.entries({sound: band?.on && 'on', agent: casting.tool})) {
    if (value) url.searchParams.set(name, value);
    else url.searchParams.delete(name);
  }
  if (url.href !== location.href) history[how](null, '', url);
  route();
}
// Another example on the table is one more visit, and so is coming to it from somewhere else. The rest stays in place.
function visit(slug, place) {
  const here = place || slug === player.slug && onTable(location.hash.slice(1));
  write(new URL(address(slug, place), location.href), here ? 'replaceState' : 'pushState');
}

document.addEventListener('click', event => {
  if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a[data-example], .browse a');
  if (!link) return;
  event.preventDefault();
  // Ask before the visit. It makes the list of tasks again, and this link may no longer be in the page.
  const inside = gallery.contains(link);
  visit(new URL(link.href).searchParams.get('example'));
  if (inside) return;
  gallery.scrollIntoView();
  gallery.focus({preventScroll: true});
});
window.addEventListener('popstate', () => write(new URL(location.href), 'replaceState'));
pickPhrase('bro');
pickCase('separar');
pair.load('varios');
route()?.scrollIntoView({behavior: 'instant'});
if (band?.on) for (const guest of [pair, duo]) invite(guest);
