// One short story per command. Each scene sets up its actors and returns its steps in order.
const PHONE_TEST = t('Prueba en el teléfono.', 'Test it on a phone.');
const COUNT_TEST = [t('Empieza en    3', 'Start at      3'), t('Marca pan     2', 'Check bread   2'), t('Desmarca pan  3', 'Uncheck bread 3')];

// A row inside a card: pictures at the ends, text in the middle.
function line(...parts) {
  const row = element('div', undefined, 'line');
  row.append(...parts.map(part => typeof part === 'string' ? element('span', part) : part));
  return row;
}

// One agent or several: the same three things on both stages, half drawn until someone makes them.
// Making one takes a turn. Three helpers at once need a single turn, and one helper needs three.
const TURN = 3000;
function threeThings(s) {
  const cards = [['groceries', t('Lista', 'List')], ['books', t('Guía', 'Guide')], ['palette', t('Dibujo', 'Drawing')]]
    .map(([picture, name], i) => s.part(picture, name, {x: 9.5 + 30 * i, y: 22}));
  return {
    ask: () => Promise.all(cards.map(async (card, i) => {
      await s.wait(200 * i);
      await Promise.all([card.pulse(), card.to({o: .5})]);
    })),
    async make(i, helper, x, {way = 'right', late = 0} = {}) {
      const turn = s.wait(TURN);
      if (late) await s.wait(late);
      await helper.walk(x);
      await helper.face(way).work(1500);
      await Promise.all([turn, cards[i].to({o: 1}), cards[i].mark('ok').pulse(), s.verdict(true, {x: 30 + 30 * i, y: 27, w: 9})]);
    }
  };
}

const scenes = {
  'poteto-mode': s => {
    const ask = s.you(t('Quiero una lista de compras que cuente lo que falta.', 'I want a shopping list that counts what’s left.'));
    const list = s.list({x: 56, y: 13});
    const plan = [t('Planificar', 'Plan'), t('Construir', 'Build'), t('Probar', 'Test')]
      .map((name, i) => s.chip(name, {x: 5, y: 32 + i * 7}));
    const green = s.agent('green', {x: 35, y: 67});
    return [
      async () => {
        await ask.show();
        await green.cheer(1);
        green.pose('idle');
      },
      async () => {
        for (const chip of plan) await chip.show('left', 240);
        plan[0].mark('ok');
        await green.walk(47);
        await Promise.all([green.work(1500), list.build()]);
        plan[1].mark('ok');
      },
      async () => {
        await green.press(list.spot(0), () => list.check(0));
        await s.wait(450);
        await green.press(list.spot(0), () => list.check(0, false));
        plan[2].mark('ok');
        await s.verdict(true, {x: 92, y: 17});
      },
      async () => {
        await green.walk(35);
        await green.cheer(3);
      }
    ];
  },

  'make-bot-ui': s => {
    const ask = s.you(t('No quiero escribirle al bot cada vez.', 'I don’t want to type to the bot every time.'), {w: 48});
    const robot = s.prop('robot', {x: 80, y: 63, w: 21, hidden: false});
    const green = s.agent('green', {x: 34, y: 67});
    const box = element('div', undefined, 'panel');
    const draft = element('output');
    const picks = FOOD.slice(0, 3).map(([picture, name]) => {
      const button = element('button');
      button.type = 'button';
      button.append(icon(picture), element('span', name));
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => pick(button));
      box.append(button);
      return button;
    });
    const panel = s.note([box, draft], {title: t('¿Qué compramos?', 'What do we need?'), x: 4, y: 7, w: 60});
    const heard = s.bubble('', {by: robot, x: 67, y: 17, w: 30, tail: 'right'});
    function pick(button, on = button.getAttribute('aria-pressed') !== 'true') {
      button.setAttribute('aria-pressed', String(on));
      const names = picks.filter(item => item.getAttribute('aria-pressed') === 'true').map(item => item.textContent.toLowerCase());
      draft.textContent = names.length ? t('Compra ', 'Buy ') + new Intl.ListFormat(lang).format(names) + '.' : t('Elige un producto.', 'Pick an item.');
      heard.node.lastChild.textContent = draft.textContent;
    }
    pick(picks[0], false);
    return [
      async () => {
        await ask.show();
        await ask.hide('rise');
        await Promise.all([green.work(1100), panel.show('drop')]);
      },
      async () => {
        green.pose('look');
        for (const [x, choice] of [[34, picks[1]], [53, picks[2]]]) {
          await s.wait(500);
          await Promise.all([s.touch(x, 24), pick(choice)]);
        }
      },
      async () => {
        await green.walk(46);
        green.pose('point');
        const cable = s.wire([50, 39], [69, 50], {bend: -.25, tone: 'ok'});
        await cable.draw();
        await cable.send();
        await heard.show();
        await robot.pulse();
        await green.cheer(2);
      }
    ];
  },

  'visual-art-direction': s => {
    const ask = s.you(t('Dos ayudantes revisan una lista de compras.', 'Two helpers check a shopping list.'), {w: 50});
    const picture = new Image();
    picture.src = 'assets/img/compras.webp';
    picture.alt = '';
    const paint = p => { picture.style.clipPath = `inset(0 ${Math.round((1 - p) * 1000) / 10}% 0 0)`; };
    paint(0);
    const canvas = s.note(picture, {kind: 'canvas', x: 34, y: 6, w: 62});
    const style = [t('Acuarela', 'Watercolor'), t('Luz natural', 'Daylight'), t('Madera clara', 'Light wood')]
      .map((name, i) => s.chip(name, {x: 4, y: 9 + i * 8.5}));
    s.prop('palette', {x: 78, y: 66, w: 17, hidden: false});
    const green = s.agent('green', {x: 40, y: 66});
    return [
      async () => {
        await ask.show();
        green.pose('think');
        await s.wait(700);
      },
      async () => {
        await ask.hide('rise');
        await canvas.show('drop');
        green.pose('point');
        for (const chip of style) await chip.show('left', 380);
      },
      async () => {
        s.cue('line', {x: 34, to: 96, ms: 2600});
        await Promise.all([s.tween(2600, paint, curves.both), green.walk(58, 66, 90)]);
        for (const chip of style) chip.mark('ok');
        await green.cheer(2);
      }
    ];
  },

  'automate-me': s => {
    const asks = [0, 1, 2].map(i => s.you(PHONE_TEST, {x: 4 + i * 5, y: 4 + i * 14.6, w: 46}));
    const green = s.agent('green', {x: 74, y: 66, look: 'left'});
    const keep = element('span', t('Guardar', 'Save'), 'button');
    const choice = element('div', undefined, 'choice');
    choice.append(keep, element('span', t('Ahora no', 'Not now')));
    const rule = s.note([t('Antes de entregar, prueba en el teléfono.', 'Before handing over, test on a phone.'), choice],
      {title: t('Regla propuesta', 'Suggested rule'), x: 6, y: 5, w: 47, kind: 'big'});
    const drawer = s.prop('drawer', {x: 32, y: 69, w: 19});
    const label = s.chip(t('Guardada en overrides.md', 'Saved in overrides.md'), {x: 10, y: 43, tone: 'ok'});
    const next = s.you(t('Cambia el color del botón.', 'Change the button color.'), {x: 5, y: 6, w: 42});
    const answer = s.bubble(t('Listo. También lo probé en el teléfono.', 'Done. I tested it on a phone too.'), {by: green, x: 53, y: 14, w: 42, tail: 'right'});
    return [
      async () => {
        for (const ask of asks) await ask.show('pop', 380).then(() => s.wait(260));
        green.pose('think');
      },
      async () => {
        await Promise.all(asks.map(ask => ask.to({x: 7, y: 14, o: 0}, 520)));
        green.pose('point');
        await rule.show();
      },
      async () => {
        await s.touch(18, 33);
        rule.mark('ok');
        await drawer.show('rise');
        await rule.to({x: 10, y: 40, s: .25, o: 0}, 640);
        await Promise.all([drawer.pulse(1.1), label.show()]);
        green.pose('idle');
      },
      async () => {
        await next.show();
        await green.work(1100);
        green.pose('talk');
        await answer.show();
        await s.wait(500);
        await green.cheer(2);
      }
    ];
  },

  'setup-pstack': s => {
    const quick = s.part('watch', t('Tareas cortas', 'Quick tasks'), {x: 5, y: 6, w: 27});
    const hard = s.part('books', t('Revisiones', 'Reviews'), {x: 5, y: 25, w: 27});
    const fast = s.part('gear-small', t('Modelo rápido', 'Fast model'), {x: 67, y: 6, w: 28});
    const deep = s.part('gear', t('Modelo experto', 'Expert model'), {x: 67, y: 25, w: 28});
    const green = s.agent('green', {x: 50, y: 66});
    const drawer = s.prop('drawer', {x: 76, y: 69, w: 20});
    const file = s.chip('models.md', {x: 41, y: 40, tone: 'ok'});
    const cables = [s.wire([32, 14], [66, 14], {tone: 'ok'}), s.wire([32, 33], [66, 33], {tone: 'ok'})];
    return [
      async () => {
        await quick.show('left');
        await hard.show('left');
        green.pose('think');
        await s.wait(400);
      },
      async () => {
        await Promise.all([fast.show('right'), deep.show('right')]);
        green.pose('point');
        for (const cable of cables) {
          await cable.draw();
          await cable.send();
        }
      },
      async () => {
        await drawer.show('rise');
        await file.show();
        green.pose('carry');
        await s.wait(300);
        await file.to({x: 67, y: 58}, 620);
        await drawer.pulse(1.1);
        await green.cheer(2);
      }
    ];
  },

  bro: s => {
    const hard = s.note(t('El contador se deriva del estado de cada elemento.', 'The count is derived from each item’s state.'), {x: 6, y: 7, w: 44, kind: 'big'});
    const list = s.list({x: 56, y: 13});
    const amber = s.person({x: 17, y: 65});
    const green = s.agent('green', {x: 45, y: 68, look: 'left'});
    const plain = s.bubble(t('Cuenta los que no has marcado.', 'Count the ones you haven’t checked.'), {by: green, x: 10, y: 11, w: 39, tail: 'right'});
    const idea = s.prop('bulb', {x: 17, y: 39, w: 9, flat: true});
    return [
      async () => {
        list.show('drop');
        await hard.show('drop');
        amber.pose('shrug');
        await s.wait(600);
      },
      async () => {
        green.pose('talk');
        await hard.hide('rise');
        await plain.show();
        amber.pose('think');
        await s.wait(900);
      },
      async () => {
        await green.press(list.spot(0), () => list.check(0));
        green.face('left').pose('point');
        await idea.show();
        await amber.cheer(2);
      }
    ];
  },

  how: s => {
    const list = s.list({x: 56, y: 13, done: [0]});
    const ask = s.you(t('¿Cómo sabe que faltan dos?', 'How does it know two are left?'), {w: 45});
    const code = s.code([t('faltan = lista', 'left = list'), t('  .filter(sinMarcar)', '  .filter(unchecked)'), '  .length'], {x: 5, y: 7, w: 45, title: t('compras.html', 'groceries.html')});
    const green = s.agent('green', {x: 26, y: 67});
    const sum = element('div', undefined, 'sum');
    const math = s.note(sum, {x: 5, y: 10, w: 47});
    const cable = s.wire([56, 34], [44, 22], {bend: -.2, tone: 'ok'});
    list.changed = () => {
      const bought = 3 - list.left;
      sum.replaceChildren(...[[3, 'total'], ['−'], [bought, t('llevo', 'bought')], ['='], [list.left, t('faltan', 'left')]].map(([value, name]) => {
        const cell = element('span', String(value));
        if (name) cell.append(element('small', name));
        return cell;
      }));
    };
    list.changed();
    return [
      async () => {
        list.show('drop');
        await ask.show();
        green.pose('think');
        await s.wait(600);
      },
      async () => {
        await ask.hide('rise');
        await code.show();
        green.pose('look');
        await cable.draw();
        await cable.send();
        for (const i of [0, 1, 2]) {
          code.tone(i, 'ok');
          await s.wait(420);
          if (i < 2) code.tone(i);
        }
      },
      async () => {
        await Promise.all([code.hide('rise'), cable.hide()]);
        await math.show();
        green.pose('point');
        await s.wait(500);
        await green.cheer(1);
      }
    ];
  },

  why: s => {
    const list = s.list({x: 56, y: 13, done: [0]});
    const ask = s.you(t('Ya compré el pan. ¿Por qué sigue ahí?', 'I bought the bread. Why is it still there?'), {w: 47});
    const notes = [
      [t('Lunes', 'Monday'), t('Lo comprado se ocultaba.', 'Bought items were hidden.')],
      [t('Martes', 'Tuesday'), t('Un toque por error hizo desaparecer el pan.', 'A stray tap made the bread vanish.')],
      [t('Miércoles', 'Wednesday'), t('Quedó a la vista, tachado.', 'It stays in view, crossed out.')]
    ].map(([title, text], i) => s.note(text, {title, x: 4 + i * 32, y: 9, w: 28}));
    const cables = [s.wire([32, 17], [35.5, 17]), s.wire([64, 17], [67.5, 17])];
    const green = s.agent('green', {x: 20, y: 66});
    return [
      async () => {
        list.show('drop');
        await ask.show();
        green.pose('shrug');
        await s.wait(700);
      },
      async () => {
        await Promise.all([ask.hide('rise'), list.hide('right')]);
        for (const [i, note] of notes.entries()) {
          await Promise.all([note.show('drop'), i && green.walk(20 + i * 30, 66, 24)]);
          green.pose('look');
          if (cables[i]) await cables[i].draw(260);
        }
        await s.wait(300);
        await green.walk(46);
        green.pose('look');
        notes[1].mark('ok');
      },
      async () => {
        await Promise.all([notes[0].hide('left'), notes[2].hide('right'), ...cables.map(cable => cable.hide())]);
        await Promise.all([notes[1].to({x: 14}, 420), list.show('right')]);
        await green.press(list.spot(0), () => list.check(0, false));
        await green.walk(36);
        await green.cheer(2);
      }
    ];
  },

  teach: s => {
    const stored = s.list({compact: true, title: t('Guardar un número', 'Store a number'), x: 5, y: 7, w: 42, done: [0]});
    const counted = s.list({compact: true, title: t('Contar cada vez', 'Count every time'), x: 53, y: 7, w: 42, done: [0]});
    const green = s.agent('green', {x: 40, y: 67});
    const amber = s.person({x: 76, y: 67, look: 'left'});
    const lesson = s.bubble(t('Un solo dato no se contradice.', 'One source can’t contradict itself.'), {by: green, x: 3, y: 43, w: 35.5, tail: 'right'});
    s.prop('books', {x: 90, y: 69, w: 13, hidden: false});
    return [
      async () => {
        await stored.show('left');
        await counted.show('right');
        green.pose('point');
        await s.wait(500);
      },
      async () => {
        await green.press(stored.spot(0), () => stored.check(0, false, {value: 2, tone: 'bad'}));
        await green.press(counted.spot(0), () => counted.check(0, false));
        amber.pose('think');
      },
      async () => {
        stored.mark('bad');
        await s.verdict(false, {x: 44, y: 13});
        counted.mark('ok');
        await s.verdict(true, {x: 92, y: 13});
        green.pose('talk');
        await lesson.show();
        await amber.cheer(2);
      }
    ];
  },

  atlas: s => {
    const green = s.agent('green', {x: 14, y: 68});
    const spots = [[3.5, 6], [28, 13], [52.5, 6], [77, 13]];
    const files = [t('tocar()', 'tap()'), t('marcar()', 'check()'), t('contar()', 'count()'), t('dibujar()', 'draw()')]
      .map((name, i) => s.code([name], {x: spots[i][0] - 1.3, y: 24 + (i % 2) * 5, w: 22.4}));
    const parts = [['on', t('Casilla', 'Checkbox')], ['clip', t('Lista', 'List')], ['coin', t('Contador', 'Counter')], ['bulb', t('Pantalla', 'Screen')]]
      .map(([picture, name], i) => s.part(picture, name, {x: spots[i][0], y: spots[i][1], w: 19.5}));
    const cables = [0, 1, 2].map(i => s.wire([spots[i][0] + 19.8, spots[i][1] + 8], [spots[i + 1][0] - .8, spots[i + 1][1] + 8], {tone: 'ok'}));
    const tags = spots.map(([x, y]) => s.chip(t('✓ prueba', '✓ test'), {x: x + 1.5, y: y + 17.5, tone: 'ok'}));
    return [
      async () => {
        for (const [i, file] of files.entries()) {
          if (i) await green.walk(14 + i * 23.5, 68, 20);
          green.pose('look');
          await file.show('rise', 380);
        }
      },
      async () => {
        await Promise.all(files.map((file, i) => file.to({y: spots[i][1] + 5, o: 0}, 480)));
        await Promise.all(parts.map(part => part.show()));
        for (const cable of cables) await cable.draw(320);
        green.pose('point');
        await green.walk(50);
      },
      async () => {
        for (const [i, tag] of tags.entries()) {
          await tag.show('pop', 300);
          if (cables[i]) await cables[i].send(360);
        }
        await green.cheer(2);
      }
    ];
  },

  reframe: s => {
    const ask = s.you(t('Ese botón que se prende y se apaga.', 'That button that goes on and off.'), {w: 46});
    const green = s.agent('green', {x: 34, y: 70});
    const button = s.prop('off', {x: 65, y: 63, w: 27, hidden: false});
    const name = s.note(t('Conmutador', 'Toggle'), {title: t('En inglés, toggle', 'Also called a switch'), kind: 'name', x: 47, y: 24, w: 48});
    const better = s.you(t('Pon un conmutador en cada producto.', 'Put a toggle on every item.'), {w: 46});
    const rows = FOOD.slice(0, 3).map(([picture, text], i) => line(icon(picture), text, icon(i ? 'off' : 'on')));
    const list = s.note(rows, {x: 56, y: 9, w: 38, kind: 'rows'});
    return [
      async () => {
        await ask.show();
        for (const on of [1, 0]) await green.press([59, 55], () => button.flick(on));
      },
      async () => {
        green.pose('talk');
        await name.show();
        await s.wait(700);
      },
      async () => {
        await Promise.all([ask.hide('rise'), name.hide('rise'), button.hide('drop')]);
        await better.show();
        await Promise.all([green.work(1100), list.show('drop')]);
        await green.cheer(2);
      }
    ];
  },

  'poteto-help': s => {
    const amber = s.person({x: 21, y: 67});
    const green = s.agent('green', {x: 50, y: 68, look: 'left'});
    const sign = s.prop('sign', {x: 80, y: 67, w: 27, hidden: false});
    const cloud = [['/how', 6, 8], ['/why', 24, 5], ['/tdd', 44, 9], ['/arena', 63, 5], ['/bro', 84, 10], ['/recall', 10, 19], ['/ketchup-video', 37, 21], ['/atlas', 77, 22]]
      .map(([name, x, y]) => s.chip(name, {x, y}));
    const right = cloud[6];
    const ask = s.you(t('Quiero un video y no sé cómo pedirlo.', 'I’d like a video and I’m not sure how to ask.'), {w: 43});
    const purpose = s.note(t('Crear un video con los avances', 'Create a video progress report'), {title: '/ketchup-video', kind: 'big', x: 51, y: 9, w: 44});
    return [
      async () => {
        for (const chip of cloud) await chip.show('pop', 150);
        amber.pose('shrug');
        await s.wait(700);
      },
      async () => {
        await Promise.all(cloud.filter(chip => chip !== right).map(chip => chip.hide('rise')).concat(right.hide('fade')));
        await ask.show();
        amber.pose('talk');
        await s.wait(600);
      },
      async () => {
        amber.pose('idle');
        green.face('right').pose('point');
        await sign.shake();
        await purpose.show();
        purpose.mark('ok');
        await s.celebrate([amber, green]);
      }
    ];
  },

  'figure-it-out': s => {
    const big = s.prop('block-red', {x: 62, y: 66, w: 40, hidden: false});
    const whole = s.tag(big, t('Lista de compras', 'Shopping list'));
    const green = s.agent('green', {x: 15, y: 67});
    const colors = ['block-green', 'block-amber', 'block-red'];
    const names = [t('1 Mostrar', '1 Show'), t('2 Contar', '2 Count'), t('3 Deshacer', '3 Undo')];
    const blocks = colors.map((color, i) => s.prop(color, {x: 37 + 23 * i, y: 69 - 7 * i, w: 23}));
    const labels = blocks.map((block, i) => s.tag(block, names[i]));
    const flag = s.prop('flag', {x: 92, y: 36.5, w: 14, flat: true, on: [blocks[2], .3], z: 50});
    return [
      async () => {
        await whole.show();
        green.pose('oops');
        await s.wait(800);
      },
      async () => {
        await green.walk(26);
        await Promise.all([green.work(1000), big.shake(900)]);
        await Promise.all([big.hide('pop', 260), whole.hide('pop', 260)]);
        await Promise.all([green.walk(15), ...blocks.map((block, i) => s.wait(i * 120).then(() => block.show('drop')))]);
        for (const label of labels) await label.show('pop', 240);
      },
      async () => {
        await flag.show('drop');
        for (const [i, block] of blocks.entries()) {
          await green.leap(block, i < 2 ? 0 : -.2);
          await labels[i].mark('ok').pulse();
        }
        await green.cheer(2);
      }
    ];
  },

  'pstack-swarm': s => {
    const ask = s.you(t('Necesito la lista y una guía para usarla.', 'I need the list and a guide for it.'), {x: 28, y: 4, w: 45});
    const red = s.agent('red', {x: 17, y: 66});
    const green = s.agent('green', {x: 50, y: 68});
    const amber = s.agent('amber', {x: 83, y: 66, look: 'left'});
    const names = [s.chip(t('Lista', 'List'), {x: 14, y: 33}), s.chip(t('Guía', 'Guide'), {x: 74, y: 33})];
    const app = s.note(line(...FOOD.slice(0, 3).map(([picture]) => icon(picture))), {title: t('Lista', 'List'), x: 5, y: 13, w: 31});
    const guide = s.note([t('1. Búscalo.', '1. Find it.'), t('2. Márcalo.', '2. Check it off.')], {title: t('Guía', 'Guide'), x: 64, y: 13, w: 31});
    const clock = s.prop('watch', {x: 50, y: 31, w: 17, flat: true});
    const report = s.note([line('✓', t('Lista', 'List')), line('✓', t('Guía', 'Guide')), line('✓', t('Probadas juntas', 'Tested together'))], {title: t('Informe', 'Report'), kind: 'big', x: 29, y: 5, w: 42});
    return [
      async () => {
        await ask.show();
        green.pose('point');
        await names[1].show('left');
        green.face('left');
        await names[0].show('right');
      },
      async () => {
        green.face('right').pose('idle');
        await Promise.all([ask.hide('rise'), ...names.map(name => name.hide('rise'))]);
        await clock.show();
        await Promise.all([red.work(1900), amber.work(1900, .5), app.show('rise', 1700), guide.show('rise', 1700), clock.shake(1900)]);
      },
      async () => {
        await clock.hide();
        await Promise.all([app.to({x: 11}), guide.to({x: 58}), red.walk(22), amber.walk(78)]);
        amber.face('left');
        green.pose('look');
        await s.wait(600);
        app.mark('ok');
        guide.mark('ok');
        await s.verdict(true, {x: 50, y: 29});
      },
      async () => {
        await Promise.all([app.to({x: 34, o: 0}), guide.to({x: 34, o: 0}), ...s.seals.map(seal => seal.hide())]);
        await report.show();
        await s.celebrate([red, green, amber]);
      }
    ];
  },

  statechart: s => {
    const needed = s.part('bread', t('Pendiente', 'Needed'), {x: 5, y: 7, w: 24});
    const bought = s.part('ok', t('Comprado', 'Bought'), {x: 71, y: 7, w: 24});
    const gone = s.part('no', t('Borrado', 'Deleted'), {x: 38, y: 27, w: 24});
    const cables = {
      check: s.wire([30, 11.5], [70, 11.5], {bend: -.06}), undo: s.wire([70, 18], [30, 18], {bend: -.06}),
      remove: s.wire([82, 25], [63, 36], {bend: -.2}), back: s.wire([37, 36], [18, 25], {bend: -.2, tone: 'ok'})
    };
    const names = [s.chip(t('comprar', 'buy'), {x: 41.5, y: 4}), s.chip(t('deshacer', 'undo'), {x: 41, y: 17.5}), s.chip(t('recuperar', 'restore'), {x: 7, y: 34, tone: 'ok'})];
    const green = s.agent('green', {x: 24, y: 69, h: 21});
    return [
      async () => {
        await needed.show('left');
        await cables.check.draw();
        await Promise.all([bought.show('right'), names[0].show()]);
        await cables.undo.draw();
        await names[1].show();
        await cables.remove.draw();
        await gone.show();
        green.pose('point');
      },
      async () => {
        green.pose('look');
        needed.mark('hot');
        for (const [cable, from, to] of [['check', needed, bought], ['undo', bought, needed], ['check', needed, bought], ['remove', bought, gone]]) {
          await cables[cable].send(560);
          from.mark('');
          to.mark('hot');
          await s.wait(140);
        }
        gone.mark('bad');
        green.pose('oops');
        await gone.shake();
      },
      async () => {
        await green.work(800);
        await cables.back.draw();
        await names[2].show();
        await cables.back.send();
        for (const part of [needed, bought, gone]) part.mark('ok');
        await green.cheer(2);
      }
    ];
  },

  architect: s => {
    const ask = s.you(t('Separa lo que veo, lo que cambia y lo que cuenta.', 'Separate what I see, what changes and what counts.'), {w: 55});
    const whole = s.prop('block-amber', {x: 57, y: 66, w: 38, hidden: false});
    const name = s.tag(whole, t('Todo junto', 'All in one'));
    const green = s.agent('green', {x: 21, y: 67});
    const parts = [['block-green', t('Pantalla', 'Screen'), 37.5], ['block-amber', t('Lista', 'List'), 61.5], ['block-red', t('Contador', 'Counter'), 85.5]]
      .map(([picture, text, x]) => {
        const block = s.prop(picture, {x, y: 64, w: 21});
        return {block, name: s.tag(block, text)};
      });
    const cables = [s.wire([37.5, 43], [60.5, 43], {bend: -.4, tone: 'ok'}), s.wire([62.5, 43], [85.5, 43], {bend: -.4, tone: 'ok'})];
    const passes = [s.chip(t('toque', 'tap'), {x: 43.5, y: 27}), s.chip(t('productos', 'items'), {x: 65, y: 27})];
    const fresh = s.prop('block-green', {x: 85.5, y: 64, w: 21, z: 65});
    return [
      async () => {
        await ask.show();
        await name.show();
        await Promise.all([green.work(900), whole.shake(800)]);
        await Promise.all([whole.hide('pop', 240), name.hide('pop', 240), green.walk(16.5)]);
        await Promise.all(parts.map(({block}) => block.show('pop')));
        for (const part of parts) await part.name.show('pop', 220);
      },
      async () => {
        green.face('right').pose('point');
        for (const [i, cable] of cables.entries()) {
          await cable.draw();
          await passes[i].show();
          await cable.send();
        }
      },
      async () => {
        parts[2].name.hide('rise');
        await parts[2].block.hide('rise');
        await fresh.show('drop');
        await parts[2].name.mark('ok').show();
        for (const cable of cables) await cable.send(420);
        await green.cheer(2);
      }
    ];
  },

  'in-your-own-words': s => {
    const ask = s.you(t('Quiero marcar lo comprado y ver qué me falta.', 'I want to check off purchases and see what’s left.'), {w: 47});
    const green = s.agent('green', {x: 40, y: 67});
    const echo = s.bubble(t('Marcas el pan y el contador baja a 2. ¿Es eso?', 'You check bread and the count drops to 2. Right?'), {by: green, x: 48, y: 25, w: 48, tail: 'left'});
    const yes = s.you(t('Sí.', 'Yes.'), {x: 4, y: 30, w: 15});
    const doubt = s.bubble(t('¿Lo oculto o lo tacho?', 'Hide it or cross it out?'), {by: green, x: 23, y: 28, w: 43, tail: 'right'});
    const hide = s.note([line(icon('milk'), t('Leche', 'Milk')), line(icon('apples'), t('Manzanas', 'Apples'))], {title: t('Ocultar', 'Hide'), kind: 'rows', x: 4, y: 5, w: 33});
    const strike = s.note([line(icon('bread'), element('s', t('Pan', 'Bread'))), line(icon('milk'), t('Leche', 'Milk'))], {title: t('Tachar', 'Cross out'), kind: 'rows', x: 63, y: 5, w: 33});
    return [
      async () => {
        await ask.show();
        green.pose('think');
        await s.wait(600);
      },
      async () => {
        green.pose('talk');
        await echo.show();
        await s.wait(900);
        await yes.show();
      },
      async () => {
        await Promise.all([ask, echo, yes].map(bubble => bubble.hide('rise')));
        await hide.show('left');
        await strike.show('right');
        await green.walk(50);
        green.pose('shrug');
        await doubt.show();
      }
    ];
  },

  'blast-radius': s => {
    const ask = s.you(t('¿Y si borro el pan al comprarlo?', 'What if I delete bread once it’s bought?'), {w: 45});
    const bread = s.prop('bread', {x: 50, y: 63, w: 19, hidden: false});
    const green = s.agent('green', {x: 17, y: 67});
    const parts = [['clip', t('Lista', 'List')], ['coin', t('Contador', 'Counter')], ['gear', t('Deshacer', 'Undo')]]
      .map(([icon, name], i) => s.part(icon, name, {x: 6 + i * 32, y: 5, w: 25}));
    const cables = [s.wire([44, 52], [18, 22], {bend: .1}), s.wire([50, 51], [50, 22]), s.wire([56, 52], [82, 22], {bend: -.1})];
    const results = [t('Sale el pan', 'Bread is gone'), t('Quedan 2', '2 left'), t('Ya no se puede', 'No longer works')]
      .map((text, i) => s.chip(text, {x: [7.5, 41, 66.5][i], y: 25, tone: i < 2 ? 'ok' : 'bad'}));
    return [
      async () => {
        await ask.show();
        green.pose('think');
        await bread.pulse(1.1);
        await s.wait(500);
      },
      async () => {
        await ask.hide('rise');
        green.pose('look');
        await Promise.all([bread.shake(), s.touch(50, 57)]);
        await Promise.all(cables.map(cable => cable.draw(600)));
        await Promise.all(parts.map(part => part.show()));
      },
      async () => {
        for (const [i, cable] of cables.entries()) {
          await cable.send(420);
          cable.mark(i < 2 ? 'ok' : 'bad');
          parts[i].mark(i < 2 ? 'ok' : 'bad');
          await results[i].show();
        }
        green.pose('oops');
        await parts[2].shake();
      }
    ];
  },

  tdd: s => {
    const list = s.list({x: 56, y: 13});
    const check = s.code([t('Marcar pan    → 2', 'Check bread   → 2'), t('Desmarcar pan → 3', 'Uncheck bread → 3')], {x: 5, y: 9, w: 38, title: t('Prueba', 'Test')});
    const green = s.agent('green', {x: 20, y: 66});
    const bug = s.prop('bug', {x: 88, y: 69, w: 14});
    return [
      async () => {
        list.show('drop');
        const lines = check.lines.map(row => row.textContent);
        for (const row of check.lines) row.textContent = '';
        await check.show();
        green.pose('write');
        for (const [i, text] of lines.entries()) await check.type(i, text, 700);
      },
      async () => {
        await green.press(list.spot(0), () => list.check(0));
        check.tone(0, 'ok');
        await s.wait(300);
        await green.press(list.spot(0), () => list.check(0, false, {value: 1, tone: 'bad'}));
        check.tone(1, 'bad');
        bug.show('rise');
        green.pose('oops');
        await s.wait(700);
      },
      async () => {
        await green.walk(74, 70);
        await Promise.all([green.work(1200), bug.shake(900)]);
        await bug.hide('right', 500);
        list.recount();
        await green.walk(46, 66);
      },
      async () => {
        check.tone(1);
        await green.press(list.spot(0), () => list.check(0));
        await green.press(list.spot(0), () => list.check(0, false));
        check.tone(1, 'ok');
        await s.verdict(true, {x: 44, y: 15});
        await green.walk(36);
        await green.cheer(2);
      }
    ];
  },

  interrogate: s => {
    const list = s.list({x: 30, y: 8});
    const red = s.agent('red', {x: 14, y: 69, h: 21});
    const green = s.agent('green', {x: 51, y: 72, h: 21});
    const amber = s.agent('amber', {x: 85, y: 70, h: 21, look: 'left'});
    const bug = s.prop('bug', {x: 68.5, y: 71, w: 13});
    const doubt = s.bubble(t('Se ve lenta', 'It looks slow'), {by: amber, who: t('Sin prueba', 'No proof'), x: 72, y: 7, w: 25, tail: 'right'});
    const proof = s.note(t('Dos toques seguidos y dice 1', 'Two quick taps and it says 1'), {title: t('3 de 3 veces', '3 out of 3 times'), x: 72, y: 13, w: 25});
    return [
      async () => {
        await list.show('drop');
        green.pose('look');
        amber.pose('look');
        await red.walk(22, 69);
        await s.wait(500);
      },
      async () => {
        amber.pose('talk');
        await doubt.show();
        await red.press(list.spot(0), () => list.check(0));
        await red.press(list.spot(0), () => list.check(0, false, {value: 1, tone: 'bad'}));
        await bug.show('rise');
        green.pose('oops');
      },
      async () => {
        for (let i = 0; i < 2; i++) {
          await red.press(list.spot(0), () => list.check(0, true, {value: 2}));
          await red.press(list.spot(0), () => list.check(0, false, {value: 1, tone: 'bad'}));
        }
        await proof.show('right');
        proof.mark('bad');
        amber.pose('shrug');
        await doubt.hide('drop');
        green.pose('point');
        await red.hop(2);
      }
    ];
  },

  'show-me-your-work': s => {
    const green = s.agent('green', {x: 16, y: 67});
    const ways = [[t('Solo lo del video', 'Just the video'), 2], [t('Producto por producto', 'Item by item'), 6]].map(([title, found], i) => {
      const bugs = element('div', undefined, 'bugs');
      bugs.append(...Array.from({length: 6}, () => icon('bug')));
      return Object.assign(s.note([bugs], {title, x: 5 + i * 47, y: 7, w: 43}), {bugs: [...bugs.children], found, count: s.chip(t(`${found} de 6`, `${found} of 6`), {x: 19 + i * 47, y: 26, tone: found === 6 ? 'ok' : 'bad'})});
    });
    const log = s.note([[t('Decisión', 'Decision'), t('Probar cada producto', 'Test every item')], [t('Resultado', 'Result'), t('6 de 6 fallos', '6 of 6 bugs')], [t('Evidencia', 'Evidence'), 'prueba_compras.py']]
      .map(([name, value]) => { const row = line(value); row.prepend(element('b', name)); return row; }), {title: 'decisions.tsv', kind: 'log', x: 32, y: 8, w: 63});
    const stamp = s.prop('stamp', {x: 82, y: 66, w: 16});
    return [
      async () => {
        for (const way of ways) await way.show('drop');
        green.pose('look');
        for (const way of ways) {
          for (const bug of way.bugs.slice(0, way.found)) {
            way.cue('pop');
            await s.tween(170, p => { bug.style.opacity = Math.round(100 * (.28 + .72 * p)) / 100; });
          }
          await way.count.show();
        }
      },
      async () => {
        await Promise.all(ways.flatMap(way => [way.hide('rise'), way.count.hide('rise')]));
        green.pose('write');
        await log.show('drop');
        for (const row of log.node.querySelectorAll('.line')) {
          s.cue('line', {x: 45, to: 80, ms: 400});
          await s.tween(500, p => { row.style.opacity = Math.round(100 * p) / 100; });
        }
      },
      async () => {
        await stamp.show('drop');
        await Promise.all([s.verdict(true, {x: 92, y: 15}), stamp.pulse(1.1)]);
        log.mark('ok');
        await green.cheer(2);
      }
    ];
  },

  'benchmark-checklist': s => {
    const green = s.agent('green', {x: 50, y: 68});
    const watches = [18, 82].map(x => s.prop('watch', {x, y: 66, w: 18, hidden: false}));
    const cup = s.prop('trophy', {x: 32, y: 66, w: 14});
    const runs = [['A', '8 s', 3], ['B', '10 s', 5]].map(([name, time, n], i) => {
      const load = line(...FOOD.slice(0, n).map(([picture]) => icon(picture)));
      load.style.opacity = 0;
      return Object.assign(s.note([element('strong', time), load], {title: t('Versión ', 'Version ') + name, kind: 'run', x: 5 + i * 48, y: 6, w: 42}), {load});
    });
    const verdict = s.chip(t('No se pueden comparar', 'They can’t be compared'), {x: 29, y: 34, tone: 'bad'});
    return [
      async () => {
        await Promise.all([...runs.map(run => run.show('drop')), ...watches.map(watch => watch.shake(900))]);
        await cup.show('drop');
        green.pose('think');
      },
      async () => {
        green.pose('look');
        await Promise.all(runs.map(run => s.tween(600, p => { run.load.style.opacity = Math.round(100 * p) / 100; })));
        await s.wait(300);
        green.pose('shrug');
        await Promise.all([verdict.show(), cup.hide('drop')]);
      },
      async () => {
        await verdict.hide('rise');
        const time = runs[1].node.querySelector('strong');
        for (const extra of [...runs[1].load.children].slice(3)) {
          runs[1].cue('pop');
          await s.tween(240, p => { extra.style.opacity = Math.round(100 * (1 - p)) / 100; });
        }
        await Promise.all([green.work(1200), watches[1].shake(1200)]);
        time.textContent = '6 s';
        runs[1].mark('ok');
        cup.x = 68;
        await cup.show('drop');
        await green.cheer(2);
      }
    ];
  },

  'create-verification-skill': s => {
    const list = s.list({x: 57, y: 13});
    const amber = s.person({x: 47, y: 67});
    const green = s.agent('green', {x: 14, y: 67});
    const recipe = s.code(COUNT_TEST, {x: 5, y: 7, w: 41, title: t('Receta', 'Recipe')});
    const versions = [1, 2, 3].map((n, i) => s.chip(t('Versión ', 'Version ') + n, {x: 6, y: 34 + i * 7.4}));
    return [
      async () => {
        await list.show('drop');
        await amber.press(list.spot(0), () => list.check(0));
        await amber.press(list.spot(0), () => list.check(0, false));
        await amber.press(list.spot(0), () => list.check(0));
        await amber.press(list.spot(0), () => list.check(0, false));
        amber.pose('oops');
      },
      async () => {
        green.pose('write');
        const lines = recipe.lines.map(row => row.textContent);
        for (const row of recipe.lines) row.textContent = '';
        await recipe.show();
        for (const [i, text] of lines.entries()) await recipe.type(i, text, 480);
      },
      async () => {
        amber.pose('cheer');
        await amber.hop(1);
        await amber.walk(30, 71);
        await Promise.all([amber.hide('left', 500), green.walk(47)]);
        for (const [i, version] of versions.entries()) {
          const broken = i === 2;
          await version.show('left', 240);
          await green.press(list.spot(0), () => list.check(0));
          await green.press(list.spot(0), () => list.check(0, false, broken ? {value: 1, tone: 'bad'} : {}));
          version.node.textContent += broken ? ' ✗' : ' ✓';
          version.mark(broken ? 'bad' : 'ok');
        }
        recipe.tone(2, 'bad');
        green.pose('oops');
      }
    ];
  },

  'maintain-verification-skill': s => {
    const list = s.list({x: 63, y: 11, w: 35.5});
    const phone = new Actor(s, element('div', undefined, 'phone'), {x: 59, y: 4, w: 34, z: 3, hidden: false});
    const green = s.agent('green', {x: 40, y: 68});
    const recipe = s.code([t('Computador  1280', 'Computer    1280'), t('Teléfono     390', 'Phone        390')], {x: 5, y: 8, w: 42, title: t('Prueba', 'Test')});
    recipe.lines[1].style.opacity = 0;
    const passed = s.chip(t('Todo pasa', 'All good'), {x: 6, y: 30, tone: 'ok'});
    const caught = s.chip(t('Se corta en el teléfono', 'Cut off on the phone'), {x: 6, y: 30, tone: 'bad'});
    phone.node.append(list.node);
    list.x = 2;
    list.y = 9;
    list.draw();
    return [
      async () => {
        await list.show('fade');
        green.pose('look');
        await s.wait(700);
        green.pose('oops');
      },
      async () => {
        green.pose('shrug');
        await recipe.show();
        recipe.tone(0, 'ok');
        await passed.show();
      },
      async () => {
        await passed.hide();
        green.pose('write');
        await s.tween(500, p => { recipe.lines[1].style.opacity = Math.round(100 * p) / 100; });
        recipe.tone(1, 'bad');
        await caught.show();
        await s.wait(500);
        await green.work(900);
        await list.to({x: -2.15, s: .84}, 400);
        recipe.tone(1, 'ok');
        await caught.hide();
        await passed.show();
        await green.cheer(2);
      }
    ];
  },

  'create-formal-verification-skill': s => {
    const green = s.agent('green', {x: 12, y: 71, h: 21});
    const rule = s.note(t('0 ≤ faltan ≤ 3', '0 ≤ left ≤ 3'), {kind: 'math', x: 31, y: 5, w: 38});
    const cases = Array.from({length: 8}, (_, n) => {
      const bought = [0, 1, 2].map(i => Boolean(n & 1 << i));
      const row = line(...bought.map((on, i) => { const food = icon(FOOD[i][0]); food.style.opacity = on ? .25 : 1; return food; }), element('em', String(bought.filter(on => !on).length)));
      return s.note(row, {kind: 'combo', x: 4.5 + n % 4 * 23.2, y: 21 + Math.floor(n / 4) * 12.5, w: 21.6});
    });
    const total = s.chip(t('8 de 8', '8 of 8'), {x: 73, y: 8, tone: 'ok'});
    return [
      async () => {
        green.pose('write');
        await rule.show('drop');
        await s.wait(500);
      },
      async () => {
        for (const card of cases) await card.show('pop', 150);
        green.pose('look');
        for (const card of cases) {
          card.mark('ok').notice();
          await s.wait(260);
        }
      },
      async () => {
        rule.mark('ok');
        await total.show();
        await green.walk(30, 71);
        await green.cheer(3);
      }
    ];
  },

  'maintain-formal-verification-skill': s => {
    const list = s.list({x: 57, y: 10});
    const green = s.agent('green', {x: 30, y: 67});
    const old = s.note(t('faltan ≤ 3', 'left ≤ 3'), {title: t('Regla', 'Rule'), kind: 'math', x: 6, y: 11, w: 42});
    const fresh = s.note(t('faltan ≤ productos', 'left ≤ items'), {title: t('Regla', 'Rule'), kind: 'math', x: 4, y: 11, w: 49});
    return [
      async () => {
        await list.show('drop');
        await old.show();
        old.mark('ok');
        green.pose('point');
        await s.wait(500);
      },
      async () => {
        const row = list.add(3);
        list.recount(4, 'bad');
        await list.enter(row, 420);
        old.mark('bad');
        green.pose('oops');
        await old.shake();
      },
      async () => {
        await green.work(900);
        await old.hide('rise');
        await fresh.show();
        fresh.mark('ok');
        list.recount();
        await s.verdict(true, {x: 49, y: 15});
        await green.cheer(2);
      }
    ];
  },

  sharpen: s => {
    const ask = s.you(t('Hazme una lista fácil de usar.', 'Make me an easy list.'), {w: 43});
    const green = s.agent('green', {x: 22, y: 67});
    const gaps = [[t('¿Qué pasa al tocar?', 'What does a tap do?'), 54, 9], [t('¿Qué número se ve?', 'Which number shows?'), 57, 19], [t('¿Se puede deshacer?', 'Can it be undone?'), 52, 29]]
      .map(([text, x, y]) => s.chip(text, {x, y}));
    const better = s.note([
      line('✓', t('Al marcar el pan, táchalo.', 'Checking crosses it out.')),
      line('✓', t('El contador baja de 3 a 2.', 'The count drops to 2.')),
      line('✓', t('Al desmarcar, vuelve a 3.', 'Unchecking brings back 3.'))
    ], {title: t('Pedido nuevo', 'New request'), kind: 'rows', x: 39, y: 6, w: 57});
    return [
      async () => {
        await ask.show();
        green.pose('shrug');
        await s.wait(700);
      },
      async () => {
        green.pose('think');
        for (const gap of gaps) {
          await gap.show('pop', 340);
          await s.wait(260);
        }
      },
      async () => {
        green.pose('write');
        await Promise.all([ask.hide('rise'), ...gaps.map(gap => gap.to({x: 44, o: 0}, 420))]);
        await better.show();
        better.mark('ok');
        await s.wait(600);
        await green.cheer(2);
      }
    ];
  },

  unslop: s => {
    const words = t('En~este~momento hay~un~total~de dos artículos pendientes de~adquisición.', 'There~are~currently a~total~of two items remaining to~be~purchased.').split(' ')
      .map(text => element('span', text.replaceAll('~', ' ')));
    const spare = [0, 1, 5].map(i => words[i]).filter(Boolean);
    const text = element('p');
    for (const word of words) text.append(word, ' ');
    const notice = s.note([text], {title: t('Aviso', 'Notice'), kind: 'big words', x: 17, y: 5, w: 66});
    const short = s.note(t('Te faltan dos productos.', 'Two items left.'), {title: t('Aviso', 'Notice'), kind: 'name', x: 17, y: 11, w: 66});
    const green = s.agent('green', {x: 20, y: 67});
    return [
      async () => {
        await notice.show('drop');
        green.pose('oops');
        await s.wait(900);
      },
      async () => {
        await green.walk(32);
        for (const [i, word] of spare.entries()) {
          await green.work(420);
          word.classList.add('spare');
          notice.cue('slide', {to: 50 + 30 * (i - 1), far: 34, ms: 620});
          await s.tween(620, p => {
            word.style.translate = `${Math.round((i - 1) * p * 600) / 100}cqw ${Math.round(p * p * 3400) / 100}cqw`;
            word.style.rotate = `${Math.round((i % 2 ? 14 : -10) * p)}deg`;
            word.style.opacity = Math.round((1 - p ** 4) * 100) / 100;
          }, curves.line);
        }
      },
      async () => {
        await notice.hide('pop', 240);
        await short.show();
        short.mark('ok');
        await green.cheer(2);
      }
    ];
  },

  correct: s => {
    const green = s.agent('green', {x: 24, y: 67});
    const bug = s.prop('bug', {x: 60, y: 68, w: 16});
    const again = t([['1.ª vez', 21], ['2.ª vez', 41], ['3.ª vez', 61]], [['1st time', 19], ['2nd time', 38.7], ['3rd time', 60]])
      .map(([text, x]) => s.chip(text, {x, y: 11, tone: 'bad'}));
    const code = s.code(['faltan = faltan - 1'], {title: t('compras.html', 'groceries.html'), x: 26, y: 8, w: 48});
    if (en) code.lines[0].textContent = 'left = left - 1';
    const test = s.chip(t('Prueba  3 → 2 → 3', 'Test  3 → 2 → 3'), {x: 35, y: 27, tone: 'ok'});
    return [
      async () => {
        for (const [i, chip] of again.entries()) {
          await Promise.all([bug.show('rise'), chip.show()]);
          await green.walk(48, 67, 16);
          await green.work(420);
          if (i < 2) await bug.hide('right');
        }
        green.pose('oops');
      },
      async () => {
        await Promise.all(again.map(chip => chip.hide('rise')));
        green.pose('look');
        await code.show();
        await s.wait(500);
        code.tone(0, 'bad');
        await bug.to({x: 69, y: 23, s: .5}, 620);
      },
      async () => {
        await green.work(700);
        await bug.hide('rise');
        await code.type(0, t('faltan = contar(lista)', 'left = count(list)'));
        code.tone(0, 'ok');
        await test.show();
        await green.cheer(2);
      }
    ];
  },

  deslop: s => {
    const good = t('pan.comprado', 'bread.bought');
    const code = s.code([`if (${good}) {`, '  return true;', '} else {', '  return false;', '}'], {title: t('¿Compré el pan?', 'Did I buy bread?'), x: 5, y: 6, w: 45});
    const green = s.agent('green', {x: 28, y: 68});
    const results = [t('Marcado', 'Checked'), t('Sin marcar', 'Unchecked')].map((name, i) => line(name, element('em', i ? 'no' : t('sí', 'yes'))));
    const table = s.note(results, {title: t('Resultado', 'Result'), kind: 'rows pairs', x: 58, y: 8, w: 37});
    const same = s.chip(t('Hace lo mismo', 'Does the same'), {x: 64, y: 32, tone: 'ok'});
    return [
      async () => {
        await code.show('drop');
        await table.show('right');
        green.pose('oops');
        await s.wait(700);
      },
      async () => {
        await green.work(500);
        for (const i of [4, 3, 2, 1]) await code.drop(i, 300);
        await code.type(0, `return ${good};`, 700);
        code.tone(0, 'ok');
      },
      async () => {
        await green.walk(47);
        green.pose('look');
        for (const row of results) {
          row.dataset.tone = 'ok';
          await s.wait(420);
        }
        await same.show();
        await green.cheer(2);
      }
    ];
  },

  'typescript-best-practices': s => {
    const code = s.code([t('comprado: any', 'bought: any')], {title: t('Tipo del campo', 'Type of the field'), x: 5, y: 7, w: 42});
    const green = s.agent('green', {x: 24, y: 67});
    const crate = s.prop('crate', {x: 71, y: 68, w: 28, hidden: false});
    const values = [t('sí', 'yes'), 'no', t('«mañana»', '“tomorrow”')].map((text, i) => s.chip(text, {x: 60 + i * 9, y: 14, z: 60}));
    const drop = (chip, x) => chip.show('drop', 260).then(() => chip.to({x, y: 49, o: 0}, 460));
    return [
      async () => {
        await code.show('drop');
        for (const [i, chip] of values.entries()) await drop(chip, [68, 68, 62][i]);
        code.tone(0, 'bad');
        green.pose('oops');
      },
      async () => {
        await green.work(700);
        await code.type(0, t('comprado: boolean', 'bought: boolean'));
        code.tone(0, 'ok');
        green.pose('point');
      },
      async () => {
        Object.assign(values[0], {x: 60, y: 14});
        await drop(values[0], 68);
        Object.assign(values[2], {x: 62, y: 14});
        await values[2].show('drop');
        await values[2].to({y: 36}, 300);
        values[2].mark('bad');
        await Promise.all([values[2].to({y: 21}, 420, curves.back), crate.shake()]);
        await s.verdict(false, {x: 91, y: 31, w: 11});
        await green.cheer(1);
      }
    ];
  },

  'no-comments': s => {
    const lines = [t('// Marca el pan', '// Check bread'), t('pan.comprado = true;', 'bread.bought = true;'), '', t('// Permite deshacer', '// Allows undo'), t('tachar(pan);', 'crossOut(bread);')];
    const code = s.code(lines, {title: t('compras.html', 'groceries.html'), x: 5, y: 7, w: 47});
    const green = s.agent('green', {x: 24, y: 68});
    const notes = [s.chip(t('Repite la línea', 'Repeats the line'), {x: 56, y: 11.5, tone: 'bad'}), s.chip(t('Explica por qué', 'Explains why'), {x: 56, y: 21.5, tone: 'ok'})];
    return [
      async () => {
        await code.show('drop');
        green.pose('look');
        await s.wait(400);
        code.tone(0, 'bad');
        await notes[0].show('right');
      },
      async () => {
        await green.work(600);
        await Promise.all([code.drop(0, 460), notes[0].hide('drop')]);
      },
      async () => {
        code.tone(3, 'ok');
        await notes[1].show('right');
        await green.cheer(2);
      }
    ];
  },

  'no-prose': s => {
    const rule = s.note(t('Todos los productos tienen nombre.', 'Every item has a name.'), {title: t('Regla escrita', 'Written rule'), kind: 'big', x: 5, y: 6, w: 45});
    const check = s.code([t('para cada producto', 'for every item'), t('  exige nombre', '  require a name')], {title: t('Prueba', 'Test'), x: 5, y: 8, w: 45});
    const list = s.list({x: 57, y: 13});
    const name = list.rows[1].querySelector('span');
    const green = s.agent('green', {x: 26, y: 67});
    const alarm = s.chip(t('Falta un nombre', 'A name is missing'), {x: 6, y: 29, tone: 'bad'});
    return [
      async () => {
        await rule.show('drop');
        await list.show('drop');
        await s.wait(800);
        name.textContent = '';
        await rule.to({o: .5}, 600);
        green.pose('shrug');
      },
      async () => {
        await rule.hide('rise');
        green.pose('write');
        await check.show();
        await s.wait(500);
      },
      async () => {
        await green.walk(40);
        check.tone(1, 'bad');
        list.rows[1].classList.add('missing');
        await Promise.all([alarm.show(), list.shake()]);
        green.pose('oops');
        await s.wait(700);
        await green.work(500);
        await s.type(name, FOOD[1][1], 380);
        list.rows[1].classList.remove('missing');
        check.tone(1, 'ok');
        alarm.mark('ok').node.textContent = t('Nombre completo', 'Name filled in');
        await alarm.pulse();
        await green.cheer(1);
      }
    ];
  },

  reflect: s => {
    const list = s.list({x: 57, y: 13});
    const green = s.agent('green', {x: 28, y: 67});
    const steps = [t('Marcar  ✓', 'Check  ✓'), t('Contar  ✓', 'Count  ✓'), t('Deshacer  sin probar', 'Undo  not tested')].map((text, i) => s.chip(text, {x: 6, y: 8 + i * 8.4, tone: i < 2 ? 'ok' : 'bad'}));
    const rule = s.note(t('Si se puede deshacer, prueba también deshacer.', 'If it can be undone, test the undo too.'), {title: t('Para la próxima vez', 'For next time'), kind: 'big', x: 5, y: 7, w: 47});
    const books = s.prop('books', {x: 52, y: 70, w: 17});
    return [
      async () => {
        await list.show('drop');
        await green.walk(47);
        await green.press(list.spot(0), () => list.check(0));
        await green.walk(28);
        await green.cheer(1);
      },
      async () => {
        green.pose('think');
        for (const step of steps) {
          await step.show('left', 360);
          await s.wait(200);
        }
        await steps[2].shake();
      },
      async () => {
        await Promise.all(steps.map(step => step.hide('left')));
        green.pose('write');
        await rule.show();
        await books.show('drop');
        rule.mark('ok');
        await s.wait(300);
        await green.cheer(2);
      }
    ];
  },

  'ketchup-video': s => {
    const ask = s.you(t('Hazme un video de lo que ya funciona.', 'Make me a video of what works so far.'), {w: 44});
    // The film takes the place of what the camera sees.
    const shot = {x: 10, y: 2, w: 80};
    const list = s.list({x: 31, y: 4.9, s: .8});
    const green = s.agent('green', {x: 37, y: 70, h: 21});
    const clapper = s.prop('clapper', {x: 16, y: 71, w: 17, hidden: false});
    const frame = new Actor(s, element('div', undefined, 'viewfinder'), {...shot, z: 70});
    frame.node.append(element('b', 'REC'));
    const film = element('video');
    // Its narrator speaks louder than the helpers.
    Object.assign(film, {playsInline: true, preload: 'metadata', volume: .6, src: `assets/media/compras${en ? '.en' : ''}.mp4`, poster: `assets/media/compras${en ? '.en' : ''}.webp`});
    film.setAttribute('aria-label', t('Resumen narrado de la lista de compras, con subtítulos', 'Narrated recap of the shopping list, with captions'));
    const screen = s.note([film], {kind: 'film', ...shot, z: 80});
    return [
      async () => {
        await ask.show();
        await green.cheer(1);
        green.pose('idle');
      },
      async () => {
        await ask.hide('rise');
        await list.show('drop');
        await clapper.pulse(1.2);
        await frame.show('fade');
        await s.tween(1000, p => frame.node.classList.toggle('off', Math.floor(p * 3) === 1), curves.line);
      },
      async () => {
        await Promise.all([
          s.watch(film),
          screen.show('fade').then(() => list.hide('fade', 0)),
          green.walk(82, 74).then(() => green.face('left'))
        ]);
        await frame.hide();
        green.pose('point');
      }
    ];
  },

  'narrate-qa': s => {
    const ask = s.you(t('Muéstrame tres formas de marcar el pan.', 'Show me three ways to check off bread.'), {w: 50});
    const green = s.agent('green', {x: 20, y: 68});
    const cup = s.prop('trophy', {x: 50, y: 66, w: 15});
    let on = false;
    const cards = [['A', t('Casilla', 'Checkbox'), 'box'], ['B', t('Tachado', 'Cross out'), 'strike'], ['C', t('Interruptor', 'Switch'), 'switch']].map(([letter, name, look], i) => {
      const button = element('button', undefined, 'try ' + look);
      button.type = 'button';
      button.append(icon('bread'), element('span', FOOD[0][1]), look === 'switch' ? element('i', undefined, 'knob') : '');
      button.addEventListener('click', () => set(!on));
      return Object.assign(s.note([button], {title: letter + '. ' + name, x: 3 + i * 32, y: 8, w: 30}), {button});
    });
    function set(value) {
      on = value;
      for (const {button} of cards) button.setAttribute('aria-pressed', String(on));
    }
    set(false);
    return [
      async () => {
        await ask.show();
        await ask.hide('rise');
        for (const card of cards) await card.show('drop', 340);
      },
      async () => {
        green.pose('look');
        for (const x of [16, 48, 80]) {
          await s.wait(600);
          await Promise.all([s.touch(x, 22), set(!on)]);
        }
      },
      async () => {
        green.face('left');
        cards[1].mark('ok');
        await cup.show('drop');
        await green.cheer(2);
      }
    ];
  },

  ketchup: s => {
    const amber = s.person({x: 9, y: 67});
    const green = s.agent('green', {x: 78, y: 67, look: 'left'});
    const ask = s.you(t('¿Cómo va la lista?', 'How’s the list going?'), {by: amber, w: 36});
    const items = [[t('Marcar', 'Check'), 0], [t('Contar', 'Count'), 0], [t('Deshacer', 'Undo'), 0], [t('Guardar para mañana', 'Save for tomorrow'), 1], [t('Usarla sin internet', 'Use it offline'), 1]];
    const loose = [[48, 6], [70, 11], [47, 17], [58, 24], [62, 31.5]];
    const chips = items.map(([text], i) => s.chip(text, {x: loose[i][0], y: loose[i][1]}));
    const done = s.note(items.slice(0, 3).map(([text]) => line('✓', text)), {title: t('Listo', 'Done'), kind: 'rows', x: 5, y: 6, w: 38});
    const left = s.note(items.slice(3).map(([text]) => line(text)), {title: t('Falta', 'To do'), kind: 'rows', x: 50, y: 6, w: 45});
    const choice = s.bubble(t('¿Se guarda en el teléfono o en tu cuenta?', 'Save it on the phone or in your account?'), {by: green, who: t('Tú decides', 'Your call'), x: 50, y: 31, w: 45});
    return [
      async () => {
        await amber.walk(19);
        amber.pose('talk');
        await ask.show();
        await Promise.all(chips.map((chip, i) => s.wait(i * 110).then(() => chip.show('drop'))));
        amber.pose('oops');
        await s.wait(300);
      },
      async () => {
        await ask.hide('rise');
        green.pose('point');
        await Promise.all(chips.map((chip, i) => chip.to({x: i < 3 ? 10 : 55, y: 12 + (i % 3) * 6, o: 0}, 620)));
        await done.show();
        done.mark('ok');
        await left.show();
        amber.pose('idle');
      },
      async () => {
        await green.walk(37);
        green.face('right').pose('talk');
        await choice.show();
        amber.pose('think');
      }
    ];
  },

  arena: s => {
    const tones = ['green', 'red', 'amber'];
    const helpers = tones.map((tone, i) => s.agent(tone, {x: 17 + i * 30.5, y: 66}));
    const milk = () => line(icon('milk'), t('Leche', 'Milk'));
    const cards = [
      [t('Oculta', 'Hides it'), milk(), line(icon('apples'), t('Manzanas', 'Apples'))],
      [t('Tacha', 'Crosses out'), line(icon('bread'), element('s', t('Pan', 'Bread'))), milk()],
      [t('Cuenta', 'Counts'), milk(), line(t('Faltan', 'Left'), element('em', '2'))]
    ].map(([title, ...rows], i) => s.note(rows, {title: 'ABC'[i] + '. ' + title, kind: 'rows pairs', x: 3.5 + i * 32, y: 9, w: 29}));
    const cup = s.prop('trophy', {x: 50, y: 41.5, w: 9.5, flat: true, z: 90});
    const best = s.note([line(icon('bread'), element('s', t('Pan', 'Bread'))), milk(), line(t('Faltan', 'Left'), element('em', '2'))], {title: t('B más el contador de C', 'B plus C’s counter'), kind: 'rows pairs', x: 29, y: 5, w: 42});
    return [
      async () => {
        await Promise.all(helpers.map((helper, i) => Promise.all([helper.work(1300, i / 3), cards[i].show('drop', 1200)])));
      },
      async () => {
        for (const helper of helpers) helper.pose('point');
        for (const card of cards) await card.pulse(1.05, 420);
        for (const helper of helpers) helper.pose('idle');
        cards[1].mark('ok');
        await cup.show('drop');
        await helpers[1].cheer(1);
      },
      async () => {
        await Promise.all([cup.hide(), cards[0].hide('drop')]);
        await Promise.all([cards[1].to({y: 5, o: 0}, 420), cards[2].to({x: 40, y: 5, o: 0}, 420)]);
        await best.show();
        best.mark('ok');
        await s.celebrate(helpers);
      }
    ];
  },

  'technical-writing': s => {
    const list = s.list({x: 57, y: 13});
    const amber = s.person({x: 44, y: 68, name: t('Alguien nuevo', 'Someone new')});
    const green = s.agent('green', {x: 16, y: 65});
    const doubt = s.bubble(t('¿Qué hago con esto?', 'What do I do with this?'), {by: amber, x: 14, y: 22, w: 37, tail: 'right'});
    const guide = s.note([t('Busca el producto.', 'Find the item.'), t('Toca su nombre.', 'Tap its name.'), t('Tócalo de nuevo si te equivocas.', 'Tap again if you slip.')].map((text, i) => line(element('b', String(i + 1)), text)), {title: t('Guía', 'Guide'), kind: 'rows guide', x: 4, y: 5, w: 47});
    const point = n => guide.node.querySelectorAll('.line').forEach((row, i) => row.toggleAttribute('data-tone', i === n) || i === n && row.setAttribute('data-tone', 'ok'));
    return [
      async () => {
        await list.show('drop');
        amber.pose('shrug');
        await doubt.show();
        await s.wait(700);
      },
      async () => {
        await doubt.hide('rise');
        green.pose('write');
        const rows = [...guide.node.querySelectorAll('.line')];
        for (const row of rows) row.style.opacity = 0;
        await guide.show('drop');
        for (const row of rows) {
          s.cue('line', {x: 12, to: 44, ms: 340});
          await s.tween(420, p => { row.style.opacity = Math.round(100 * p) / 100; });
        }
      },
      async () => {
        green.pose('idle');
        point(0);
        await s.wait(500);
        point(1);
        await amber.press(list.spot(0), () => list.check(0));
        await s.wait(300);
        point(-1);
        await amber.walk(41);
        await s.celebrate([amber, green]);
      }
    ];
  },

  recall: s => {
    const night = new Actor(s, element('div', undefined, 'night'), {w: 100, z: 98});
    const day = s.chip(t('Ayer', 'Yesterday'), {x: 5, y: 5, z: 99, tone: 'hot'});
    const list = s.list({x: 57, y: 13, items: [0, 1]});
    const green = s.agent('green', {x: 38, y: 67, h: 21});
    const clues = [[t('Nota', 'Note'), t('Falta agregar manzanas.', 'Apples still to add.')], [t('Cambio', 'Change'), t('Ya se puede marcar.', 'Checking works.')], [t('Decisión', 'Decision'), t('Tachar, no ocultar.', 'Cross out, don’t hide.')]]
      .map(([title, text], i) => s.note(text, {title, kind: 'slip', x: 4, y: 12.2 + i * 11.8, w: 48}));
    return [
      async () => {
        await Promise.all([list.show('drop'), day.show()]);
        await green.work(700);
        await night.to({o: 1}, 700);
        await green.walk(14);
        green.pose('blink');
        await s.wait(500);
      },
      async () => {
        day.node.textContent = t('Hoy', 'Today');
        day.mark('ok');
        await night.to({o: 0}, 700);
        await green.walk(51, 70);
        green.face('left').pose('look');
        for (const clue of clues) await clue.show('left', 420);
      },
      async () => {
        clues[0].mark('ok');
        await green.work(700);
        const row = list.add(2);
        list.recount();
        await list.enter(row, 420);
        await list.pulse(1.04);
        await green.walk(36, 73);
        await green.cheer(2);
      }
    ];
  },

  // The same request, done by one helper or by three. Both stories start and end together.
  uno: s => {
    const things = threeThings(s), green = s.agent('green', {x: 46, y: 67});
    return [
      () => things.ask(),
      async () => {
        for (let i = 0; i < 3; i++) await things.make(i, green, 16 + 30 * i);
        await green.cheer(2);
      }
    ];
  },

  varios: s => {
    const things = threeThings(s), team = ['red', 'green', 'amber'].map((tone, i) => s.agent(tone, {x: 18 + 26 * i, y: 67}));
    return [
      () => things.ask(),
      async () => {
        // The one who works alone needs three turns, and both end at the same time.
        const rest = s.wait(3 * TURN - 200);
        // They finish half a second apart, and their hammers never fall together. The button of the stage has the corner to itself.
        await Promise.all(team.map((helper, i) => things.make(i, helper, [17, 45, 72][i], {way: i < 2 ? 'right' : 'left', late: 500 * i})));
        await s.celebrate(team);
        for (const helper of team) helper.pose('idle');
        await rest;
        await s.celebrate(team);
      }
    ];
  },

  separar: s => {
    const red = s.agent('red', {x: 28, y: 66});
    const amber = s.agent('amber', {x: 72, y: 66, look: 'left'});
    const app = s.note(line(...FOOD.slice(0, 3).map(([picture]) => icon(picture))), {title: t('compras.html', 'groceries.html'), x: 5, y: 13, w: 31});
    const guide = s.note([t('1. Búscalo.', '1. Find it.'), t('2. Márcalo.', '2. Check it off.')], {title: t('GUIA.md', 'GUIDE.md'), x: 64, y: 13, w: 31});
    const clock = s.prop('watch', {x: 50, y: 33, w: 19, flat: true});
    return [
      async () => {
        await clock.show();
        await Promise.all([red.work(2600), amber.work(2600, .5), app.show('rise', 2400), guide.show('rise', 2400), clock.shake(2600)]);
      },
      async () => {
        await clock.hide();
        app.mark('ok');
        guide.mark('ok');
        await s.verdict(true, {x: 50, y: 31, w: 16});
        await Promise.all([red.walk(36), amber.walk(64)]);
        amber.face('left');
        await s.celebrate([red, amber], 3);
      }
    ];
  },

  arreglar: s => {
    const list = s.list({x: 56, y: 12});
    const green = s.agent('green', {x: 30, y: 67});
    const bug = s.prop('bug', {x: 75, y: 71, w: 14});
    const steps = [t('Encontrar', 'Find'), t('Corregir', 'Fix'), t('Probar', 'Test')].map((text, i) => s.chip(text, {x: 5, y: 9 + i * 8}));
    list.recount(1, 'bad');
    return [
      async () => {
        await list.show('drop');
        await bug.show('rise');
        for (const step of steps) await step.show('left', 240);
        green.pose('look');
        await s.wait(600);
        steps[0].mark('ok');
      },
      async () => {
        await green.walk(59, 72);
        await green.work(1100);
        await bug.hide('right');
        list.recount();
        steps[1].mark('ok');
        await green.press(list.spot(0), () => list.check(0));
        await green.press(list.spot(0), () => list.check(0, false));
        steps[2].mark('ok');
        await green.walk(34, 67);
        await green.cheer(2);
      }
    ];
  },

  esperar: s => {
    const file = s.note(line(...FOOD.slice(0, 3).map(([picture]) => icon(picture))), {title: t('compras.html', 'groceries.html'), x: 34, y: 8, w: 32});
    const red = s.agent('red', {x: 30, y: 65});
    const amber = s.agent('amber', {x: 72, y: 69, look: 'left'});
    const changes = [s.chip(t('1 Tachar', '1 Cross out'), {x: 5, y: 12}), s.chip(t('2 Contar', '2 Count'), {x: 74, y: 12})];
    return [
      async () => {
        await file.show('drop');
        for (const change of changes) await change.show();
        amber.pose('think');
        await red.walk(46);
        await red.work(1300);
        changes[0].mark('ok');
        await file.pulse(1.05);
      },
      async () => {
        await red.walk(16);
        red.face('right').pose('idle');
        await amber.walk(56);
        await amber.work(1300);
        changes[1].mark('ok');
        file.mark('ok');
        await s.celebrate([red, amber]);
      }
    ];
  }
};
