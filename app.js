const query = document.querySelector('#query');
const mode = document.querySelector('#mode');
const results = document.querySelector('#results');
const normalize = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const language = document.querySelector('#language');
const demo = document.querySelector('#tocar');
const instrument = demo.querySelector('iframe');
const video = document.querySelector('#ritmo video');
const preferred = new URLSearchParams(location.search).get('lang');
const en = preferred ? preferred === 'en' : !navigator.language.startsWith('es');
const lang = en ? 'en' : 'es';

if (en) {
  document.documentElement.lang = 'en';
  document.title = 'Agentic Playbook · How I work with coding agents';
  for (const el of document.querySelectorAll('[data-en]')) el.textContent = el.dataset.en;
  language.lang = language.hreflang = 'es';
  language.textContent = 'Español';
  document.querySelector('#article').href = 'docs/ritmo-8.en.html';
  for (const img of document.querySelectorAll('[data-en-alt]')) img.alt = img.dataset.enAlt;
  query.placeholder = 'Try “make a video” or “catch me up”';
  for (const [selector, label] of Object.entries({
    '#method nav': 'My workflow in three steps', '#flujo .choices': 'Choose a scenario',
    '.nav-actions': 'Main navigation', '#ejemplos': 'Examples', '.examples': 'Choose an example',
    '#previous': 'Previous example', '#next': 'Next example',
    '#query': 'Search by phrase or command', '#mode': 'Activation method', '#results': 'Commands and phrases',
    '#ritmo video': 'Narrated Ritmo 8 recap with captions'
  })) document.querySelector(selector).setAttribute('aria-label', label);
  video.poster = 'assets/media/ritmo.en.webp';
  video.src = 'assets/media/ritmo.en.mp4';
  document.querySelector('#ritmo a[download]').href = video.src;
  instrument.title = 'Ritmo 8 · Interactive drum machine';
  instrument.dataset.src += '?lang=en';
  for (const a of document.querySelectorAll('a[href="demo/index.html"]')) a.href = instrument.dataset.src;
}

function copyButton(source, label = en ? 'Copy request' : 'Copiar pedido') {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'copy-request';
  button.textContent = label;
  button.setAttribute('aria-live', 'polite');
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(source.textContent);
      button.textContent = en ? 'Copied' : 'Copiado';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(source);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      button.textContent = en ? 'Selected · copy manually' : 'Seleccionado · copia el texto';
    }
    setTimeout(() => { button.textContent = label; }, 2400);
  });
  return button;
}
for (const p of document.querySelectorAll('.request')) p.after(copyButton(p));

const install = document.querySelector('#instalar pre');
install.after(copyButton(install, en ? 'Copy commands' : 'Copiar comandos'));

// Match everyday requests as well as exact command names and trigger phrases.
const searchWords = value => normalize(value).split(/[^a-z0-9/-]+/).filter(Boolean);
const filler = new Set('quiero necesito como puedo un una el la los las de del con para que i want to a an the how can'.split(' '));

// Both search boxes rank a command or task name above a mention in a sample request.
const catalog = new Map(commands.map(item => [item.command.slice(1), item]));
const shortTasks = {
  'poteto-mode': en ? 'Build a shopping list' : 'Crear una lista de compras',
  'ketchup-video': en ? 'Create a narrated video' : 'Crear un video narrado',
  'make-bot-ui': en ? 'Create a message with buttons' : 'Preparar un mensaje con botones',
  'visual-art-direction': en ? 'Illustrate a scene' : 'Ilustrar una escena'
};
const taskTitle = slug => shortTasks[slug] || examples[slug].task[lang];

function findTasks(value, pool) {
  const tokens = searchWords(value);
  if (!tokens.length) return pool;
  const keywords = tokens.filter(word => !filler.has(word));
  const words = keywords.length ? keywords : tokens;
  const exact = [], byName = [], byExample = [];
  const matches = text => words.every(word => text.includes(word));
  for (const slug of pool) {
    const item = examples[slug];
    const name = normalize(['/' + slug, taskTitle(slug), item.task[lang]].join(' '));
    const prompt = item.panel ? document.querySelector('#' + item.panel + ' .request span').textContent : '';
    const aliases = catalog.get(slug)?.phrases || [];
    if (words.length === 1 && [slug, '/' + slug].includes(words[0])) exact.push(slug);
    else if (matches(name)) byName.push(slug);
    else if (matches(normalize([name, ...aliases, prompt, item[lang]?.[0]].join(' ')))) byExample.push(slug);
  }
  return [...exact, ...byName, ...byExample];
}

function search() {
  results.replaceChildren();
  for (const slug of findTasks(query.value, [...catalog.keys()])) {
    const {command, phrases, auto} = catalog.get(slug);
    if (mode.value && mode.value !== (auto ? 'auto' : 'slash')) continue;
    const example = examples[slug];
    const [prompt, reply] = example[lang];
    const task = example.task[lang];
    const row = document.createElement('li');
    const name = document.createElement('code');
    const detail = document.createElement('details');
    const title = document.createElement('summary');
    const result = document.createElement('p');
    const badge = document.createElement('small');
    name.textContent = command;
    const label = document.createElement('strong');
    label.textContent = task;
    badge.textContent = auto ? (en ? 'Phrase or command' : 'Frase o comando') : (en ? 'Command only' : 'Solo comando');
    title.append(label, name, badge);
    const request = document.createElement('p');
    request.className = 'sample-request';
    request.textContent = command + ' ' + prompt;
    result.textContent = (en ? 'Sample result — ' : 'Resultado de ejemplo — ') + reply;
    detail.append(title, request, copyButton(request), result);
    const link = document.createElement('a');
    link.href = anchor(command.slice(1));
    link.textContent = en ? 'See visual example →' : 'Ver ejemplo visual →';
    detail.append(link);
    if (phrases.length) {
      const aliases = document.createElement('p');
      aliases.className = 'aliases';
      const hint = auto
        ? (en ? 'Spanish phrases you can use if your agent supports them' : 'También puedes decir, si tu agente lo admite')
        : (en ? 'Spanish search terms only' : 'Otras formas de buscarlo');
      aliases.textContent = hint + ' · ' + phrases.join(' · ');
      detail.append(aliases);
    }
    row.append(detail);
    results.append(row);
  }
  results.scrollTop = 0;
  document.querySelector('#count').textContent = results.children.length
    ? results.children.length + (en ? ' of ' : ' de ') + commands.length
    : (en ? 'No results. Try another phrase or filter.' : 'Sin resultados. Prueba otra frase o cambia el filtro.');
}
query.addEventListener('input', search);
mode.addEventListener('change', search);

demo.addEventListener('toggle', () => {
  if (demo.open) {
    video.pause();
    instrument.src = instrument.dataset.src;
  } else {
    instrument.removeAttribute('src');
  }
});

// Three visual treatments share the same eight switches.
const patterns = document.querySelector('#patterns');
const variants = en ? ['Pads', 'Lights', 'Levels'] : ['Botones', 'Luces', 'Niveles'];
for (const [index, name] of variants.entries()) {
  const group = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.textContent = (index + 1) + '. ' + name;
  group.append(legend);
  for (let step = 1; step <= 8; step++) {
    const pad = document.createElement('button');
    pad.type = 'button';
    pad.dataset.step = step;
    pad.ariaPressed = step === 1 || step === 5;
    pad.setAttribute('aria-label', (en ? 'Step ' : 'Paso ') + step);
    if (!index) pad.textContent = step;
    pad.addEventListener('click', () => {
      const active = pad.ariaPressed !== 'true';
      for (const other of patterns.querySelectorAll('[data-step="' + step + '"]')) other.ariaPressed = active;
    });
    group.append(pad);
  }
  patterns.append(group);
}
// Compare different decisions without starting the lab or running any agents.
const choices = document.querySelector('#flujo .choices');
function selectCase(button) {
  for (const option of choices.children) {
    option.setAttribute('aria-pressed', option === button);
    document.getElementById(option.getAttribute('aria-controls')).hidden = option !== button;
  }
}
for (const button of choices.children) {
  button.addEventListener('click', () => selectCase(button));
}
selectCase(choices.querySelector('[aria-pressed=true]'));
choices.hidden = false;

// Explore the recorded omissions without changing the playable instrument.
const omissions = document.querySelector('#omisiones');
const steps = omissions.querySelector('.pasos');
function describeOmission(input) {
  const explanation = input.value === (en ? 'Snare 8' : 'Caja 8')
    ? (en ? 'Both checks caught this bug. The video only changed this pad.' : 'Ambas pruebas detectaron el fallo. Este fue el único botón que cambié en el video.')
    : (en ? 'Only the per-pad test caught this bug. The video left this pad unchanged.' : 'Solo la prueba botón por botón detectó el fallo. En el video, este botón ya estaba en su estado inicial.');
  omissions.querySelector('output').textContent = input.value + '. ' + explanation;
}
for (const track of en ? ['Kick', 'Snare'] : ['Bombo', 'Caja']) {
  const name = document.createElement('strong');
  name.textContent = track;
  steps.append(name);
  for (let step = 1; step <= 8; step++) {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'omision';
    input.value = track + ' ' + step;
    input.setAttribute('aria-label', input.value);
    input.addEventListener('change', () => describeOmission(input));
    label.append(input, String(step));
    steps.append(label);
  }
}
const firstPad = steps.querySelector('input');
firstPad.checked = true;
describeOmission(firstPad);
const cases = document.querySelector('#casos');
cases.hidden = false;

// The four original demonstrations keep their URLs. Other examples share one stage.
const gallery = document.querySelector('#ejemplos');
const picker = document.querySelector('#choose-example');
const sample = document.querySelector('#sample');
const outcome = document.querySelector('#outcome');
const ids = goals.flatMap(group => group.tasks);
function anchor(slug) {
  const panel = examples[slug].panel;
  return panel ? '#' + panel : `?lang=${lang}&example=${slug}#ejemplos`;
}
for (const link of document.querySelectorAll('a[data-example]')) link.href = anchor(link.dataset.example);

const groceries = en ? ['Bread', 'Milk', 'Apples'] : ['Pan', 'Leche', 'Manzanas'];

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

picker.setAttribute('aria-label', en ? 'Choose an example' : 'Elige un ejemplo');
const syncExplorer = setupExplorer(slug => {
  const url = new URL(location.href);
  url.searchParams.set('example', slug);
  url.hash = 'explorar';
  if (url.href !== location.href) history.pushState(null, '', url);
  followLink(false);
});
picker.addEventListener('change', () => {
  visitExample(anchor(picker.value));
  picker.selectedIndex = 0;
});
picker.hidden = gallery.querySelector('.browse').hidden = false;

function shoppingList(view) {
  const list = element('fieldset');
  const legend = view === 'bot' ? (en ? 'What should we buy?' : '¿Qué compramos?')
    : (en ? 'Shopping list' : 'Lista de compras');
  list.append(element('legend', legend));
  const output = element('output');
  const boxes = groceries.map((name, i) => {
    const label = element('label');
    const input = element('input');
    input.type = 'checkbox';
    input.checked = view === 'bot' && i > 0;
    label.append(input, element('span', name));
    list.append(label);
    return input;
  });
  function update() {
    const chosen = groceries.filter((_, i) => boxes[i].checked);
    const left = groceries.length - chosen.length;
    if (view === 'bot') {
      output.textContent = chosen.length
        ? (en ? 'Draft · Please buy ' : 'Borrador · Compra ') + new Intl.ListFormat(lang).format(chosen) + '.'
        : (en ? 'Select at least one item.' : 'Elige al menos un producto.');
    } else if (view === 'count') {
      output.textContent = en ? `3 items − ${chosen.length} bought = ${left} left`
        : `3 productos − ${chosen.length} = ${left} por comprar`;
    } else {
      output.textContent = left ? (en ? `${left} of 3 left` : `Pendientes · ${left} de 3`)
        : (en ? 'All done!' : '¡Compra completa!');
    }
  }
  list.addEventListener('change', update);
  update();
  if (view === 'list') list.querySelector('legend').after(output);
  else list.append(output);
  outcome.append(list);
}

function states() {
  const steps = element('div', undefined, 'states');
  const needed = element('span', en ? 'Needed' : 'Pendiente');
  const bought = element('span', en ? 'Bought' : 'Comprado');
  const direction = element('span');
  const toggle = element('button');
  function draw(done) {
    needed.classList.toggle('active', !done);
    bought.classList.toggle('active', done);
    direction.textContent = done ? '←' : '→';
    toggle.textContent = done ? (en ? 'Undo purchase' : 'Deshacer compra') : (en ? 'Mark bread as bought' : 'Marcar pan comprado');
    toggle.onclick = () => draw(!done);
  }
  draw(false);
  steps.append(needed, direction, bought);
  outcome.append(steps, toggle);
}

function testCounter() {
  const run = element('button', en ? 'Run both tests' : 'Probar las dos versiones');
  const output = element('output');
  const steps = element('div', undefined, 'states');
  steps.append(element('span', en ? 'Start' : 'Inicio'), element('span', en ? 'Check' : 'Marcar'),
    element('span', en ? 'Uncheck' : 'Desmarcar'));
  output.textContent = en ? 'Expected · 3 → 2 → 3' : 'Esperado · 3 → 2 → 3';
  run.onclick = async () => {
    run.disabled = true;
    const items = [false, false, false];
    const old = [3], fixed = [3];
    for (const checked of [true, false]) {
      items[0] = checked;
      old.push(old.at(-1) - 1);
      fixed.push(items.filter(item => !item).length);
    }
    const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (let i = animate ? 0 : 2; i <= 2; i++) {
      if (!run.isConnected) return;
      for (const [j, step] of [...steps.children].entries()) step.classList.toggle('active', i === j);
      output.replaceChildren();
      for (const values of [old, fixed]) {
        const pass = values.join() === '3,2,3';
        const name = pass ? (en ? 'Fixed' : 'Corregida') : 'Original';
        const result = pass ? (en ? 'Pass' : 'Pasa') : (en ? 'Fail' : 'Falla');
        const label = i === 2 ? name + ' · ' + result : name;
        output.append(element('div', label + ' · ' + values.slice(0, i + 1).join(' → '), i === 2 ? (pass ? 'pass' : 'fail') : ''));
      }
      if (i < 2) await new Promise(resolve => setTimeout(resolve, 720));
    }
    run.disabled = false;
    run.textContent = en ? 'Run again' : 'Volver a probar';
  };
  outcome.append(steps, output, run);
}

function combinations() {
  const table = element('table');
  table.createCaption().textContent = en ? '0 ≤ remaining ≤ 3' : '0 ≤ pendientes ≤ 3';
  const header = table.createTHead().insertRow();
  for (const name of [...groceries, en ? 'Left' : 'Faltan']) header.append(element('th', name));
  const body = table.createTBody();
  for (let mask = 0; mask < 8; mask++) {
    const row = body.insertRow();
    let left = 3;
    groceries.forEach((_, i) => {
      const checked = mask & (1 << i);
      if (checked) left--;
      const cell = row.insertCell();
      cell.textContent = checked ? '✓' : '–';
      cell.setAttribute('aria-label', checked ? (en ? 'Bought' : 'Comprado') : (en ? 'Needed' : 'Pendiente'));
    });
    row.insertCell().textContent = left;
  }
  outcome.append(table);
}

function showSample(slug) {
  const example = examples[slug];
  const [prompt, reply, pairs] = example[lang];
  sample.querySelector('h2').textContent = slug === 'poteto-mode'
    ? (en ? 'Build and test a shopping list' : 'Crear y probar una lista de compras')
    : example.task[lang];
  sample.querySelector('code').textContent = '/' + slug;
  sample.querySelector('.request span').textContent = prompt;
  sample.querySelector('#explanation').textContent = reply;
  outcome.replaceChildren();
  outcome.className = example.view;
  switch (example.view) {
    case 'list': case 'count': case 'bot': return shoppingList(example.view);
    case 'state': return states();
    case 'test': return testCounter();
    case 'rule': return combinations();
    case 'art':
      const illustration = document.querySelector('#art-example').content.querySelector('img').cloneNode();
      if (en) illustration.alt = illustration.dataset.enAlt;
      outcome.append(illustration);
      return;
  }
  const rows = element(example.view === 'steps' || example.view === 'flow' ? 'ol' : 'ul');
  for (const [label, value] of pairs) {
    const row = element('li');
    const content = element(example.view === 'code' ? 'code' : 'span', value);
    if (slug === 'figure-it-out') {
      const check = element('label');
      const box = element('input');
      box.type = 'checkbox';
      check.append(box, element('strong', label));
      row.append(check, content);
    } else if (slug === 'arena') {
      const items = element('div');
      for (const name of groceries) {
        if (name === groceries[0] && !rows.children.length) continue;
        items.append(element(name === groceries[0] ? 's' : 'span', name));
      }
      row.append(element('strong', label), items);
    } else if (example.view === 'menu') {
      const link = element('a', label);
      link.href = anchor(value.slice(1));
      row.append(link, content);
    } else {
      row.append(element('strong', label), content);
    }
    rows.append(row);
  }
  outcome.append(rows);
  if (slug === 'atlas') {
    const link = element('a', en ? 'Explore the full map (Spanish) →' : 'Abrir el mapa completo →');
    link.href = 'docs/atlas.html';
    outcome.append(link);
  }
}

function followLink(scroll = true) {
  const hash = location.hash;
  const params = new URLSearchParams(location.search);
  params.set('lang', en ? 'es' : 'en');
  language.href = '?' + params + hash;
  const target = document.getElementById(hash.slice(1));
  if (target?.closest('#method')) document.querySelector('#method').open = true;
  const panelId = target?.closest('#ejemplos > section')?.id;
  const choice = (hash === '#ejemplos' || hash === '#explorar') && params.get('example');
  const slug = ids.includes(choice) ? choice : panelId && ids.find(key => examples[key].panel === panelId);
  if (!slug && gallery.dataset.current) {
    if (target) target.scrollIntoView({behavior: 'instant'});
    return;
  }
  const current = slug || ids[0];
  const panel = examples[current].panel;
  for (const section of gallery.querySelectorAll(':scope > section')) section.hidden = section.id !== (panel || 'sample');
  if (!panel) showSample(current);
  syncExplorer(current);
  gallery.dataset.current = current;
  const i = ids.indexOf(current);
  document.querySelector('#position').textContent = (i + 1) + (en ? ' of ' : ' de ') + ids.length;
  document.querySelector('#previous').href = anchor(ids[(i + ids.length - 1) % ids.length]);
  document.querySelector('#next').href = anchor(ids[(i + 1) % ids.length]);
  if (panel !== 'ritmo') {
    video.pause();
    demo.open = false;
  }
  if (hash === '#tocar') demo.open = true;
  if (hash === '#casos') cases.open = true;
  const destination = slug && hash !== '#explorar' && !target?.closest('details') ? gallery : target;
  if (scroll) destination?.scrollIntoView({behavior: 'instant'});
}
// Keep the search and interactive examples on the page when following a shared link.
function visitExample(href) {
  const url = new URL(href, location.href);
  if (url.hash !== '#ejemplos') url.searchParams.delete('example');
  if (url.href !== location.href) history.pushState(null, '', url);
  followLink();
}

document.addEventListener('click', event => {
  if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('#task-links a, .browse a, .originals a, #results a, #outcome.menu a');
  if (!link) return;
  event.preventDefault();
  visitExample(link.href);
  if (link.closest('#task-links, #results, .originals')) gallery.focus({preventScroll: true});
});
window.addEventListener('popstate', followLink);
followLink();
search();
