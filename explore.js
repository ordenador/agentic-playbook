// Keep the examples next to related tasks, including in the native mobile picker.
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

// Each roll holds six camera positions on either side of the high-resolution front view.
function makeTurntable() {
  const stage = document.querySelector('#turntable');
  const hint = document.querySelector('#rotate-hint');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let face = stage.querySelector('img');
  let roll, start, animation, frame = 0;
  function turn(n) {
    frame = n;
    face.style.visibility = n ? 'hidden' : '';
    if (!roll) return;
    roll.hidden = !n;
    const i = n < 0 ? 6 + n : 5 + n;
    roll.style.transform = 'translate(' + -25 * (i % 4) + '%, ' + -100 * Math.floor(i / 4) / 3 + '%)';
  }
  function prepare(direction = 0) {
    cancelAnimationFrame(animation);
    turn(0);
    roll?.remove();
    roll = undefined;
    hint.hidden = true;
    if (reduced.matches || navigator.connection?.saveData) return;
    const sheet = new Image();
    sheet.alt = '';
    sheet.draggable = false;
    sheet.className = 'roll';
    sheet.hidden = true;
    sheet.onload = () => {
      if (sheet !== roll) return;
      stage.append(sheet);
      hint.hidden = false;
      if (!direction) return;
      const begin = performance.now();
      function settle(now) {
        const remaining = Math.max(0, 1 - (now - begin) / 460);
        turn(direction * Math.round(6 * remaining ** 2));
        if (frame) animation = requestAnimationFrame(settle);
      }
      animation = requestAnimationFrame(settle);
    };
    roll = sheet;
    sheet.src = face.getAttribute('src').replace('.webp', '-roll.webp');
  }
  stage.addEventListener('pointerdown', e => {
    if (hint.hidden || !e.isPrimary || e.button !== 0) return;
    cancelAnimationFrame(animation);
    start = {x: e.clientX, frame};
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if (!start || !stage.hasPointerCapture(e.pointerId)) return;
    const delta = Math.round((start.x - e.clientX) * 16 / stage.clientWidth);
    turn(Math.max(-6, Math.min(6, start.frame + delta)));
  });
  stage.addEventListener('lostpointercapture', () => { start = undefined; });
  stage.addEventListener('dblclick', () => turn(0));
  reduced.addEventListener('change', () => prepare());
  prepare();
  return (id, direction) => {
    if (face.getAttribute('src') === 'assets/stage/' + id + '.webp') return;
    start = undefined;
    const next = face.cloneNode();
    next.src = 'assets/stage/' + id + '.webp';
    face.replaceWith(next);
    face = next;
    prepare(direction);
    if (!reduced.matches) {
      stage.animate([
        {transform: 'translateX(' + (direction * 12) + '%) rotate(' + (direction * 5) + 'deg)', opacity: .35},
        {transform: 'none', opacity: 1}
      ], {duration: 390, easing: 'cubic-bezier(.16,1,.3,1)'});
    }
  };
}

function setupExplorer(onChoose) {
  const nav = document.querySelector('#goals');
  const previous = document.querySelector('#back-goal');
  const next = document.querySelector('#next-goal');
  const filter = document.querySelector('#quick-search');
  const links = document.querySelector('#task-links');
  const more = document.querySelector('#more-tasks');
  const stage = makeTurntable();
  let active = 0;
  let expanded = false;
  if (en) {
    nav.setAttribute('aria-label', 'What do you want to do?');
    previous.setAttribute('aria-label', 'Previous category');
    next.setAttribute('aria-label', 'Next category');
    filter.placeholder = 'Search all 40 examples';
    filter.setAttribute('aria-label', filter.placeholder);
  }
  const buttons = goals.map((group, i) => {
    const button = element('button');
    const thumb = new Image();
    thumb.src = 'assets/stage/' + group.id + '.webp';
    thumb.alt = '';
    button.append(thumb, group[lang]);
    button.addEventListener('click', () => choose(i));
    nav.append(button);
    const section = element('optgroup');
    section.label = group[lang];
    for (const slug of group.tasks) section.append(new Option(taskTitle(slug) + '  ·  /' + slug, slug));
    picker.append(section);
    return button;
  });
  function render() {
    const matches = filter.value.trim() ? findTasks(filter.value, ids) : goals[active].tasks;
    links.replaceChildren();
    if (!matches.length) {
      links.append(element('p', en ? 'No results. Try “video” or “plan”.' : 'Sin resultados. Prueba «video» o «plan».'));
    }
    for (const slug of matches.slice(0, expanded ? matches.length : 4)) {
      const link = element('a');
      link.href = anchor(slug);
      link.dataset.example = slug;
      link.append(element('span', taskTitle(slug)), element('code', '/' + slug));
      links.append(link);
    }
    more.hidden = matches.length <= 4;
    more.setAttribute('aria-expanded', String(expanded));
    more.textContent = expanded ? (en ? 'Show less' : 'Ver menos')
      : (en ? 'See all ' + matches.length + ' tasks' : 'Ver las ' + matches.length + ' tareas');
  }
  function choose(i, preview = true) {
    const direction = i < active ? -1 : 1;
    active = (i + goals.length) % goals.length;
    const goal = goals[active];
    filter.value = '';
    expanded = false;
    buttons.forEach((button, j) => button.setAttribute('aria-pressed', String(j === active)));
    document.querySelector('#verb').textContent = goal[lang].toLowerCase() + '.';
    stage(goal.id, direction);
    render();
    if (preview) onChoose(goal.tasks[0]);
  }
  previous.onclick = () => choose(active - 1);
  next.onclick = () => choose(active + 1);
  nav.addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    choose(active + (e.key === 'ArrowLeft' ? -1 : 1));
    buttons[active].focus();
  });
  filter.addEventListener('input', () => { expanded = false; render(); });
  filter.addEventListener('keydown', e => {
    if (e.key === 'Enter') links.querySelector('a')?.click();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      links.querySelector('a')?.focus();
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input, select, textarea, [contenteditable]')) return;
    e.preventDefault();
    filter.focus();
    filter.select();
  });
  more.onclick = () => { expanded = !expanded; render(); };
  choose(0, false);
  return slug => {
    const i = goals.findIndex(group => group.tasks.includes(slug));
    if (i !== active && !filter.value) choose(i, false);
  };
}
