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

const targets = {
  '/ketchup-video': ['#ritmo', en ? 'Watch video' : 'Ver el video'],
  '/tdd': ['#casos', en ? 'Explore 16 bugs' : 'Explorar los 16 fallos'],
  '/show-me-your-work': ['#prueba', en ? 'Compare tests' : 'Comparar las pruebas'],
  '/pstack-swarm': ['#reparto', en ? 'See the plan' : 'Ver el plan']
};

// Match everyday requests as well as exact command names and trigger phrases.
const searchWords = value => normalize(value).split(/[^a-z0-9/-]+/).filter(Boolean);
const filler = new Set('quiero necesito como puedo un una el la los las de del con para que i want to a an the how can'.split(' '));

function search() {
  const tokens = searchWords(query.value);
  const keywords = tokens.filter(word => !filler.has(word));
  const words = keywords.length ? keywords : tokens;
  results.replaceChildren();
  const byName = [];
  const byExample = [];
  for (const {command, phrases, auto} of commands) {
    if (mode.value && mode.value !== (auto ? 'auto' : 'slash')) continue;
    const example = examples[command.slice(1)];
    const [prompt, reply] = example[lang];
    const task = example.task[lang];
    const text = normalize([command, ...phrases, task, prompt].join(' '));
    if (!words.every(word => text.includes(word))) continue;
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
    if (targets[command]) {
      const link = document.createElement('a');
      [link.href, link.textContent] = targets[command];
      detail.append(link);
    }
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
    const matchesName = words.every(word => normalize(command + ' ' + task).includes(word));
    (matchesName ? byName : byExample).push(row);
  }
  results.append(...byName, ...byExample);
  results.scrollTop = 0;
  document.querySelector('#count').textContent = results.children.length
    ? results.children.length + (en ? ' of ' : ' de ') + commands.length
    : (en ? 'No results. Try another phrase or filter.' : 'Sin resultados. Prueba otra frase o cambia el filtro.');
}
query.addEventListener('input', search);
mode.addEventListener('change', search);
search();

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

const links = document.querySelectorAll('.examples a');
function followLink() {
  const hash = location.hash;
  language.href = '?lang=' + (en ? 'es' : 'en') + hash;
  const target = document.getElementById(hash.slice(1));
  const method = document.querySelector('#method');
  if (target && method.contains(target)) method.open = true;
  const selected = target?.closest('#ejemplos > section') || document.querySelector('#ritmo');
  for (const link of links) {
    const panel = document.getElementById(link.hash.slice(1));
    panel.hidden = panel !== selected;
    if (panel.hidden) link.removeAttribute('aria-current');
    else link.setAttribute('aria-current', 'true');
  }
  if (selected.id !== 'ritmo') {
    video.pause();
    demo.open = false;
  }
  if (hash === '#tocar') demo.open = true;
  if (hash === '#casos') cases.open = true;
  if (target) target.scrollIntoView({behavior: 'instant'});
}
window.addEventListener('hashchange', followLink);
followLink();
