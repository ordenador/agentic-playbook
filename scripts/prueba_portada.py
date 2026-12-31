"""Check the home page and its animated examples in Chrome, in both languages."""
from concurrent.futures import ProcessPoolExecutor
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from itertools import product
from pathlib import Path
from threading import Thread
from time import sleep

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]

# Open an example and play it from the start, also when the reader asked for less motion.
PLAY = "slug => { visit(slug); player.play(); }"

# How many letters of a bubble can be read. The ones that nobody has said yet are in their place, but hidden.
SAID = """({lastChild: line}) => line.textContent.length - line.querySelectorAll('[style*=hidden]').length"""

# Watch a scene without waiting for it: the clock advances by hand.
# Returns the texts that leave before anyone can read them, the cards that stretch in plain sight,
# the helpers that walk in place, without their name or half off the stage, the hands that press beside their target, whatever moves without a sound,
# the bubbles that are not written while they are heard and the agents that nobody hears.
WATCH = """async stage => {
  const letters = """ + SAID + """;
  const {player} = document.querySelector(stage), frame = player.stage.getBoundingClientRect();
  const shown = new Map(), widths = new Map(), places = new Map(), marks = new Map(), talks = new Map(), rings = new Set(), faults = new Set();
  // Start the step again, to hear it from its first moment.
  const first = player.step, loud = new Set(), voices = new Set(), turns = new Map(), cues = [];
  player.play(first);
  player.scene.hear = (name, what) => cues.push({name, ...what});
  const middle = el => {
    const box = el.getBoundingClientRect();
    return [(box.left + box.width / 2 - frame.left) / frame.width * 100, (box.top + box.height / 2 - frame.top) / frame.width * 100];
  };
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) > .6;
  for (let n = 0; player.state === 'playing'; n++) {
    if (n > 1200) throw Error('La escena no termina');
    cues.length = 0;
    player.scene.tick(50);
    player.lean(.05);
    for (let i = 0; i < 12; i++) await null;
    const {matrix} = new Camera(player.view?.yaw, player.view?.pitch), hands = [];
    for (const helper of player.scene.helpers) {
      const {mood, x, y, o, name} = helper, place = [mood, x, y].join(), before = places.get(helper);
      if (mood === 'walk' && before === place) faults.add('camina sin avanzar');
      if (name.o !== o || mood === 'walk' && before && Math.abs(name.dx - x) > 1) faults.add('su nombre no lo acompaña');
      places.set(helper, place);
      for (const {shape, matrix: at} of workshop ? helper.parts().parts : []) {
        const hand = [PALM, FIST, PAW, GLOVE].includes(shape);
        if (!hand && shape !== STUMP) continue;
        const [x, y, , w] = times(matrix, at).slice(12), side = 50 * x / w;
        if (hand && mood === 'tap') hands.push([50 + side, 37.5 - 37.5 * y / w]);
        if (o === 1 && Math.abs(side) > (hand ? 48 : 47)) faults.add('se corta en el borde: ' + mood);
      }
    }
    const boxes = [...player.stage.querySelectorAll('input')], pressed = boxes.filter(box => box.checked !== (marks.get(box) ?? box.checked));
    for (const box of boxes) marks.set(box, box.checked);
    for (const {name, x, voice} of cues) {
      if (!(name in CUES)) faults.add('sonido desconocido: ' + name);
      if (!(x > -15 && x < 115)) faults.add('suena fuera de la mesa: ' + name + ' en ' + x);
      loud.add(player.step);
      if (['say', 'hop', 'oops'].includes(name)) voices.add(voice);
      // Several can do the same at once, but never in the same instant: nobody could tell them apart.
      const {time} = player.scene, apart = {hammer: 90, hop: 90, verdict: 300}[name];
      if (time - turns.get(name) < apart) faults.add('suenan uno encima del otro: ' + name);
      turns.set(name, time);
    }
    if (pressed.length && !cues.some(({name}) => name === 'check')) faults.add('marca sin sonar');
    // A ring marks every press. The hand of whoever presses is there, and so is the box that changes.
    for (const ring of [...player.stage.querySelectorAll('.touch')].filter(ring => !rings.has(ring))) {
      rings.add(ring);
      if (!cues.some(({name}) => name === 'tap')) faults.add('aprieta sin sonar');
      if (pressed.length && pressed.every(box => far(middle(box), middle(ring)))) faults.add('aprieta al lado de la casilla');
      if (hands.length && hands.every(hand => far(hand, middle(ring)))) faults.add('la mano no llega a lo que aprieta');
    }
    for (const el of player.stage.querySelectorAll('.text.actor')) {
      if (Number(el.style.opacity) > .7) shown.set(el, (shown.get(el) || 0) + 50);
      else if (shown.has(el)) {
        const words = el.textContent.trim().split(/\\s+/);
        if (shown.get(el) < 300 + 200 * words.length) faults.add('no alcanza a leerse: ' + words.join(' ').slice(0, 60) + ' · ' + shown.get(el) + ' ms');
        shown.delete(el);
      }
    }
    // The words come out one after the other, in a bubble that already has its size, and stay a moment after the last one.
    for (const el of player.stage.querySelectorAll('.bubble')) {
      const text = el.lastChild.textContent, said = letters(el);
      const size = [el.offsetWidth, el.offsetHeight].join(), talk = talks.get(el) || {said: 0, size, voice: 0, still: 0};
      if (Number(el.style.opacity) < .1) {
        if (talk.said && talk.still < 600) faults.add('se va apenas termina de hablar: ' + text);
        talks.delete(el);
        continue;
      }
      if (said > talk.said + 4) faults.add('se escribe de golpe: ' + text);
      if (size !== talk.size) faults.add('el globo cambia de tamaño: ' + text);
      const voice = talk.voice + cues.filter(({name}) => name === 'say').length;
      if (said === text.length && !voice) faults.add('se escribe sin voz: ' + text);
      talks.set(el, {said, size, voice, still: said < text.length ? 0 : talk.still + 50});
    }
    for (const el of player.stage.querySelectorAll('.paper.actor')) {
      if (Math.abs(el.offsetWidth - (widths.get(el) ?? el.offsetWidth)) > 1) faults.add('se estira: ' + el.className);
      widths.set(el, el.offsetWidth);
    }
  }
  player.paint();
  for (let i = first; i < player.scene.beats.length; i++) if (!loud.has(i)) faults.add('paso en silencio: ' + (i + 1));
  for (const {looks} of player.scene.agents) if (!looks.voice || !voices.has(looks.voice)) faults.add('no se oye su voz: ' + looks.name);
  return [...faults];
}"""

# Text that leaves the stage, is cut, is too small, or lands on other text. No drawing covers the text or the replay button.
LAYOUT = """selector => {
  const stage = document.querySelector(selector);
  const frame = stage.getBoundingClientRect();
  const seen = [...stage.querySelectorAll('.text')].filter(el =>
    [el, el.closest('.actor')].every(n => n && Number(getComputedStyle(n).opacity) > .4));
  const faults = [];
  const name = el => el.className + ' «' + el.textContent.trim().slice(0, 40) + '»';
  for (const el of seen) {
    const box = el.getBoundingClientRect();
    if (box.left < frame.left - 1 || box.right > frame.right + 1 || box.top < frame.top - 1 || box.bottom > frame.bottom + 1)
      faults.push('fuera del escenario: ' + name(el));
    if (el.scrollWidth > el.clientWidth + 1) faults.push('texto cortado: ' + name(el));
    for (const node of [el, ...el.querySelectorAll('*')]) {
      const own = [...node.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      if (own && parseFloat(getComputedStyle(node).fontSize) < 11) faults.push('letra muy chica: ' + name(node));
    }
  }
  for (const [i, a] of seen.entries()) for (const b of seen.slice(i + 1)) {
    if (a.contains(b) || b.contains(a)) continue;
    const p = a.getBoundingClientRect(), q = b.getBoundingClientRect();
    const w = Math.min(p.right, q.right) - Math.max(p.left, q.left);
    const h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
    if (w > 3 && h > 3 && w * h > .04 * Math.min(p.width * p.height, q.width * q.height))
      faults.push('se tapan: ' + name(a) + ' / ' + name(b));
  }
  const button = stage.parentElement.querySelector(':scope > .play-button')?.getBoundingClientRect();
  for (const el of button ? seen : []) {
    const box = el.getBoundingClientRect();
    if (Math.min(box.right, button.right) > Math.max(box.left, button.left) && Math.min(box.bottom, button.bottom) > Math.max(box.top, button.top))
      faults.push('el botón tapa: ' + name(el));
  }
  for (const actor of button ? stage.querySelectorAll('.actor') : []) {
    const box = actor.getBoundingClientRect();
    // A helper's picture leaves room for its arms, so its body is the middle half.
    const arms = actor.matches('.helper') ? box.width / 4 : 0;
    const w = Math.min(box.right - arms, button.right) - Math.max(box.left + arms, button.left);
    const h = Math.min(box.bottom, button.bottom) - Math.max(box.top, button.top);
    if (Number(actor.style.opacity) && w > 0 && h > 0 && w * h > .25 * button.width * button.height)
      faults.push('queda sobre el botón: ' + actor.className);
  }
  if (!workshop) return faults;
  // What the workshop draws has no boxes, so its pixels are measured.
  const {cast, back} = stage.player.scene, k = cast.width / frame.width, ink = cast.getContext('2d');
  const drawn = box => {
    const [x, y, w, h] = [box.left - frame.left, box.top - frame.top, box.width, box.height].map(v => Math.round(v * k));
    return w < 2 || h < 2 ? 0 : ink.getImageData(x, y, w, h).data.filter((v, i) => i % 4 === 3 && v > 100).length / w / h;
  };
  if (button && drawn(button) > .25) faults.push('dibujo sobre el botón');
  for (const el of seen.filter(el => back.contains(el))) {
    const words = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (words.nextNode()) {
      if (getComputedStyle(words.currentNode.parentElement).opacity < .4) continue;
      const range = document.createRange();
      range.selectNodeContents(words.currentNode);
      for (const {left, top, width, height} of range.getClientRects())
        if (drawn({left, top: top + height * .15, width, height: height * .7}) > .03) faults.push('dibujo sobre el texto: ' + words.currentNode.textContent.trim());
    }
  }
  return faults;
}"""

# What is drawn on a stage, dot by dot.
DOTS = """(selector => {
  const {cast} = document.querySelector(selector).player.scene;
  return cast.getContext('2d').getImageData(0, 0, cast.width, cast.height).data;
})"""

# How much of a stage has actors drawn on it, and a number that changes with the drawing.
INK = """selector => {
  const data = """ + DOTS + """(selector);
  let share = 0, print = 7;
  for (let i = 3; i < data.length; i += 4) {
    share += data[i] > 100;
    print = (print * 31 + data[i - 2] * data[i]) % 1000003;
  }
  return {share: 4 * share / data.length, print};
}"""

# Every small picture is there, on the goals and on the cards.
ICONS = """document.querySelectorAll('#goals .prop').length === 6 && [...document.querySelectorAll('#goals canvas, #agent canvas, #stage canvas.prop')].every(canvas =>
  canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some(v => v))"""

# Count how many times the page opens the loudspeaker. It stays quiet until someone touches the page, as browsers want.
# Playwright's own questions count as a touch for them, so this one only listens to real clicks.
SPEAKER = """(() => {
  window.opened = 0;
  window.touched ??= false;
  addEventListener('click', event => { touched ||= event.isTrusted; }, true);
  window.AudioContext = class extends AudioContext {
    constructor(...options) {
      super(...options);
      opened++;
      if (!touched) this.suspend();
    }
    resume() { return touched ? super.resume() : window.busy ? Promise.reject(new Error('busy')) : new Promise(() => {}); }
  };
})()"""

# Listen to what comes out of it for a while. Returns the loudest moment, from 0 to 1.
LISTEN = """async ms => {
  const ear = new AnalyserNode(band.context), wave = new Float32Array(ear.fftSize);
  band.out.connect(ear);
  let peak = 0;
  for (const end = performance.now() + ms; performance.now() < end; await new Promise(requestAnimationFrame)) {
    ear.getFloatTimeDomainData(wave);
    peak = wave.reduce((top, v) => Math.max(top, Math.abs(v)), peak);
  }
  band.out.disconnect(ear);
  return peak;
}"""

# Play a whole example into a recorder instead, with the same sounds at the same moments.
# Returns the loudest moment and the loudest half second, on average.
TAPE = """async slug => {
  visit(slug);
  player.play();
  const {scene} = player, cues = [], rate = 44100;
  scene.hear = (name, what) => cues.push([name, what, scene.time / 1000]);
  while (player.state === 'playing') {
    scene.tick(20);
    for (let i = 0; i < 12; i++) await null;
  }
  const tape = new OfflineAudioContext(2, rate * Math.ceil(scene.time / 1000 + 1), rate), group = new Band(tape);
  for (const cue of cues) group.play(...cue);
  const sound = await tape.startRendering(), sides = [0, 1].map(i => sound.getChannelData(i)), half = [];
  let peak = 0;
  for (const side of sides) for (let n = 0; n < side.length; n++) {
    peak = Math.max(peak, Math.abs(side[n]));
    half[Math.floor(2 * n / rate)] = (half[Math.floor(2 * n / rate)] || 0) + side[n] ** 2 / rate;
  }
  return {peak, loud: Math.sqrt(Math.max(...half))};
}"""

# Everything a story says, bubble by bubble: who talks, each syllable with its notes, how far apart the words and
# the voice begin and end, how much each helper opens the mouth while it lasts and after it, how far from the reader
# it looks, how much it smiles and how far from its way it looks if it walks after that.
TALK = """async slug => {
  const letters = """ + SAID + """;
  visit(slug);
  player.play();
  const {scene} = player, talks = [], jaws = () => scene.helpers.map(({puppet}) => puppet?.now.jaw || 0);
  let talk;
  scene.hear = (name, what) => { if (name === 'say') talk?.beats.push({...what, time: scene.time}); };
  // A little longer than the story, to see its last mouth close.
  for (let after = 0; after < 30; after += player.state !== 'playing') {
    const next = [...player.stage.querySelectorAll('.bubble')].find(el => letters(el) < el.lastChild.textContent.length);
    if (next && next !== talk?.bubble) talks.push(talk = {bubble: next, text: next.lastChild.textContent, beats: [], open: jaws().fill(0)});
    scene.tick(20);
    if (workshop) for (const helper of scene.helpers) helper.parts();
    for (let i = 0; i < 12; i++) await null;
    if (!talk) continue;
    if (letters(talk.bubble)) talk.first ??= scene.time;
    if (letters(talk.bubble) === talk.text.length) talk.last ??= scene.time;
    if (scene.time > talk.last) for (const {mood, puppet} of scene.helpers) if (puppet && mood === 'walk') talk.astray = Math.max(talk.astray || 0, Math.abs(puppet.now.look));
    if (!(scene.time > talk.last)) talk.open = talk.open.map((most, i) => Math.max(most, jaws()[i]));
    if (scene.time > talk.last) talk.aside ??= scene.helpers.map(({puppet}) => puppet && Math.abs(puppet.now.turn + puppet.now.look));
    if (scene.time > talk.last + 400) talk.after ??= scene.helpers.map(({puppet}) => puppet && {jaw: puppet.now.jaw, smile: puppet.now.smile});
  }
  return talks.map(({bubble, ...talk}) => talk);
}"""

# Three helpers make the same sound at once, and then three things are finished in a row.
# Returns how many times something is struck, and the notes that end each of the three.
CROWD = """names => {
  const tape = new OfflineAudioContext(1, 44100, 44100), struck = {}, lasts = [];
  for (const name of names) {
    const group = new Band(tape), hits = [];
    group.hit = material => hits.push(material);
    for (const who of ['amber', 'green', 'red']) group.play(name, {x: 50, who, n: 1, deep: 1, foot: 0}, .1);
    struck[name] = hits.length;
  }
  const group = new Band(tape);
  let notes;
  group.note = n => notes.push(n);
  for (const at of [.1, .6, 1.1, 4]) {
    notes = [];
    group.play('verdict', {x: 50, ok: true}, at);
    lasts.push(Math.max(...notes));
  }
  return [struck, lasts];
}"""

# Shake a toy for a while. Returns how many times it rattles.
SHAKE = """async ms => {
  await player.show();
  const {scene} = player, toy = scene.prop('watch', {x: 50, y: 60, hidden: false});
  let rattles = 0;
  Object.assign(scene, {instant: false, hear(name) { rattles += name === 'rattle'; }});
  toy.shake(ms);
  for (let t = 0; t < ms + 100; t += 20) {
    scene.tick(20);
    for (let i = 0; i < 12; i++) await null;
  }
  player.show();
  return rattles;
}"""

# Say one long "a" into a recorder, as an agent if it has one, or play any other sound. Returns how high it is, in hertz, and how loud.
VOICE = """async ([name, {agent, ...what}]) => {
  const rate = 44100, tape = new OfflineAudioContext(1, rate / 2, rate), group = new Band(tape);
  group.play(name, {x: 50, mouth: 'a', from: 0, to: 0, ms: 300, voice: AGENTS[agent]?.voice, ...what}, .02);
  const wave = (await tape.startRendering()).getChannelData(0), steady = wave.slice(.12 * rate, .24 * rate), most = rate / 80, least = Math.round(rate / 700);
  // It repeats itself after one turn. After two it also looks the same, so the first one counts.
  const alike = Array.from({length: Math.floor(most)}, (_, far) => steady.slice(0, -most).reduce((sum, v, n) => sum + v * steady[n + far], 0));
  const top = Math.max(...alike.slice(least)), lag = alike.findIndex((v, far) => far >= least && v > .9 * top && v >= alike[far + 1]);
  return {pitch: rate / lag, loud: Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / rate)};
}"""

# Say a whole line into a recorder. Returns how loud each syllable is while it lasts.
LINE = """async ([text, {agent, ...who}]) => {
  const {beats, ms} = speech(text), rate = 44100, tape = new OfflineAudioContext(1, Math.ceil(rate * (ms / 1000 + 1)), rate), group = new Band(tape);
  for (const beat of beats) group.play('say', {x: 50, voice: AGENTS[agent]?.voice, ...who, ...beat}, beat.at / 1000);
  const wave = (await tape.startRendering()).getChannelData(0);
  return beats.map(({at, ms}) => {
    const said = wave.slice(at / 1000 * rate, (at + ms) / 1000 * rate);
    return Math.sqrt(said.reduce((sum, v) => sum + v * v, 0) / said.length);
  });
}"""

# The same page on a computer without a graphics card.
NO_CARD = """(() => {
  const {getContext} = HTMLCanvasElement.prototype;
  HTMLCanvasElement.prototype.getContext = function (kind, ...more) { return kind === 'webgl2' ? null : getContext.call(this, kind, ...more); };
})()"""

# Graphics cards need a moment to learn the shaders. Some say when they are done. Asking the others too soon freezes the page.
# This one also leaves and comes back in the meantime.
SLOW_CARD = """tells => {
  const card = WebGL2RenderingContext.prototype, {getExtension, getProgramParameter} = card;
  card.getExtension = function (name) {
    return name.includes('shader_compile') ? tells ? {COMPLETION_STATUS_KHR: 1} : null : getExtension.call(this, name);
  };
  card.getProgramParameter = function (program, name) {
    window.asked = (window.asked || 0) + 1;
    if (name === 1) return Boolean(window.learned);
    window.frozen ||= !(tells ? window.learned : document.querySelector('#title').textContent);
    return getProgramParameter.call(this, program, name);
  };
  document.addEventListener('DOMContentLoaded', () => {
    const away = workshop.gl.getExtension('WEBGL_lose_context');
    away.loseContext();
    setTimeout(() => away.restoreContext(), 20);
  });
}"""

# A card that opens and then cannot learn the shaders.
BROKEN_CARD = """(() => {
  const {shaderSource} = WebGL2RenderingContext.prototype;
  WebGL2RenderingContext.prototype.shaderSource = function (shader, source) { shaderSource.call(this, shader, source.replace('main', 'oops main')); };
})()"""


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def no_sideways_scroll(page):
    # The page cuts whatever sticks out, so it never scrolls to the side. Its body still counts it.
    assert page.evaluate("document.body.scrollWidth <= innerWidth"), page.viewport_size


# The tasks on the list that do not show their whole name.
CUT_NAMES = "[...document.querySelectorAll('#tasks a span')].filter(name => name.scrollWidth > name.clientWidth).map(name => name.textContent)"


def check_explorer(page, lang):
    """Six categories lead to 40 different tasks, by mouse, keyboard or search."""
    goals = page.locator("#goals button")
    tasks = page.locator("#tasks a")
    stage = page.locator("#stage")
    expect(goals).to_have_count(6)
    seen = []
    for i in range(6):
        goals.nth(i).click()
        expect(goals.nth(i)).to_have_attribute("aria-pressed", "true")
        expect(page.locator("#goals [aria-pressed=true]")).to_have_count(1)
        expect(page.locator("#verb")).to_have_text(goals.nth(i).inner_text().strip().lower() + ".")
        slugs = tasks.evaluate_all("links => links.map(a => a.dataset.example)")
        expect(stage).to_have_attribute("data-scene", slugs[0])
        expect(page.locator("#tasks [aria-current=true]")).to_have_attribute("data-example", slugs[0])
        no_sideways_scroll(page)
        assert not (cut := page.evaluate(CUT_NAMES)), cut
        seen.extend(slugs)
    assert len(seen) == len(set(seen)) == 40, len(set(seen))
    # Whoever arrives sees the two ways of getting something done next to each other.
    assert seen[:2] == ["poteto-mode", "pstack-swarm"], seen[:2]

    goals.first.click()
    goals.first.press("ArrowLeft")
    expect(goals.last).to_be_focused()
    goals.last.press("ArrowRight")
    expect(goals.first).to_have_attribute("aria-pressed", "true")
    tasks.nth(2).click()
    expect(stage).to_have_attribute("data-scene", "make-bot-ui")
    assert "example=make-bot-ui" in page.url
    # The pointer rests on the task it just chose, which still looks chosen.
    chosen = page.locator("#tasks [aria-current=true]")
    chosen.evaluate("link => link.scrollIntoView({block: 'center', behavior: 'instant'})")
    page.mouse.move(2, 2)
    shade = chosen.evaluate("link => getComputedStyle(link).backgroundColor")
    chosen.hover()
    expect(page.locator("#tasks [aria-current=true]:hover")).to_have_css("background-color", shade)
    page.locator("#next").click()
    expect(stage).to_have_attribute("data-scene", "visual-art-direction")
    page.go_back()
    expect(stage).to_have_attribute("data-scene", "make-bot-ui")

    page.keyboard.press("Escape")
    page.locator("#verb").click()
    page.keyboard.press("/")
    search = page.locator("#quick-search")
    expect(search).to_be_focused()
    # The field stays under the hands of whoever is typing, however long the list gets.
    place = search.evaluate("field => field.offsetTop")
    search.fill("a")
    assert tasks.count() > 20 and search.evaluate("field => field.offsetTop") == place, (tasks.count(), place)
    expect(stage).to_be_in_viewport(ratio=.5)
    search.fill("xxxxzz")
    expect(tasks).to_have_count(0)
    expect(page.locator("#tasks")).to_contain_text("Sin resultados" if lang == "es" else "No results")
    for term, slug in [("video", "ketchup-video"),
                       ("crear un video" if lang == "es" else "create a video", "ketchup-video"),
                       ("/narrate-qa", "narrate-qa"), ("sin jerga", "bro")]:
        search.fill(term)
        expect(tasks.first).to_have_attribute("data-example", slug)
    search.press("Enter")
    expect(stage).to_have_attribute("data-scene", "bro")
    # A search brings its best answer to the front, also in the row of a phone, which may be at its end. Nothing looks chosen yet.
    goals.first.click()
    tasks.last.click()
    search.fill("qué me falta para terminar" if lang == "es" else "what is still missing before we finish it")
    expect(tasks).to_have_count(3)
    assert (hidden := page.locator("#tasks").evaluate("row => row.scrollLeft")) == 0, hidden
    expect(chosen).to_have_count(0)
    # Without a search, the list shows the open example again.
    search.fill("")
    expect(chosen).to_be_in_viewport(ratio=.99)
    # The open example can also be chosen from a search, and its category brings back the whole list.
    goals.first.click()
    search.fill("/poteto-mode")
    tasks.first.click()
    expect(chosen).to_have_attribute("data-example", "poteto-mode")
    search.fill("video")
    goals.first.click()
    expect(tasks.first).to_have_attribute("data-example", "poteto-mode")
    expect(chosen).to_have_count(1)


# Every goal can be seen and clicked, with nothing on top of it. The header covers whatever scrolls under it.
GOALS_IN_SIGHT = """[...document.querySelectorAll('#goals button')].every(goal => {
  const box = goal.getBoundingClientRect();
  return [box.top + 1, box.bottom - 1].every(y => goal.contains(document.elementFromPoint(box.x + box.width / 2, y)));
})"""


def check_place(context, base, lang):
    """Choosing a task leaves the page and the keyboard where they were. Every other way in shows the goals too."""
    page = context.new_page()
    page.set_default_timeout(8000)
    home = f"{base}/index.html?lang={lang}"
    tasks, chosen, search = (page.locator(part) for part in ("#tasks a", "#tasks [aria-current=true]", "#quick-search"))
    page.goto(home)
    # Without the smooth ride, a page that moves has already moved when the click returns.
    page.add_style_tag(content="html { scroll-behavior: auto !important }")
    page.evaluate("scrollTo(0, 30)")

    def pick(way, slug):
        way()
        expect(chosen).to_have_attribute("data-example", slug)
        assert page.evaluate("scrollY") == 30, (slug, page.evaluate("scrollY"))

    pick(tasks.nth(2).click, "make-bot-ui")
    tasks.nth(3).focus()
    pick(lambda: page.keyboard.press("Enter"), "visual-art-direction")
    expect(chosen).to_be_focused()
    search.fill("video")
    pick(lambda: search.press("Enter"), "ketchup-video")
    expect(chosen).to_be_focused()

    def arrive(way, slug):
        way()
        expect(page.locator("#stage")).to_have_attribute("data-scene", slug)
        page.wait_for_timeout(300)
        assert page.evaluate(GOALS_IN_SIGHT), (slug, page.evaluate("scrollY"))
        expect(page.locator("#stage")).to_be_in_viewport(ratio=.9)

    for link, slug in {"#ritmo": "ketchup-video", "&example=tdd&sound=on#ejemplos": "tdd"}.items():
        page.goto("about:blank")
        arrive(lambda: page.goto(home + link), slug)
    arrive(page.reload, "tdd")
    page.add_style_tag(content="html { scroll-behavior: auto !important }")
    arrive(page.locator("#results a[data-example=bro]").click, "bro")
    page.close()


def story_faults(page, stage):
    """Watch a scene to its end, then look at every step and compare the ending with the skipped one."""
    faults = page.evaluate(WATCH, stage)
    assert page.evaluate("stage => document.querySelector(stage).player.state", stage) == "done"
    watched = page.evaluate_handle("stage => document.querySelector(stage + ' .layer')", stage)
    for step in range(page.evaluate("stage => document.querySelector(stage).player.scene.beats.length", stage)):
        page.evaluate("([stage, n]) => document.querySelector(stage).player.show(n)", [stage, step])
        faults += [f"paso {step + 1} · {fault}" for fault in page.evaluate(LAYOUT, stage)]
    # Compare nodes, not HTML: the browser may write the same attributes in another order.
    if not watched.evaluate("(node, stage) => node.isEqualNode(document.querySelector(stage + ' .layer'))", stage):
        faults.append("termina distinto si se salta")
    return faults


def check_opening(browser, base, width):
    """Nothing jumps when the scripts arrive. The parts they fill already have their place."""
    places = []
    for scripts in (False, True):
        page = browser.new_page(viewport={"width": width, "height": 844}, locale="es", java_script_enabled=scripts)
        page.goto(base + "/index.html")
        if scripts:
            expect(page.locator("#stage")).to_have_attribute("data-scene", "poteto-mode")
        places.append([page.locator(part).bounding_box()["y"] for part in ("#mission", "#quick-search", "#stage")])
        page.close()
    assert all(abs(before - after) < 2 for before, after in zip(*places)), places


# The names under the button of their stage, in every step of the pair and of the cases.
COVERED = """async () => {
  const covered = [];
  for (const [stage, slug] of [[pair, 'varios'], [duo, 'separar'], [duo, 'arreglar'], [duo, 'esperar']]) {
    stage.slug = slug;
    for (let step = 0; !step || step < stage.scene.beats.length; step++) {
      await stage.show(step);
      const button = stage.button.getBoundingClientRect();
      for (const name of stage.stage.querySelectorAll('.who')) {
        const box = name.getBoundingClientRect();
        if (box.right > button.left && box.bottom > button.top) covered.push([slug, step + 1, name.textContent, Math.round(box.right - button.left)].join(' '));
      }
    }
  }
  return covered;
}"""


def check_widths(page):
    """From a small phone to a desktop, nothing sticks out, nothing is covered, the menu takes one row and the goals never touch each other."""
    # The longest name on every stage.
    page.locator("#agent button").first.click()
    for width in (320, 360, 390, 768, 900, 960, 1024, 1280):
        # In a tall window the stage takes the most room, and the list has the least.
        page.set_viewport_size({"width": width, "height": 1000})
        no_sideways_scroll(page)
        assert not (covered := page.evaluate(COVERED)), (width, covered)
        if width in (360, 960, 1280):
            places = set()
            for goal in page.locator("#goals button").all():
                goal.click()
                assert not (cut := page.evaluate(CUT_NAMES)), (width, cut)
                places.add(page.evaluate("document.querySelector('#tasks').offsetTop"))
            # A longer goal does not push the list down.
            assert len(places) == 1, (width, places)
        # Every word of the first steps is whole and inside its card, and so are those of the address.
        cut = page.locator("#start :is(.said, .got)").evaluate_all("""cards => cards.flatMap(card => {
          const {left, right} = card.getBoundingClientRect(), range = document.createRange(), cut = [];
          const texts = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
          while (texts.nextNode()) for (const {0: word, index} of texts.currentNode.data.matchAll(/[^\\s/]+/g)) {
            range.setStart(texts.currentNode, index);
            range.setEnd(texts.currentNode, index + word.length);
            const lines = [...range.getClientRects()];
            if (lines.length > 1 || lines.some(line => line.left < left || line.right > right)) cut.push(word);
          }
          return cut;
        })""")
        assert not cut, (width, cut)
        # No agent stands on the words of its card.
        hidden = page.locator("#start .got:has(> [data-busy])").evaluate_all("""cards => cards.flatMap(card => {
          const agent = card.querySelector(':scope > [data-busy]').getBoundingClientRect(), room = .1 * agent.width, range = document.createRange(), hidden = [];
          const texts = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
          while (texts.nextNode()) {
            range.selectNodeContents(texts.currentNode);
            if ([...range.getClientRects()].some(({left, right, top, bottom}) => right > agent.left + room && left < agent.right - room
              && bottom > agent.top + room && top < agent.bottom - room)) hidden.push(texts.currentNode.data);
          }
          return hidden;
        })""")
        assert not hidden, (width, hidden)
        assert page.locator(".nav-actions a").evaluate_all("links => new Set(links.map(link => link.offsetTop)).size") == 1, width
        room = page.evaluate("""() => {
          const spans = [...document.querySelectorAll('#goals button')].map(goal => {
            const range = document.createRange();
            range.selectNodeContents(goal);
            return range.getBoundingClientRect();
          });
          return Math.min(...spans.slice(1).map((span, i) => span.left - spans[i].right));
        }""")
        assert room >= 4, (width, room)


def check_scenes(page, lang):
    """Every example tells a short story that fits, and skipping it shows the same ending."""
    faults = []
    total = page.evaluate("ids.length")
    assert total == 40
    for slug in page.evaluate("ids"):
        page.evaluate(PLAY, slug)
        captions = [text.strip() for text in page.locator("#steps button").all_inner_texts()]
        assert 3 <= len(captions) <= 4 and all(captions), (slug, captions)
        assert len(set(captions)) == len(captions), slug
        starts = page.locator("#steps button").evaluate_all("""buttons => buttons.map(button => {
          const range = document.createRange();
          range.selectNodeContents(button);
          return range.getBoundingClientRect().top - button.getBoundingClientRect().top;
        })""")
        assert max(starts) - min(starts) < 3, (slug, starts)
        faults += [f"{lang} {slug} {fault}" for fault in story_faults(page, "#stage")]
        assert page.evaluate("player.scene.beats.length") == len(captions), slug
        check_request(page, slug, lang)
    assert not faults, "\n".join(faults)


# How much of an agent's portrait has each color, from 0 to 1, and how low its last white point is. There, 0 is its top and 1 the floor.
WEARS = """async tool => {
  const sheet = new Image();
  let print = workshop?.picture('agent-' + tool);
  // Without a graphics card, its portrait is the first pose of its sheet.
  if (!print) {
    sheet.src = `assets/stage/agent-${tool}.webp`;
    await sheet.decode();
    print = new OffscreenCanvas(sheet.width / 4, sheet.height / 4);
    print.getContext('2d').drawImage(sheet, 0, 0);
  }
  const {data} = print.getContext('2d').getImageData(0, 0, print.width, print.height);
  const seen = {white: 0, red: 0, clay: 0, yellow: 0, green: 0, blue: 0};
  let solid = 0, top, white, floor;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    top ??= i;
    floor = i;
    const [r, g, b] = data.subarray(i, i + 3), most = Math.max(r, g, b), range = most - Math.min(r, g, b);
    const hue = (most === r ? (g - b) / range : most === g ? 2 + (b - r) / range : 4 + (r - g) / range) * 60;
    solid++;
    if (range >= .2 * most) seen[hue < 5 ? 'red' : hue < 30 ? 'clay' : hue < 70 ? 'yellow' : hue < 175 ? 'green' : hue < 265 ? 'blue' : 'red']++;
    else if (most > 150) {
      seen.white++;
      white = i;
    }
  }
  for (const color in seen) seen[color] /= solid;
  return {...seen, low: (white - top) / (floor - top)};
}"""

# How much forehead the dot has over its eyes in each mood while it looks up, at its worst. One is as tall as an eye.
FOREHEAD = """() => {
  const camera = new Camera().matrix, head = [], least = {};
  const see = (matrix, point) => {
    const [x, y, , w] = times(camera, matrix, move(...point)).slice(12);
    return [x / w, y / w];
  };
  for (let a = -1; a < 1; a += .1) for (let b = .6; b < 2.6; b += .04) {
    const [x, y, z] = pillow(a, b);
    head.push([x, -z, y]);
  }
  for (const mood in MOODS) for (const side of [-3, 0, 3]) {
    const puppet = Object.assign(new Puppet(0, AGENTS.codex), {mood, focus: [side, 3]});
    puppet.settle();
    const {parts} = puppet.parts([0, 0, 0], 1), skin = head.map(point => see(parts.find(({shape}) => shape === DOT).matrix, point));
    for (const {shape, matrix} of parts) if (shape === BEAD) {
      const [x, top] = see(matrix, [0, 0, .125]), [, low] = see(matrix, [0, 0, -.125]);
      const above = Math.max(...skin.filter(([at]) => Math.abs(at - x) < .01).map(([, y]) => y)) - top;
      least[mood] = Math.min(least[mood] ?? 9, above / (top - low));
    }
  }
  return least;
}"""


def check_agents(page, lang, live, quiet):
    """The actors are agents people know, with their names. The reader chooses one, or a different one each."""
    tools = {"claude": "Claude Code", "codex": "Codex", "antigravity": "Antigravity"}
    picker = page.get_by_role("group", name="Tu agente" if lang == "es" else "Your agent")
    options, chosen = picker.get_by_role("button"), picker.locator("[aria-pressed=true]")
    by_chance = "Al azar" if lang == "es" else "Random"
    assert [text.strip() for text in options.all_inner_texts()] == [*tools.values(), by_chance]
    worn = {tool: page.evaluate(WEARS, tool) for tool in tools}
    for tool, colors in {"claude": {"clay": .8}, "codex": {"blue": .6, "white": .04}, "antigravity": {"blue": .3, "green": .05, "yellow": .03, "red": .03}}.items():
        assert all(worn[tool][color] > least for color, least in colors.items()), (tool, worn[tool])
    # The dot has its logo on the belly, and not on its feet. Its eyes are over it, and they never leave its head.
    assert worn["codex"]["low"] < .83, worn["codex"]
    if live:
        forehead = page.evaluate(FOREHEAD)
        assert len(forehead) > 10 and min(forehead.values()) > .3, forehead

    page.evaluate("async () => { visit('pstack-swarm'); await player.show(); }")
    # Their names, from left to right.
    cast = lambda: page.locator("#stage .who").evaluate_all(
        "names => names.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left).map(name => name.textContent)")
    places = lambda: page.evaluate("""() => [...document.querySelectorAll('#title, #tasks, #agent button, #stage, #play, #steps, #ask')].map(part => {
      const {left, top} = part.getBoundingClientRect();
      return [left, top].join();
    })""")
    expect(chosen).to_have_text(by_chance)
    assert sorted(cast()) == sorted(tools.values()), cast()
    before, faults = places(), []
    for i, name in enumerate(tools.values()):
        # They greet as soon as they arrive, so the page is watched from before the click.
        page.evaluate("""() => {
          window.greeted = false;
          const look = () => (greeted ||= player.scene.agents.every(agent => agent.up > 1)) || requestAnimationFrame(look);
          look();
        }""")
        options.nth(i).click()
        expect(chosen).to_have_text(name)
        assert cast() == [f"{name} {n}" for n in (1, 2, 3)], cast()
        # The story stays where it was, and so does everything around it. The new ones say hello.
        assert page.evaluate("[player.state, player.step]") == ["done", 3] and places() == before, (name, places(), before)
        if live and not quiet:
            page.wait_for_function("greeted")
        if not live:
            skins = page.locator("#stage .helper .skin").evaluate_all("skins => skins.map(skin => getComputedStyle(skin).backgroundImage)")
            assert len(skins) == 3 and all(f"/agent-{list(tools)[i]}.webp" in skin for skin in skins), skins
        page.evaluate("() => { player.play(); }")
        faults += [f"{lang} {name} {fault}" for fault in story_faults(page, "#stage")]
    page.evaluate("() => { player.play(1); }")
    options.first.click()
    assert page.evaluate("[player.state, player.step]") == ["playing", 1] and cast()[0] == "Claude Code 1", cast()
    # By chance there is one of each. Asking again gives another order.
    options.last.click()
    expect(chosen).to_have_text(by_chance)
    first = cast()
    options.last.click()
    assert sorted(first) == sorted(cast()) == sorted(tools.values()) and first != cast(), (first, cast())
    # Whoever looks at the card with the same story finds the same actors.
    options.nth(1).click()
    card = page.locator("#results li:has(a[data-example=pstack-swarm])")
    card.scroll_into_view_if_needed()
    expect(card.locator(".who")).to_have_text(["Codex 1", "Codex 2", "Codex 3"])
    options.last.click()
    assert not faults, "\n".join(faults)


# Who is on every stage, story by story: the name each one wears and whether it is an agent.
CAST = """async () => {
  const seen = {}, look = ({scene}) => scene.helpers.map(helper => [helper.name?.node.textContent, scene.agents.includes(helper)]);
  for (const slug of Object.keys(scenes)) {
    const stage = ids.includes(slug) ? player : slug === 'uno' ? pair.other : slug === 'varios' ? pair : duo;
    stage.slug = slug;
    await stage.show();
    seen[slug] = look(stage);
  }
  return seen;
}"""
# The stories with somebody who is not an agent.
PEOPLE = {"bro", "teach", "poteto-help", "create-verification-skill", "ketchup", "technical-writing"}


def check_cast(page, lang):
    """Every story has an agent with its name. The people in six of them are made of wood and also say who they are."""
    names = ["Claude Code", "Codex", "Antigravity"]
    seen = page.evaluate(CAST)
    assert len(seen) == 45, len(seen)
    unnamed = [slug for slug, cast in seen.items() if not all(name for name, _ in cast)]
    assert not unnamed, unnamed
    assert not (alone := [slug for slug, cast in seen.items() if not any(agent for _, agent in cast)]), alone
    people = {slug: [name for name, agent in cast if not agent] for slug, cast in seen.items()}
    assert {slug for slug, them in people.items() if them} == PEOPLE, people
    you, someone = ("Tú", "Alguien nuevo") if lang == "es" else ("You", "Someone new")
    assert all(people[slug] == [someone if slug == "technical-writing" else you] for slug in PEOPLE), people
    # By chance, whoever goes through the stories never meets the same agent twice in a row. Together, they are all different.
    agents = {slug: [name for name, agent in cast if agent] for slug, cast in seen.items()}
    tour = [agents[slug][0] for slug in page.evaluate("ids")]
    assert set(tour) == set(names) and all(one != other for one, other in zip(tour, tour[1:])), tour
    assert all(len(set(cast)) == len(cast) for cast in agents.values()), agents
    page.evaluate("visit(ids[0])")
    # Their logos belong to others, and the page says so.
    expect(page.locator("footer")).to_contain_text("Anthropic, OpenAI y Google" if lang == "es" else "Anthropic, OpenAI and Google")


def check_own_agent(context, base, lang):
    """The page remembers who plays the agents, and a link can say it too."""
    page = context.new_page()
    page.set_default_timeout(8000)
    home = f"{base}/index.html?lang={lang}"
    picker = page.get_by_role("group", name="Tu agente" if lang == "es" else "Your agent")
    chosen, by_chance = picker.locator("[aria-pressed=true]"), "Al azar" if lang == "es" else "Random"
    # Who does everything in the first steps. It is only one agent, and one of the two that the first step names.
    faces = lambda: page.locator("#start [data-busy]").evaluate_all("spots => [...new Set(spots.map(spot => spot.dataset.toy.split(' ')[0]))]")
    either = (["agent-claude"], ["agent-codex"])

    def arrive(link):
        open_link(page, home + link)
        # On a busy test machine the pictures would take over, and they change every actor at once.
        page.evaluate("() => { pace.frame = () => false; }")

    def plays(name, tool):
        expect(chosen).to_have_text(name)
        expect(page.locator("#stage .who")).to_have_text([name])
        assert faces() in either and (tool == "antigravity" or faces() == ["agent-" + tool]), faces()

    arrive("&example=tdd#ejemplos")
    expect(chosen).to_have_text(by_chance)
    assert faces() in either, faces()
    visits = page.evaluate("history.length")
    picker.get_by_role("button", name="Codex").click()
    plays("Codex", "codex")
    # Copying the address shares the agent too, and choosing it is not one more visit.
    assert "agent=codex" in page.url and "example=tdd" in page.url and page.evaluate("history.length") == visits, page.url
    assert "agent=codex" in page.locator("#language").get_attribute("href")
    page.locator("#next").click()
    assert "agent=codex" in page.url, page.url
    arrive("&example=tdd#ejemplos")
    plays("Codex", "codex")
    # A link shows its own agent, and does not change the one this reader chose.
    arrive("&example=tdd&agent=claude#ejemplos")
    plays("Claude Code", "claude")
    arrive("&example=tdd&agent=zzz#ejemplos")
    plays("Codex", "codex")
    # The cards already on the page change when someone is about to see them, not the forty at once.
    last = page.locator("#results li").last
    last.scroll_into_view_if_needed()
    expect(last.locator(".who")).to_have_text("Codex")
    page.evaluate("scrollTo({top: 0, behavior: 'instant'})")
    page.evaluate(SETTLE)
    built = page.evaluate("""() => {
      const scenes = () => [...cards.values()].map(card => card.querySelector('.stage').player.scene), before = scenes();
      document.querySelector('#agent [value=antigravity]').click();
      return [before.filter(Boolean).length, scenes().filter((scene, i) => scene !== before[i]).length];
    }""")
    assert built[0] > 5 and not built[1], built
    plays("Antigravity", "antigravity")
    expect(last.locator(".who")).to_have_text("Codex")
    last.scroll_into_view_if_needed()
    expect(last.locator(".who")).to_have_text("Antigravity")
    picker.get_by_role("button", name=by_chance).click()
    assert "agent=" not in page.url, page.url
    arrive("&example=tdd#ejemplos")
    expect(chosen).to_have_text(by_chance)
    # No visit has to start like the last one.
    first = set()
    for luck in (0, .5, .9):
        page.add_init_script(f"Math.random = () => {luck};")
        arrive("&example=tdd#ejemplos")
        first.add(page.locator("#stage .who").inner_text())
    assert len(first) == 3, first
    page.close()


def check_request(page, slug, lang):
    """Each request comes first in plain words, with the phrase the agent listens for, and then with the command."""
    phrases = page.evaluate("([slug, lang]) => commands[slug][lang]", [slug, lang])
    said, typed = page.locator("#ask .request").all_inner_texts()
    heard = [text.lower() for text in page.locator("#ask mark").all_inner_texts()]
    assert set(heard) == {phrase.lower() for phrase in phrases if phrase.lower() in said.lower()} != set() and "/" + slug not in said, (slug, said, heard)
    assert typed.startswith(f"/{slug} ") and not all(text in typed.lower() for text in heard) and len(typed) > len(slug) + 15, (slug, typed)
    others = page.locator("#phrases")
    expect(others).to_contain_text("/" + slug)
    for phrase in phrases:
        expect(others).to_contain_text(phrase) if phrase.lower() not in heard else expect(others).not_to_contain_text(phrase)


# How everyone in a story moves, by voice: the feet of whoever walks, the mallet of whoever works and when they are heard.
MOTION = """async ([slug, tool]) => {
  casting.tool = tool;
  visit(slug);
  player.play();
  // How high the middle of each foot is while it stands on the table.
  const FEET = new Map([[FOOT, .15], [SOLE, .13], [LEG, 0]]), seen = {}, last = new Map(), {scene} = player;
  for (const {who} of scene.helpers) seen[who] = {way: 0, slip: 0, steps: [], floating: 0, touch: 9, pegs: [], landings: [], blow: [], step: [], hammer: [], slide: []};
  scene.hear = (name, {who}) => seen[who]?.[name]?.push(scene.time);
  const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  while (player.state === 'playing') {
    scene.tick(20);
    for (let i = 0; i < 12; i++) await null;
    for (const helper of scene.helpers) {
      const {size, mood, who} = helper, {parts} = helper.parts(), body = helper.spot().map(v => v / size), old = last.get(helper), one = seen[who];
      const at = (matrix, point) => place(matrix, point).map(v => v / size);
      const feet = parts.filter(({shape}) => FEET.has(shape)).map(({shape, matrix}) => plus(at(matrix, [0, 0, 0]), [0, 0, -FEET.get(shape)]));
      const now = {mood, body, feet};
      last.set(helper, now);
      if (mood === 'walk' && old?.mood === 'walk') {
        one.way += apart(body, old.body);
        const still = feet.map((foot, i) => foot[2] < .005 && old.feet[i][2] < .005 ? apart(foot, old.feet[i]) : 0);
        if (feet.length) {
          one.slip += Math.max(...still);
          one.steps = feet.map(([, , z], i) => Math.max(z, one.steps[i] || 0));
          one.floating = Math.max(one.floating, Math.min(...feet.map(([, , z]) => z)));
          if (feet.some(([, , z], i) => z < .005 && old.feet[i][2] > .005)) one.landings.push(scene.time);
        }
      }
      const mallet = mood === 'build' && parts.find(({shape}) => shape === MALLET.get(helper.puppet.way));
      if (!mallet) continue;
      const [, , head] = at(mallet.matrix, [0, 0, .54]), [, , peg] = at(parts.find(({shape}) => shape === PEG).matrix, [0, 0, 0]);
      one.touch = Math.min(one.touch, head - peg);
      now.high = old?.high && head > .9 || head > 1.6;
      if (now.high) one.pegs.push(peg);
      if (old?.high && !now.high) one.blow.push(scene.time);
    }
  }
  return seen;
}"""


def check_motion(page):
    """Each foot stays where it lands while the body passes over it, and the mallet drives the peg into its log.
    Both are heard when they are seen. Whoever floats is heard as air, without steps."""
    for tool, slug, voice, feet, high in (("claude", "tdd", "green", 8, .08), ("codex", "tdd", "green", 2, .13), ("antigravity", "tdd", "green", 0, 0),
                                          ("", "create-verification-skill", "amber", 2, .13)):
        seen = page.evaluate(MOTION, [slug, tool])[voice]
        assert seen["way"] > 2 and seen["slip"] < .35 * seen["way"] and seen["floating"] < .05, (tool, seen)
        assert len(seen["steps"]) == feet and all(lift > high for lift in seen["steps"]), (tool, seen)
        if feet:
            assert len(seen["landings"]) > 3 and all(any(abs(sound - landing) <= 20 for sound in seen["step"]) for landing in seen["landings"]), (tool, seen)
        else:
            assert seen["slide"] and not seen["step"], (tool, seen)
        if slug != "tdd":
            continue
        assert len(seen["blow"]) == 3 and .1 < seen["touch"] < .3 and seen["pegs"][-1] < max(seen["pegs"]) - .1, (tool, seen)
        assert len(seen["hammer"]) == 3 and all(0 <= sound - blow <= 60 for sound, blow in zip(seen["hammer"], seen["blow"])), (tool, seen)
    page.evaluate("casting.tool = ''")


def check_drawing(page, quiet):
    """The actors are drawn live while something moves or the light changes, and not at all once everything is still."""
    # Once a story is over nobody keeps moving, not even whoever floats.
    restless = page.evaluate("""() => Object.entries(AGENTS).filter(([, looks]) => {
      const [now, later] = [0, 900].map(time => Object.assign(new Puppet(0, looks), {time}).parts([0, 0, 0], 1).parts.map(({matrix}) => [...matrix]).join());
      return now !== later;
    }).map(([name]) => name)""")
    assert not restless, restless
    page.locator("#stage").scroll_into_view_if_needed()
    changed = f"print => ({INK})('#stage').print !== print"
    assert abs(page.evaluate("() => { visit('atlas'); visit('bro'); return player.view.yaw; }")) == (0 if quiet else 24)
    page.evaluate(PLAY, "tdd")
    for _ in range(2):
        before = page.evaluate(INK, "#stage")
        assert .01 < before["share"] < .5, before
        page.wait_for_function(changed, arg=before["print"])
    assert page.evaluate("[...document.querySelectorAll('.stage canvas')].every(canvas => canvas.ariaHidden === 'true')")
    page.evaluate("() => player.show()")
    page.wait_for_function("!player.busy && !player.frame")
    # Browsers may round a color by one level when the same thing is drawn again.
    still, same = page.evaluate_handle(DOTS + "('#stage')"), DOTS + "('#stage').every((v, i) => Math.abs(v - still[i]) < 4)"
    page.locator("[data-theme-toggle]").click()
    page.wait_for_function("still => !" + same, arg=still)
    page.locator("[data-theme-toggle]").click()
    page.wait_for_function("still => " + same, arg=still)


def check_goals(page, quiet):
    """The toy of a goal turns around once when the pointer arrives, and ends as it was."""
    toy = """() => document.querySelector('#goals button:nth-child(5) canvas').getContext('2d').getImageData(0, 0, 128, 128).data.reduce((a, v, i) => (a * 31 + v * i) % 1000003, 7)"""
    # A toy comes out the same however much the canvas they all share has grown.
    assert page.evaluate("""() => {
      const shots = [0, 300].map(more => {
        workshop.canvas.height += more;
        workshop.pictures.delete('gear');
        return workshop.picture('gear').getContext('2d').getImageData(0, 0, 128, 128).data.join();
      });
      return shots[0] === shots[1];
    }""")
    page.locator("#goals").scroll_into_view_if_needed()
    page.mouse.move(2, 2)
    still = page.evaluate(toy)
    page.locator("#goals button").nth(4).hover()
    if quiet:
        page.wait_for_timeout(200)
        assert page.evaluate(toy) == still
        return
    page.wait_for_function(f"still => ({toy})() !== still", arg=still)
    page.wait_for_function(f"still => ({toy})() === still", arg=still)


def check_turn(page, quiet):
    """The table turns with its cards under the reader's hand, and comes back. The helpers notice the reader."""
    page.evaluate("async () => { visit('poteto-mode'); await player.show(); }")
    page.locator("#stage").scroll_into_view_if_needed()
    board = page.locator("#stage").bounding_box()
    spot = lambda x, y: (board["x"] + board["width"] * x / 100, board["y"] + board["width"] * y / 100)
    page.mouse.move(*spot(15, 45))
    page.mouse.down()
    page.mouse.move(*spot(60, 45), steps=5)
    page.wait_for_function("player.view.yaw > 25")
    gap = page.evaluate("""() => {
      player.lean(0);
      const {view, stage, scene} = player, frame = stage.getBoundingClientRect(), {matrix} = new Camera(view.yaw, view.pitch);
      return Math.max(...[[10, 10], [90, 10], [50, 40], [10, 60], [90, 60]].map(([x, y]) => {
        const card = element('i');
        card.style.cssText = `position: absolute; left: ${x}cqw; top: ${y}cqw`;
        scene.back.append(card);
        const box = card.getBoundingClientRect();
        card.remove();
        const [a, b, , w] = times(matrix, move(...plus(pin(x, y), [0, .3, 0]))).slice(12);
        return Math.hypot((box.left - frame.left) / frame.width * 100 - 50 - 50 * a / w, (box.top - frame.top) / frame.width * 100 - 37.5 + 37.5 * b / w);
      }));
    }""")
    assert gap < .3, gap
    page.mouse.up()
    assert page.evaluate("player.view.aim[0]") == 0
    # A press that ends outside does not leave the table stuck to the pointer.
    page.mouse.move(*spot(15, 45))
    page.mouse.down()
    page.mouse.move(*spot(15, -4))
    page.mouse.up()
    page.mouse.move(*spot(60, 45), steps=3)
    assert abs(page.evaluate("player.view.aim[0]")) < 5
    page.mouse.move(*spot(60, -4))
    page.wait_for_function("!player.busy && !player.frame")
    assert page.evaluate("player.view.yaw === 0 && player.scene.back.style.transform === 'none'")
    if quiet:
        return
    for x, way in [(98, 1), (2, -1), (98, 1)]:
        page.mouse.move(*spot(x, 45))
        page.wait_for_function("way => way * player.scene.helpers[0].puppet.now.look > 5", arg=way)
    page.mouse.click(*spot(*page.evaluate("(({x, y, h}) => [x, y - h / 2])(player.scene.helpers[0])")))
    page.wait_for_function("player.scene.helpers[0].up > 1")


def check_pace(page):
    """A slow computer gets a smaller drawing, or none. A screen that only slows down to save battery keeps the full one."""
    slow, slower, stuck, saving = page.evaluate("""() => [size => 60 * size ** 2, size => 400 * size ** 2, () => 120, () => 33].map(time => {
      const pace = new Pace();
      for (let i = 0; i < 300 && pace.size; i++) pace.frame(time(pace.size));
      return pace.size;
    })""")
    assert 0 < slow < 1 and slower == stuck == 0 and saving == 1, (slow, slower, stuck, saving)


def check_slow_card(browser, base):
    """The page is ready at once. The story waits for its actors, and then nothing is missing."""
    for tells, late in (("true", 0), ("false", 0), ("false", .4)):
        page = browser.new_page(viewport={"width": 1280, "height": 844}, locale="es")
        page.set_default_timeout(8000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.add_init_script(f"({SLOW_CARD})({tells})")
        # The page may come slowly, too. Its words still go before the card.
        page.route("**/app.js*", lambda route, _, late=late: (sleep(late), route.continue_()))
        page.goto(base + "/index.html")
        expect(page.locator("#title")).not_to_be_empty()
        if tells == "true":
            page.wait_for_timeout(200)
            assert page.evaluate(INK, "#stage")["share"] == 0 and page.evaluate("player.scene.time") == 0
            page.evaluate("() => { learned = true; }")
        page.wait_for_function(f"player.scene.time > 0 && ({INK})('#stage').share > .01")
        assert not page.evaluate("window.frozen") and not errors, (tells, errors)
        # Once it has learned, nobody asks again.
        asked = page.evaluate("asked")
        page.evaluate(WATCH, "#stage")
        page.wait_for_function(ICONS)
        page.wait_for_timeout(100)
        assert page.evaluate("asked") == asked, tells
        page.close()


def check_fallback(browser, base):
    """When the card cannot draw, or is hopelessly slow, the pictures take over and the story goes on."""
    for broken in (True, False):
        page = browser.new_page(viewport={"width": 1280, "height": 844}, locale="es")
        page.set_default_timeout(8000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        if broken:
            page.add_init_script(BROKEN_CARD)
        page.goto(base + "/index.html")
        page.wait_for_function("workshop?.ready !== false")
        if not broken:
            page.evaluate("() => { Object.assign(pace, {size: .5, frames: Array(29).fill(100)}); }")
        page.wait_for_function("!workshop && player.scene.time > 400")
        assert page.evaluate("[...players].every(({stage}) => stage.matches('.flat:not(.live)'))")
        expect(page.locator("#hint span")).to_have_count(0)
        expect(page.locator("#goals i.prop")).to_have_count(6)
        assert not page.evaluate(WATCH, "#stage") and not page.evaluate(LAYOUT, "#stage")
        assert page.locator("#stage .helper .skin").count() == page.locator("#stage .helper").count() > 0
        board = page.locator("#stage").bounding_box()
        page.mouse.move(board["x"] + 90, board["y"] + 200)
        page.mouse.down()
        page.mouse.move(board["x"] + 300, board["y"] + 200, steps=3)
        page.mouse.up()
        assert not page.evaluate("player.scene.back.style.transform")
        page.evaluate("() => { player.scene.helpers[0].pose('idle'); }")
        page.locator("#stage input").first.click()
        assert page.evaluate("player.scene.helpers[0].mood") == "idle"
        assert not errors, errors
        page.close()


def check_return(page):
    """If the system takes the graphics card away for a moment, nothing is left blank when it comes back."""
    card = page.evaluate_handle("workshop.gl.getExtension('WEBGL_lose_context')")
    card.evaluate("card => card.loseContext()")
    page.wait_for_function("workshop.gl.isContextLost()")
    page.wait_for_timeout(50)
    page.evaluate("async () => { workshop.pictures.clear(); visit('recall'); await player.show(); }")
    assert page.evaluate(INK, "#stage")["share"] == 0
    card.evaluate("card => card.restoreContext()")
    page.wait_for_function(f"({INK})('#stage').share > .01")
    page.wait_for_function(ICONS)


def check_poses(page):
    """Without a graphics card, helpers still move their feet when they walk and swing a hammer when they work."""
    page.evaluate(PLAY, "pstack-swarm")
    frames = page.evaluate("""async () => {
      const seen = new Set();
      while (player.state === 'playing') {
        player.scene.tick(50);
        for (let i = 0; i < 12; i++) await null;
        for (const {skin} of player.scene.helpers)
          seen.add(POSES[4 * skin.style.getPropertyValue('--r') + Number(skin.style.getPropertyValue('--c'))]);
      }
      return [...seen];
    }""")
    assert {"walk-a", "walk-b", "build-a", "build-b"} <= set(frames), frames
    # Every pose has its place in the sheet, with nothing cut off.
    cut = page.evaluate("""async () => {
      const cut = [];
      for (const name of ['helper-amber', ...Object.keys(AGENTS).map(tool => 'agent-' + tool)]) {
        const body = skin(name), sheet = new Image();
        body.style.width = '100px';
        document.body.append(body);
        sheet.src = getComputedStyle(body).backgroundImage.slice(5, -2);
        await sheet.decode();
        const wide = sheet.width / 4, high = sheet.height / 4, pen = new OffscreenCanvas(sheet.width, sheet.height).getContext('2d');
        if (Math.abs(100 / body.offsetHeight - wide / high) > .03) cut.push(name + ' se estira');
        body.remove();
        pen.drawImage(sheet, 0, 0);
        POSES.forEach((pose, n) => {
          const {data} = pen.getImageData(n % 4 * wide, Math.floor(n / 4) * high, wide, high), solid = (x, y) => data[(y * wide + x) * 4 + 3] > 60;
          if ([...Array(wide).keys()].some(x => solid(x, 0) || solid(x, high - 1)) || [...Array(high).keys()].some(y => solid(0, y) || solid(wide - 1, y))) cut.push(name + ' ' + pose);
        });
      }
      return cut;
    }""")
    assert not cut, cut


def check_props(page):
    """Every prop shows its own drawing, with enough room around it that no browser blends in the next one."""
    crowded = page.evaluate("""async () => {
      const sheet = new Image();
      sheet.src = 'assets/stage/props.webp';
      await sheet.decode();
      const brush = new OffscreenCanvas(sheet.width, sheet.height).getContext('2d');
      brush.drawImage(sheet, 0, 0);
      const drawn = (x, y, w, h) => w > 0 && h > 0 && brush.getImageData(x, y, w, h).data.some((v, i) => i % 4 === 3 && v > 8);
      return PROPS.filter(name => {
        const prop = sprite(name);
        prop.style.width = '100px';
        document.body.append(prop);
        const style = getComputedStyle(prop);
        const [w, h] = style.backgroundSize.split(' ').map(v => 100 * 100 / parseFloat(v));
        const [x, y] = style.backgroundPosition.split(' ').map((v, i) => parseFloat(v) * (100 - [w, h][i]) / 100);
        prop.remove();
        const box = [x * sheet.width / 100, y * sheet.height / 100, w * sheet.width / 100, h * sheet.height / 100].map(Math.round);
        const [left, top, wide, tall] = box, room = 10;
        const start = Math.max(0, left - room), above = Math.max(0, top - room);
        return !drawn(...box) || drawn(start, above, left - start, tall + top - above + room) || drawn(left + wide, above, room, tall + top - above + room)
          || drawn(start, above, wide + left - start + room, top - above) || drawn(start, top + tall, wide + left - start + room, room);
      });
    }""")
    assert not crowded, crowded


def check_player(page, lang):
    """The reader controls the animation."""
    page.evaluate(PLAY, "tdd")
    play = page.locator("#play")
    names = ("Pausar", "Seguir", "Repetir") if lang == "es" else ("Pause", "Resume", "Replay")
    expect(play).to_have_accessible_name(names[0])
    page.wait_for_function("player.scene.time > 150")
    play.click()
    expect(play).to_have_accessible_name(names[1])
    before = page.evaluate("player.scene.time")
    page.wait_for_timeout(250)
    assert page.evaluate("player.scene.time") == before
    play.click()
    page.wait_for_function("t => player.scene.time > t", arg=before)
    steps = page.locator("#steps button")
    steps.last.click()
    expect(steps.last).to_have_attribute("aria-current", "step")
    page.evaluate(WATCH, "#stage")
    expect(play).to_have_accessible_name(names[2])
    play.click()
    expect(steps.first).to_have_attribute("aria-current", "step")


def check_sound(page, lang, quiet):
    """Nothing sounds until the reader asks. Then both stages do, live, and one touch silences them."""
    button, stage = page.locator("#sound"), page.locator("#stage")
    ask, hush = ("Activar sonido", "Silenciar") if lang == "es" else ("Turn sound on", "Mute")
    boxes = page.locator("#stage input[type=checkbox]")
    page.evaluate("async () => { visit('poteto-mode'); await player.show(); }")
    expect(button).to_have_accessible_name(ask)
    boxes.first.click()
    assert page.evaluate("opened") == 0
    # With the story already over, it starts again so there is something to hear.
    button.click()
    expect(button).to_have_accessible_name(hush)
    expect(stage).to_have_attribute("data-state", "done" if quiet else "playing")
    if quiet:
        # With nothing left to hear, the loudspeaker rests. The next sound wakes it up.
        page.wait_for_function("band.context.state === 'suspended'")
    page.evaluate(PLAY, "tdd")
    assert page.evaluate(LISTEN, 1500) > .02
    # What the reader does sounds too, also after skipping to the end. Skipped steps do not.
    heard = page.evaluate_handle("() => { const heard = [], {play} = band; band.play = (name, ...more) => { heard.push(name); play.call(band, name, ...more); }; return heard; }")
    page.evaluate("async heard => { visit('poteto-mode'); heard.length = 0; await player.show(); }", heard)
    assert heard.evaluate("heard => heard.length") == 0, heard.json_value()
    boxes.nth(1).click()
    assert heard.json_value()[:2] == ["tap", "check"], heard.json_value()
    act = """async ([heard, name]) => {
      const actor = name === 'duo' ? duo : cards.get(name).querySelector('.stage').player;
      actor.play();
      heard.length = 0;
      for (let n = 0; n < 60; n++) {
        actor.scene.tick(50);
        for (let i = 0; i < 12; i++) await null;
      }
      actor.show();
      return heard.length;
    }"""
    assert page.evaluate(act, [heard, "duo"]) > 5 and page.evaluate(act, [heard, "tdd"]) == 0
    button.click()
    expect(button).to_have_accessible_name(ask)
    page.wait_for_function("band.context.state === 'suspended'", timeout=1500)
    heard.evaluate("heard => { heard.length = 0; }")
    boxes.nth(1).click()
    assert heard.json_value() == [], heard.json_value()
    # The same loudspeaker comes back as often as the reader likes.
    button.click()
    button.click()
    assert page.evaluate("opened") == 1
    # A noise that several make at once is heard as one. Notes come one after the other, like a strum, and each thing that is finished ends higher than the one before.
    struck, lasts = page.evaluate(CROWD, ["hammer", "step", "hop"])
    assert struck == {"hammer": 2, "step": 2, "hop": 3}, struck
    assert lasts[0] < lasts[1] < lasts[2] and lasts[3] == lasts[0], lasts
    # What shakes rattles as it swings, for as long as it lasts.
    assert page.evaluate(SHAKE, 420) == page.evaluate(SHAKE, 2600) == 6
    # The busiest stories stay clear of the ceiling, and none is lost in the background.
    for slug in ("pstack-swarm", "sharpen", "in-your-own-words"):
        level = page.evaluate(TAPE, slug)
        assert .1 < level["peak"] < .8 and .005 < level["loud"] < .2, (slug, level)


def check_shared_sound(context, base, lang, quiet):
    """A link can ask for sound. It is on from the start, and the story waits for the touch that browsers need to let it out."""
    page = context.new_page()
    page.set_default_timeout(8000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    stage, button, language = (page.locator(part) for part in ("#stage", "#sound", "#language"))
    invitation, offer = (page.locator(part).get_by_role("button", name="Ver con sonido" if lang == "es" else "Play with sound")
                         for part in ("#stage", "#duo"))
    ask, hush = ("Activar sonido", "Silenciar") if lang == "es" else ("Turn sound on", "Mute")
    link = f"{base}/index.html?lang={lang}&example=tdd&sound=on#ejemplos"

    def arrive():
        page.goto("about:blank")
        page.goto(link)
        page.wait_for_function("workshop?.ready !== false")
        expect(button).to_have_accessible_name(hush)

    arrive()
    # The invitation is still there once the workshop opens. Until the first touch, nothing moves or sounds.
    expect(invitation).to_be_in_viewport(ratio=1)
    page.wait_for_timeout(300)
    expect(stage).to_have_attribute("data-state", "paused")
    assert page.evaluate("[player.slug, player.step, band.context.state]") == ["tdd", 0, "suspended"]
    # The other stage waits as well. Its sounds would pile up and come out all at once.
    assert page.evaluate("[duo.state, duo.step]") == ["paused", 0]
    stage.click(position={"x": 30, "y": 200})
    expect(invitation).to_have_count(0)
    expect(stage).to_have_attribute("data-state", "playing")
    expect(button).to_have_accessible_name(hush)
    expect(button).to_be_focused()
    assert page.evaluate(LISTEN, 1500) > .02
    assert page.url == link, page.url
    # Copying the address shares the example on stage as it is heard, in either language.
    page.locator("#next").click()
    assert "example=interrogate&sound=on" in page.url, page.url
    visits = page.evaluate("history.length")
    for on in (False, True):
        button.click()
        for address in (page.url, language.get_attribute("href")):
            assert ("sound=on" in address) == on and "example=interrogate" in address, address
        # The other links open a new tab in silence.
        assert page.locator("a[href*='sound=on']").count() == on
    assert page.evaluate("history.length") == visits
    # Going back leaves the loudspeaker as it is, and the address says so.
    button.click()
    page.go_back()
    expect(stage).to_have_attribute("data-scene", "tdd")
    expect(button).to_have_accessible_name(ask)
    assert "example=tdd" in page.url and "sound" not in page.url, page.url
    # The first touch can land anywhere. Only a reader who prefers less motion has to press play.
    for start, step, still in (("#play", 0, False), ("#steps li:nth-child(2) button", 1, True), ("#next", 0, True), ("#mission", 0, True)):
        arrive()
        page.locator(start).click()
        expect(invitation).to_have_count(0)
        expect(button).to_have_accessible_name(hush)
        assert "sound=on" in page.url, (start, page.url)
        if quiet and still:
            continue
        assert page.evaluate("[player.state, player.step]") == ["playing", step], start
        assert page.evaluate(LISTEN, 1500) > .02, start
    # A link to a case offers its own story, and only that one is heard.
    open_link(page, link.replace("tdd", "arreglar").replace("ejemplos", "flujo"))
    page.wait_for_function("workshop?.ready !== false")
    assert offer.evaluate(IN_SIGHT)
    # Every stage offers the same button, with its words on one line.
    sizes = page.evaluate("[...document.querySelectorAll('.invitation')].map(el => [el.offsetWidth, el.offsetHeight])")
    assert len(sizes) == 3 and all(size == sizes[0] for size in sizes), sizes
    # The comparison waits as one. Its first stage has no button of its own, but it is in the shade too.
    shade = "getComputedStyle(document.querySelector('#uno'), '::after').content !== 'none'"
    assert page.evaluate(shade)
    assert page.evaluate("[duo.slug, duo.state, duo.step, band.context.state]") == ["arreglar", "paused", 0, "suspended"]
    offer.click()
    expect(offer).to_have_count(0)
    expect(page.locator("#play-case")).to_be_focused()
    assert page.evaluate("duo.state") == "playing"
    assert page.evaluate(LISTEN, 1500) > .02
    assert page.evaluate("player.scene.time") == 0
    assert not page.evaluate(shade)
    # Whoever starts with the loudspeaker wants silence.
    arrive()
    button.click()
    expect(button).to_have_accessible_name(ask)
    expect(invitation).to_have_count(0)
    expect(stage).to_have_attribute("data-state", "done" if quiet else "playing")
    assert "sound" not in page.url and page.evaluate("band.context.state") == "suspended", page.url
    # Something else can hold the loudspeaker when the link opens, like a phone call. The first touch tries again.
    page.add_init_script("window.busy = true")
    arrive()
    invitation.click()
    assert page.evaluate(LISTEN, 800) > .02
    page.close()
    assert not errors, errors


def check_free_sound(context, base, lang, quiet):
    """Some browsers let a page play on its own. Then a link that asks for sound needs no touch at all."""
    page = context.new_page()
    page.add_init_script("window.touched = true")
    page.goto(f"{base}/index.html?lang={lang}&example=tdd&sound=on#ejemplos")
    expect(page.locator("#sound")).to_have_accessible_name("Silenciar" if lang == "es" else "Mute")
    expect(page.locator(".invitation")).to_have_count(0)
    expect(page.locator("#stage")).to_have_attribute("data-state", "done" if quiet else "playing")
    assert quiet or page.evaluate(LISTEN, 1500) > .02
    page.close()


def check_voice(page, lang, live):
    """Everyone talks with a voice of their own. The words appear as they are heard, and the mouth follows them."""
    talks = page.evaluate(TALK, "in-your-own-words")
    # One sound for each syllable, as anyone would count them.
    assert [len(talk["beats"]) for talk in talks] == ([14, 16, 1, 8] if lang == "es" else [12, 10, 1, 6]), talks
    # Nobody says the first u of "quiero".
    assert talks[0]["beats"][0]["mouth"] == ("ie" if lang == "es" else "i"), talks[0]
    for talk, who in zip(talks, ("you", "green", "you", "green")):
        beats = talk["beats"]
        assert {beat["who"] for beat in beats} == {who}, talk
        assert abs(beats[0]["time"] - talk["first"]) <= 60 and 0 <= talk["last"] - beats[-1]["time"] <= 300, talk
        # Questions end going up. The rest comes down.
        assert (beats[-1]["to"] > beats[-1]["from"]) == talk["text"].endswith("?"), talk
        if live:
            assert (talk["open"][0] > .5) == (who == "green") and talk["after"][0]["jaw"] < .15, talk
            # Whoever talks looks at the reader.
            assert who == "you" or talk["aside"][0] < 20, talk
    # The rest of the face keeps its mood: whoever doubts does not end with a smile.
    assert not live or page.evaluate(TALK, "technical-writing")[0]["after"][0]["smile"] < .3
    # And whoever has finished looks where it goes.
    assert not live or page.evaluate(TALK, "bro")[0]["astray"] < 25
    # Nobody can see a word before it is said, and then it appears in the place it already had.
    page.evaluate(PLAY, "bro")
    last, ink = [], []
    for ready in ("said > 8 && said < all", "said === all && ++still > 20"):
        last.append(page.evaluate("""async () => {
          const letters = """ + SAID + """, {scene, stage} = player, bubble = stage.querySelector('.bubble'), line = bubble.lastChild, all = line.textContent.length;
          if (player.state === 'paused') player.toggle();
          for (let n = 0, said = 0, still = 0; !(""" + ready + """); said = letters(bubble)) {
            if (n++ > 500) throw Error('El globo no termina de hablar');
            scene.tick(20);
            player.lean(.02);
            for (let i = 0; i < 12; i++) await null;
          }
          player.toggle();
          const word = new Range();
          word.setStartBefore(line.children[all - 7]);
          word.setEndAfter(line.lastChild);
          const {x, y, width, height} = word.getBoundingClientRect();
          return {x, y, width, height};
        }"""))
        ink.append(len(page.screenshot(clip=last[-1])))
    assert ink[0] < ink[1] / 2 and all(abs(last[0][side] - last[1][side]) < .5 for side in last[0]), (ink, last)
    amber, you, green, robot = [page.evaluate(VOICE, ["say", {"who": who}]) for who in ("amber", "you", "green", "robot")]
    assert 120 < amber["pitch"] * 1.15 < you["pitch"] < green["pitch"] / 1.15 < 400, (amber, you, green)
    # Talk stays below the work, and nobody whispers.
    hammer = page.evaluate(VOICE, ["hammer", {"who": "green", "deep": 1}])
    codex, claude, antigravity = [page.evaluate(VOICE, ["say", {"who": "green", "agent": agent}]) for agent in ("codex", "claude", "antigravity")]
    for voice in (amber, you, green, robot, codex, claude, antigravity):
        assert .2 * hammer["loud"] < voice["loud"] < hammer["loud"], (voice, hammer)
    # A line is heard from its first syllable to the last.
    for who in ({"who": "you"}, {"who": "robot"}, *({"who": "green", "agent": agent} for agent in ("codex", "claude", "antigravity"))):
        said = page.evaluate(LINE, [talks[1]["text"], who])
        assert len(said) > 5 and min(said) > .2 * max(said), (who, said)
    # Each agent has a voice of its own. From the lowest to the highest there are at least four notes between one and the next, and the reader is among them.
    ladder = [codex, you, claude, antigravity]
    assert all(high["pitch"] > 1.26 * low["pitch"] for low, high in zip(ladder, ladder[1:])), ladder


def check_hands_on(page, lang):
    """Examples you can try use real controls, once the story ends."""
    page.evaluate(PLAY, "poteto-mode")
    boxes = page.locator("#stage input[type=checkbox]")
    hint = page.locator("#hint")
    assert page.locator("#stage .layer").evaluate("el => el.inert")
    expect(hint).not_to_be_visible()
    page.evaluate(WATCH, "#stage")
    assert not page.locator("#stage .layer").evaluate("el => el.inert")
    expect(hint).to_be_visible()
    expect(hint).to_contain_text("Marca el pan" if lang == "es" else "Check the bread")
    expect(boxes).to_have_count(3)
    left = page.locator("#stage .list output em")
    expect(left).to_have_text("3")
    boxes.first.focus()
    page.keyboard.press("Space")
    expect(left).to_have_text("2")
    page.keyboard.press("Space")
    expect(left).to_have_text("3")
    # The text examples have nothing to press, so they stay out of the way.
    page.evaluate(PLAY, "unslop")
    page.evaluate(WATCH, "#stage")
    assert page.locator("#stage .layer").evaluate("el => el.inert")


def check_finder(page, lang, quiet):
    """The overview is a dictionary of the 36 commands and the four original skills, with every phrase in this language."""
    cards = page.locator("#results li")
    query = page.locator("#query")
    query.scroll_into_view_if_needed()
    expect(cards).to_have_count(40)
    missing = page.evaluate("""lang => [...document.querySelectorAll('#results li')].flatMap(card => {
      const slug = card.querySelector('a').dataset.example;
      return ['/' + slug, ...commands[slug][lang]].filter(text => !card.innerText.includes(text));
    })""", lang)
    assert not missing, missing
    # The first phrase is the one its example says.
    unsaid = page.evaluate("""lang => [...document.querySelectorAll('#results li')].flatMap(card => {
      const slug = card.querySelector('a').dataset.example, phrase = card.querySelector('q').textContent;
      return examples[slug].say[lang].toLowerCase().includes(phrase.toLowerCase()) ? [] : [slug + ': ' + phrase];
    })""", lang)
    assert not unsaid, unsaid
    # Each card shows how its story ends and plays it under the pointer.
    query.hover()
    preview = cards.nth(1).locator(".stage")
    expect(preview).to_have_attribute("data-state", "done")
    cards.nth(1).hover()
    expect(preview).to_have_attribute("data-state", "done" if quiet else "playing")
    query.hover()
    expect(preview).to_have_attribute("data-state", "done")
    for slug in page.evaluate("ids"):
        query.fill(page.evaluate("([slug, lang]) => examples[slug].say[lang]", [slug, lang]))
        expect(cards.first.locator("> a")).to_have_attribute("data-example", slug)
    for term, slug in [("quiero hacer un video" if lang == "es" else "I want to make a video", "ketchup-video"),
                       ("ponme al día" if lang == "es" else "catch me up", "ketchup")]:
        query.fill(term)
        expect(cards.first.locator("> a")).to_have_attribute("data-example", slug)
    # One phrase is enough, whatever else the sentence says. Dictation may skip an accent.
    for term, slug in [("ya volví del almuerzo, PONME AL DIA porfa", "ketchup"), ("I was away all week, so catch me up please", "ketchup")]:
        query.fill(term)
        expect(cards.first.locator("> a")).to_have_attribute("data-example", slug)
        expect(page.locator("#count")).to_have_text("1 comando" if lang == "es" else "1 command")
    # With other words, the page offers the closest ones. It knows many of the ways in which people ask for each command.
    lost = page.evaluate("ids.flatMap(slug => examples[slug].also[lang].split(', ').filter(way => !findTasks(way).found.slice(0, 3).includes(slug)))")
    assert not lost, lost
    # A title copied from the page leads to its own command.
    lost = page.evaluate("ids.filter(slug => findTasks(examples[slug].task[lang]).found[0] !== slug)")
    assert not lost, lost
    for term, slug in ([("no entiendo cómo baja el número cuando marco algo", "how"), ("divide la tarea entre dos agentes", "pstack-swarm"),
                        ("los videos", "ketchup-video"), ("no entiendo", "bro"), ("oye, ¿cómo vamos?", "ketchup"), ("hazlo más rápido", "pstack-swarm"),
                        ("ayúdame a escribir la guía", "technical-writing"), ("no funciona", "correct")] if lang == "es" else
                       [("explain what this function does", "how"), ("divide this task between two agents", "pstack-swarm"),
                        ("the videos", "ketchup-video"), ("I don't understand", "bro"), ("so, how is it going?", "ketchup"), ("do it faster", "pstack-swarm"),
                        ("help me write the guide", "technical-writing"), ("it doesn’t work", "correct")]):
        query.fill(term)
        expect(cards.first.locator("> a")).to_have_attribute("data-example", slug)
        assert cards.count() <= 3, term
        expect(page.locator("#count")).to_have_text("Lo más parecido" if lang == "es" else "Closest matches")
    query.fill("/ketchup-video")
    expect(cards).to_have_count(1)
    query.fill("xxxxzz")
    expect(page.locator("#count")).to_contain_text("Sin resultados" if lang == "es" else "No results")
    query.fill("")
    expect(cards).to_have_count(40)
    page.locator('#results a[data-example="recall"]').click()
    expect(page.locator("#stage")).to_have_attribute("data-scene", "recall")
    expect(page.locator("#stage")).to_be_in_viewport()


# The pictures of the first steps, with each of the two agents that can be in them. Returns the ones that look wrong:
# the agent is cut, stands still, or has a toy in front of its logo or its eyes.
ODD = """() => ['agent-claude', 'agent-codex'].flatMap(agent => {
  const look = mood => {
    const print = workshop.picture(`${agent} ${mood}`), {width, height} = print;
    return {print, width, height, dots: print.getContext('2d').getImageData(0, 0, width, height).data};
  };
  const face = ({dots}, i) => dots[i + 3] > 200 && (agent === 'agent-codex' ? Math.min(...dots.subarray(i, i + 3)) > 190 : Math.max(...dots.subarray(i, i + 3)) < 60);
  const seen = [...document.querySelectorAll('#start [data-busy]')].map(({dataset}) => dataset.busy);
  return [...new Set(seen)].flatMap(busy => {
    const wish = busy.split(' ')[0], picture = look(busy), {width, height, dots} = picture, odd = [];
    const solid = (x, y) => dots[4 * (y * width + x) + 3] > 40;
    if ([...Array(width).keys()].some(n => solid(n, 0) || solid(n, height - 1) || solid(0, n) || solid(width - 1, n))) odd.push('cut');
    if (look(wish).print.toDataURL() === look('idle').print.toDataURL()) odd.push('still');
    const alone = look(wish === 'carry' && agent === 'agent-codex' ? 'point' : wish);
    let all = 0, left = 0;
    for (let i = 0; i < dots.length; i += 4) if (face(alone, i)) all++, left += face(picture, i);
    if (all < 200 || left < .98 * all) odd.push(`covered ${left} of ${all}`);
    return odd.map(what => `${agent} ${busy}: ${what}`);
  });
})"""


def check_start(page, lang, live):
    """Three everyday messages get someone started. Next to each one is the brief it turns into."""
    page.evaluate("scrollTo(0, 0)")
    page.locator('.nav-actions a[href="#empezar"]').click()
    expect(page.locator("#empezar h2")).to_be_in_viewport()
    steps = page.locator("#start > li")
    expect(steps).to_have_count(3)
    expect(steps.first.locator(".said p")).to_contain_text("github.com/ordenador/agentic-playbook")
    expect(steps.nth(1).locator("mark")).to_have_text("Reparte el trabajo" if lang == "es" else "Split the work")
    # The first step says where to paste its message, with the logo of each tool.
    assert steps.first.locator("header [data-toy]").evaluate_all("spots => spots.map(spot => [spot.dataset.toy, spot.nextSibling.textContent.trim()])") == [
        ["agent-claude", "Claude Code"], ["agent-codex", "Codex"]]
    # In every picture of a step the agent is busy with something else.
    busy = page.locator("#start [data-busy]")
    assert busy.count() == 4 + page.locator("#everyday button").count()
    for step in steps.all():
        pictures = step.locator("[data-busy]").evaluate_all("spots => spots.map(({firstChild: picture}) => picture.toDataURL?.() ?? picture.style.cssText + picture.innerHTML)")
        assert len(set(pictures)) == len(pictures), step.inner_text()
    if live:
        odd = page.evaluate(ODD)
        assert not odd, odd
    else:
        # Without a graphics card it strikes the same pose, with its toy at hand and below its face.
        wrong = busy.evaluate_all("""spots => spots.map(({dataset, firstChild: body}) => {
          const [agent, wish, toy] = dataset.toy.split(' '), cell = ({style}) => ['--c', '--r'].map(at => Number(style.getPropertyValue(at)));
          const [column, row] = cell(body), pose = POSES[4 * row + column], [prop] = body.children, frame = body.getBoundingClientRect(), box = prop?.getBoundingClientRect();
          const expected = wish === 'carry' && agent === 'agent-codex' ? 'point' : wish;
          const fits = !toy ? !prop : cell(prop).join() === cell(sprite(toy)).join() && box.width > .2 * frame.width
            && box.left >= frame.left && box.right <= frame.right && box.top >= frame.top + .6 * frame.height && box.bottom <= frame.bottom + 1;
          return pose !== expected || !fits ? [dataset.toy, pose, toy, box?.width] : undefined;
        }).filter(Boolean)""")
        assert not wrong, wrong
    # The agents also fit in the small pictures, here and on their buttons.
    cut = page.locator("#start header canvas, #agent canvas").evaluate_all("""pictures => pictures.filter(picture => {
      const {width, height} = picture, pixels = picture.getContext('2d').getImageData(0, 0, width, height).data;
      const solid = (x, y) => pixels[(y * width + x) * 4 + 3] > 40;
      return [...Array(width).keys()].some(n => solid(n, 0) || solid(n, height - 1) || solid(0, n) || solid(width - 1, n));
    }).length""")
    assert not cut, cut
    # Each agent of the swarm gets its own part, and says how it comes back. Side by side, the three line up.
    parts = [text.strip() for text in steps.nth(1).locator(".got li").all_inner_texts()]
    assert len(parts) == 3 and all(len(part.split("\n")) == 2 for part in parts), parts
    rows = steps.nth(1).locator(".got li").evaluate_all("parts => parts.map(part => [...part.children].map(el => Math.round(el.getBoundingClientRect().top)).join())")
    assert len(set(rows)) == (1 if page.viewport_size["width"] > 760 else 3), rows
    readme = (ROOT / ("README.es.md" if lang == "es" else "README.md")).read_text(encoding="utf8")
    for i in range(2):
        message = steps.nth(i).locator(".said p").inner_text()
        steps.nth(i).locator(".copy-request").click()
        assert page.evaluate("navigator.clipboard.readText()") == message in readme, message

    phrases = page.locator("#everyday button")
    assert phrases.count() >= 6
    place = page.locator("#comandos").evaluate("el => el.getBoundingClientRect().top + scrollY")
    for turn in [steps.nth(1), *phrases.all()]:
        if turn.evaluate("el => el.matches('button')"):
            turn.click()
            expect(turn).to_have_attribute("aria-pressed", "true")
            # It can still be read with the pointer on it.
            ink, paper = turn.evaluate("el => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor]")
            assert turn.evaluate("el => el.matches(':hover')") and ink != paper, (turn.inner_text(), ink)
            expect(page.locator("#everyday [aria-pressed=true]")).to_have_count(1)
            expect(steps.nth(2).locator(".turn:visible")).to_have_count(1)
            said, turn = turn.inner_text(), steps.nth(2).locator(".turn:visible")
            assert said in turn.locator("mark").all_inner_texts(), said
        # What someone says never names a command, and always holds a phrase the agent listens for.
        opened, message = turn.locator("a[data-example]"), turn.locator(".said p").inner_text()
        slug = opened.get_attribute("data-example")
        assert "/" not in message and opened.inner_text() == "/" + slug, message
        known = page.evaluate("([slug, lang]) => commands[slug][lang].map(phrase => phrase.toLowerCase())", [slug, lang])
        marks = [text.lower() for text in turn.locator("mark").all_inner_texts()]
        assert marks and all(text in known for text in marks), (slug, marks)
        assert page.evaluate("message => findTasks(message).found[0]", message) == slug, message
        # The brief says a good deal more than the message, and nothing below moves to make room for it.
        assert len(turn.locator(".got").inner_text().split()) > 2 * len(message.split()), message
        assert abs(page.locator("#comandos").evaluate("el => el.getBoundingClientRect().top + scrollY") - place) < 1, slug
    no_sideways_scroll(page)
    opened.click()
    expect(page.locator("#stage")).to_have_attribute("data-scene", slug)
    expect(page.locator("#stage")).to_be_in_viewport(ratio=.5)


# Whatever moves in the first steps waits for LOOK, which goes to a moment and says what can be seen then.
HOLD = """() => {
  const {animate} = Element.prototype, later = setTimeout, real = convert;
  Object.assign(window, {moves: [], words: []});
  Element.prototype.animate = function (...how) {
    const move = animate.apply(this, how);
    move.pause();
    moves.push(move);
    return move;
  };
  convert = turn => {
    window.setTimeout = (say, ms) => words.push([ms, say]);
    real(turn);
    window.setTimeout = later;
  };
}"""
LOOK = """ms => {
  for (const move of moves) move.currentTime = ms;
  for (const [at, say] of words.splice(0)) at <= ms ? say() : words.push([at, say]);
  const [list, turn] = [document.querySelector('#start ul'), document.querySelector('.pile .on')], [said, brief] = turn.querySelectorAll('p');
  const hidden = line => [...unsaid].filter(word => line.contains(word.startContainer)).map(String).join(' ').length;
  const place = part => { const {left, top} = part.getBoundingClientRect?.() ?? part; return [left, top].map(Math.round); };
  const flyer = turn.querySelector('.flyer');
  return {
    agents: [...list.querySelectorAll('[data-busy]')].map(place),
    parts: [...list.querySelectorAll('strong, span')].map(el => Number(getComputedStyle(el).opacity)),
    said: hidden(said), brief: hidden(brief), lit: Math.min(...[...said.querySelectorAll('mark')].map(mark => parseFloat(getComputedStyle(mark).backgroundSize))),
    plain: [...said.querySelectorAll('mark')].every(mark => getComputedStyle(mark).color === getComputedStyle(said).color),
    opened: Number(getComputedStyle(turn.querySelector('.got b')).opacity),
    flyer: flyer && Number(getComputedStyle(flyer).opacity) ? place(flyer) : null,
    known: place(said.querySelector('mark').getClientRects()[0]), command: place(turn.querySelector('.got a')),
    still: [turn, said.parentNode, brief.parentNode, said, brief, document.querySelector('#comandos')].map(place).join()
  };
}"""


# Where the words of the chosen phrase and of its brief are.
WORDS = """() => [...document.querySelectorAll('.pile .on p')].map(line => {
  const range = document.createRange();
  range.selectNodeContents(line);
  const {x, y, width, height} = range.getBoundingClientRect();
  return {x, y, width, height};
})"""


def check_first_look(context, base, lang, quiet):
    """The first time a step comes into view, it shows what happens to its message: one agent turns into three, and what you say into a brief."""
    page = context.new_page()
    page.set_default_timeout(8000)
    page.goto(f"{base}/index.html?lang={lang}")
    page.wait_for_function("workshop?.ready !== false")
    page.evaluate("() => { pace.frame = () => false; }")
    page.evaluate(HOLD)
    # The step comes in from below, and the next one is still out of sight.
    show = lambda part: page.locator(part).evaluate("el => el.scrollIntoView({block: 'end', behavior: 'instant'})")
    if quiet:
        # For readers who prefer less motion, everything is there from the start.
        for part in ("#start ul", ".pile"):
            show(part)
            page.wait_for_timeout(300)
        page.locator("#everyday button").nth(1).click()
        assert page.evaluate("[moves.length, words.length, unsaid.size]") == [0, 0, 0]
        return page.close()

    # One agent steps aside and there are three. Each one takes its part to its own place.
    assert not page.evaluate("moves.length")
    show("#start ul")
    page.wait_for_function("moves.length")
    first, last = page.evaluate(LOOK, 0), page.evaluate(LOOK, 60000)
    assert first["agents"] == [last["agents"][0]] * 3 and len({tuple(place) for place in last["agents"]}) == 3, (first, last)
    assert set(first["parts"]) == {0} and set(last["parts"]) == {1}, (first, last)

    page.evaluate("() => { moves.length = 0; }")
    show(".pile")
    page.wait_for_function("moves.length")
    for again in (False, True):
        # Touching a phrase shows it too, even if it is the one already there.
        if again:
            page.locator("#everyday [aria-pressed=true]").click()
        # What nobody has said yet cannot be seen: a picture of an empty place weighs next to nothing.
        weigh = lambda: [len(page.screenshot(clip=words)) for words in page.evaluate(WORDS)]
        page.evaluate(LOOK, 0)
        empty = weigh()
        seen = [page.evaluate(LOOK, ms) for ms in range(0, 9000, 60)]
        first, last, full = seen[0], seen[-1], weigh()
        assert all(3 * before < after for before, after in zip(empty, full)), (empty, full)
        assert first["said"] and first["brief"] and not (first["lit"] or first["opened"] or first["flyer"]), first
        assert not (last["said"] or last["brief"] or last["flyer"]) and last["lit"] == 100 and last["opened"] == 1, last
        for now in seen:
            # First comes the whole message, then its known words light up, travel to the agent and open the command. The brief comes at the end.
            assert not (now["lit"] and now["said"]) and not (now["flyer"] and now["lit"] < 100) and now["plain"] == (now["lit"] == 0), now
            assert not (now["opened"] and now["lit"] < 100) and not (now["brief"] < first["brief"] and now["opened"] < 1), now
        trip = [now["flyer"] for now in seen if now["flyer"]]
        gap = lambda a, b: max(abs(x - y) for x, y in zip(a, b))
        assert len(trip) > 3 and gap(trip[0], first["known"]) < 3 and gap(trip[-1], first["command"]) < 12, (trip, first)
        # Every word is in its place from the start, so nothing moves around it.
        assert len({now["still"] for now in seen}) == 1, {now["still"] for now in seen}
    # Whoever changes their mind halfway sees only the last one, even if it is the same phrase again.
    for phrase in (1, 2, 2):
        page.evaluate(LOOK, 900)
        page.locator("#everyday button").nth(phrase).click()
    expect(page.locator(".pile .on .flyer")).to_have_count(1)
    last = page.evaluate(LOOK, 60000)
    assert not (last["said"] or last["brief"]) and page.evaluate("unsaid.size") == 0, last
    page.close()


def check_cards(page):
    """A card is the same scene in miniature. No style from the page around it gets inside."""
    odd = page.evaluate("""async () => {
      const big = document.querySelector('#stage'), odd = [];
      const look = stage => [...stage.querySelectorAll('.layer *')].filter(el => el.firstChild?.nodeType === 3).map(el => {
        const style = getComputedStyle(el);
        return {text: [el.textContent, style.color, style.backgroundColor].join(' · '),
          sizes: [style.fontSize, style.paddingLeft].map(size => 100 * parseFloat(size) / stage.clientWidth)};
      });
      const same = (a, b) => a.text === b?.text && a.sizes.every((size, i) => Math.abs(size - b.sizes[i]) < .1);
      for (const link of document.querySelectorAll('#results a')) {
        const card = link.closest('li').querySelector('.stage');
        await Promise.all([player.load(link.dataset.example, {play: false}), card.player.show()]);
        const small = look(card);
        odd.push(...look(big).filter((el, i) => !same(el, small[i])).map(el => link.dataset.example + ': ' + el.text));
      }
      return odd;
    }""")
    assert not odd, "\n".join(odd)


# Both stories on one clock, moved by hand. Says when each stage has its three things ready, when its story ends
# and how many helpers it has.
RACE = """async () => {
  pair.play();
  const both = [pair.other, pair], scenes = both.map(({scene}) => scene), ready = [], ends = [];
  for (let n = 1; both.some(({state}) => state === 'playing'); n++) {
    if (n > 600) throw Error('La comparación no termina');
    for (const scene of scenes) scene.tick(50);
    for (let i = 0; i < 12; i++) await null;
    both.forEach(({state}, i) => {
      if (scenes[i].layer.querySelectorAll('.part[data-tone=ok]').length === 3) ready[i] ??= n * 50;
      if (state === 'done') ends[i] ??= n * 50;
    });
  }
  return {ready, ends, helpers: scenes.map(({helpers}) => helpers.length)};
}"""


# The comparison is in sight, and so is the table with the cases if it is asked for. Both start at once. Later the reader goes to the cases.
# Returns what is heard: who makes it, what and when.
FLOOR = """async after => {
  const stages = {uno: pair.other, varios: pair, duo}, heard = [], real = hear;
  let who, time = 0;
  hear = name => heard.push([who, name, time]);
  await player.show();
  const seen = Object.values(stages).map(stage => [stage, stage.visible]);
  for (const [stage] of seen) {
    if (stage.state === 'playing') await stage.show();
    Object.assign(stage, {visible: true, wake() {}});
  }
  pair.play();
  if (after) duo.play();
  for (; time < 15000; time += 20) {
    if (after && time === after) duo.toggle(), duo.toggle();
    for (const [name, stage] of Object.entries(stages)) {
      who = name;
      if (stage.state === 'playing') stage.scene.tick(20);
      for (let i = 0; i < 12; i++) await null;
    }
  }
  hear = real;
  for (const [stage, visible] of seen) {
    stage.visible = visible;
    delete stage.wake;
  }
  return heard;
}"""


def check_pair(page, lang, quiet):
    """One agent or several. The same request plays on two stages at once, and only its last sentence changes."""
    ways, starts = page.locator(".versus > *"), []
    expect(ways).to_have_count(2)
    for way, slug in zip(ways.all(), ("poteto-mode", "pstack-swarm")):
        message, said = way.locator(".said p").inner_text(), way.locator("mark")
        expect(said).to_have_count(1)
        # The sentence that changes is one of the phrases that open the command.
        phrase = said.inner_text()
        assert phrase.lower() in page.evaluate("([slug, lang]) => commands[slug][lang]", [slug, lang]), (slug, phrase)
        assert message.endswith(phrase + "."), message
        starts.append(message.removesuffix(phrase + "."))
        assert "/" not in message and way.locator(f"a[data-example={slug}]").inner_text() == "/" + slug
    assert starts[0] == starts[1] != "", starts

    # On arrival those words look like the rest of the message. Then a marker runs over them. In the third step it waits for the whole message.
    if not quiet:
        looks = page.locator(".said mark:visible").evaluate_all("""marks => marks.filter(mark => !mark.closest('.pile')).map(mark => {
          const fresh = mark.cloneNode(true), look = getComputedStyle(fresh);
          mark.replaceWith(fresh);
          const {color} = look, [marker] = fresh.getAnimations();
          marker.currentTime = 550;
          return [fresh.textContent, color === getComputedStyle(fresh.parentNode).color, parseFloat(look.backgroundSize)];
        })""")
        assert len(looks) == 3 and all(alike and 10 < covered < 90 for _, alike, covered in looks), looks

    faults = [f"{lang} {stage} {fault}" for stage in ("#uno", "#varios") for fault in story_faults(page, stage)]
    assert not faults, "\n".join(faults)
    # Both end with the same things and at the same time, but three helpers have them ready long before one does.
    done = page.locator(".versus .stage").evaluate_all("stages => stages.map(stage => [...stage.querySelectorAll('.part[data-tone=ok]')].map(el => el.innerText.trim()))")
    assert len(done[0]) == 3 and done[0] == done[1], done
    race = page.evaluate(RACE)
    assert race["helpers"] == [1, 3] and abs(race["ends"][0] - race["ends"][1]) < 100, race
    assert race["ready"][1] < race["ready"][0] / 2, race
    # The team is heard first. Whoever works alone is heard while the team is quiet, and nobody misses its last two things.
    heard = page.evaluate(FLOOR, 0)
    team = [at for who, _, at in heard if who == "varios"]
    alone = [(name, at) for who, name, at in heard if who == "uno"]
    assert [who for who, name, _ in heard if name == "verdict"] == ["varios"] * 3 + ["uno"] * 2, heard
    assert not [(name, at) for name, at in alone if any(0 < at - other < 200 for other in team)], heard
    # Only one table is heard at a time: the first to start, until the reader goes to another. When that one ends, the first comes back.
    heard = page.evaluate(FLOOR, 4000)
    assert {who for who, _, at in heard if at < 4000} <= {"uno", "varios"}, heard
    ends = max(at for who, _, at in heard if who == "duo")
    assert {who for who, _, at in heard if 4000 < at < ends} == {"duo"}, heard
    assert {who for who, _, at in heard if at > ends} == {"uno", "varios"}, heard

    # On a phone the two stages fit on the screen together, and nothing moves until the second one is in sight.
    span = page.evaluate("document.querySelector('#varios').parentNode.getBoundingClientRect().bottom - document.querySelector('#uno').parentNode.getBoundingClientRect().top")
    assert span < 640, span
    button, clocks = page.locator("#play-pair"), "[pair.other, pair].map(({state, scene}) => [state, scene.time])"
    if quiet:
        page.evaluate("() => { pair.load(pair.slug); }")
        page.wait_for_function("[pair.other, pair].every(({state}) => state === 'done')")
        return
    page.evaluate("() => { scrollTo({top: 0, behavior: 'instant'}); pair.play(); }")
    page.wait_for_timeout(300)
    assert page.evaluate(clocks) == [["playing", 0], ["playing", 0]], page.evaluate(clocks)
    page.locator("#varios").evaluate("el => el.scrollIntoView({block: 'end', behavior: 'instant'})")
    page.wait_for_function("[pair.other, pair].every(({scene}) => scene.time > 600)")
    # One button stops both and lets both go on.
    button.click()
    before = page.evaluate(clocks)
    assert [state for state, _ in before] == ["paused"] * 2 and abs(before[0][1] - before[1][1]) < 120, before
    page.wait_for_timeout(250)
    assert page.evaluate(clocks) == before
    button.click()
    page.wait_for_function("before => [pair.other, pair].every(({state, scene}, i) => state === 'playing' && scene.time > before[i][1] + 100)", arg=before)
    # Each command leads to this comparison from its own example.
    for slug in ("poteto-mode", "pstack-swarm"):
        page.evaluate("slug => visit(slug)", slug)
        page.locator('#phrases a[href="#uno-o-varios"]').click()
        page.evaluate(SETTLE)
        assert page.locator("#uno-o-varios h2").evaluate(IN_SIGHT), slug
    page.evaluate("visit('tdd')")
    expect(page.locator('#phrases a[href="#uno-o-varios"]')).to_have_count(0)


def check_cases(page, lang):
    """When each one helps: every case has its own scene and only measured numbers."""
    cases = page.locator("#cases button")
    expect(cases).to_have_count(3)
    faults = []
    for i, slug in enumerate(["separar", "arreglar", "esperar"]):
        cases.nth(i).click()
        expect(cases.nth(i)).to_have_attribute("aria-expanded", "true")
        expect(page.locator("#cases [aria-expanded=true]")).to_have_count(1)
        expect(page.locator("#cases p:visible")).to_have_count(1)
        expect(page.locator("#duo")).to_have_attribute("data-scene", slug)
        page.evaluate("() => { duo.play(); }")
        faults += [f"{lang} {slug} {fault}" for fault in story_faults(page, "#duo")]
    assert not faults, "\n".join(faults)
    figures = page.locator("#mediciones").inner_text()
    for number in ("30–50", "90–95", "5"):
        assert number in figures, number


def check_video(page, lang, quiet):
    """You ask for a video, the agent films the app and the film closes the story. It runs, stops and sounds with the rest of it."""
    stage, button, video = (page.locator(part) for part in ("#stage", "#play", "#stage video"))
    film = "document.querySelector('#stage video')"
    page.evaluate("setSound(false)")
    for slug in ("poteto-help", "ketchup-video"):
        page.evaluate("slug => visit(slug)", slug)
        assert "video" in stage.locator(".you p").text_content(), slug
    if quiet:
        expect(stage).to_have_attribute("data-state", "done")
        assert video.evaluate("film => film.paused && film.controls")
    # Only the film uses the app.
    cues = page.evaluate("""async () => {
      const cues = [];
      player.play();
      player.scene.hear = name => cues.push(name);
      while (player.state === 'playing') {
        player.scene.tick(50);
        for (let i = 0; i < 12; i++) await null;
      }
      return cues;
    }""")
    assert "check" not in cues, cues
    expect(video).to_be_visible()
    assert (".en.mp4" in video.get_attribute("src")) == (lang == "en")
    assert video.get_attribute("aria-label").strip()
    # The loudspeaker rules the film from the first step. Safari only lets it be heard if pressing it changes something.
    page.evaluate("() => { player.play(); }")
    assert video.evaluate("film => film.muted")
    # It starts on its own, and one button stops everything.
    page.evaluate("() => { player.play(2); }")
    page.wait_for_function(film + ".currentTime > .2")
    assert video.evaluate("film => film.muted && !film.controls")
    button.click()
    page.wait_for_function(film + ".paused")
    expect(stage).to_have_attribute("data-state", "paused")
    page.locator("#sound").click()
    button.click()
    page.wait_for_function(f"!{film}.paused && !{film}.muted && {film}.webkitAudioDecodedByteCount > 0")
    # The pause key of a keyboard stops the film. The story stops with it.
    video.evaluate("film => film.pause()")
    expect(stage).to_have_attribute("data-state", "paused")
    button.click()
    page.wait_for_function(f"!{film}.paused")
    # It waits for whoever looks away.
    page.evaluate("scrollTo({top: 1e6, behavior: 'instant'})")
    page.wait_for_function(film + ".paused")
    expect(stage).to_have_attribute("data-state", "playing")
    stage.scroll_into_view_if_needed()
    page.wait_for_function(f"!{film}.paused")
    # It also waits behind another tab. Nothing is drawn there, so it cannot wait for the next frame to stop.
    tab = """hidden => {
      Object.defineProperty(document, 'hidden', {configurable: true, value: hidden});
      document.dispatchEvent(new Event('visibilitychange'));
      return document.querySelector('#stage video').paused;
    }"""
    assert page.evaluate(tab, True)
    page.evaluate(tab, False)
    page.wait_for_function(f"!{film}.paused")
    expect(stage).to_have_attribute("data-state", "playing")
    # The story ends with it, and then the reader has its controls.
    video.evaluate("film => { film.currentTime = film.duration - .3; }")
    expect(stage).to_have_attribute("data-state", "done")
    assert video.evaluate("film => film.ended && film.controls")
    # Whoever plays it again and then wants to hear it goes on from there.
    page.evaluate("setSound(false)")
    video.evaluate("film => { film.currentTime = 3; return film.play(); }")
    page.locator("#sound").click()
    assert video.evaluate("film => !film.paused && !film.muted && film.currentTime >= 3")
    expect(stage).to_have_attribute("data-state", "done")
    # The small stages keep quiet.
    assert page.evaluate("""async () => {
      const {player} = cards.get('ketchup-video').querySelector('.stage');
      player.look(true);
      player.play(2);
      while (!player.scene.film?.currentTime) await new Promise(requestAnimationFrame);
      const {muted} = player.scene.film;
      player.show();
      return muted;
    }""")
    # Nobody waits for a film that breaks, or that the browser refuses to play.
    page.evaluate("() => { player.play(2); }")
    page.wait_for_function(film + ".currentTime > .2")
    video.evaluate("film => film.dispatchEvent(new Event('error'))")
    expect(stage).to_have_attribute("data-state", "done")
    page.evaluate("""() => {
      const {play} = HTMLMediaElement.prototype;
      HTMLMediaElement.prototype.play = async () => { throw new DOMException('', 'NotAllowedError'); };
      player.play(2).then(() => { HTMLMediaElement.prototype.play = play; });
    }""")
    expect(stage).to_have_attribute("data-state", "done")
    assert video.evaluate("film => film.controls")
    # Another example takes the film away, and its voice with it.
    page.evaluate("() => { player.play(2); }")
    page.wait_for_function(film + ".currentTime > .2")
    gone = page.evaluate_handle(film)
    page.evaluate("() => { setSound(false); visit('bro'); }")
    expect(video).to_have_count(0)
    page.wait_for_function("film => film.paused", arg=gone)


# Once the page has loaded, the browser goes to the place in the address by itself. Only then is it known where a link lands.
SETTLE = """() => new Promise(resolve => {
  let y = scrollY, since = performance.now();
  const look = now => {
    if (scrollY !== y) [y, since] = [scrollY, now];
    if (now - since > 300) resolve();
    else requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
})"""
# In sight from top to bottom, and not under the header that stays on top.
IN_SIGHT = """el => {
  const {left, right, top, bottom} = el.getBoundingClientRect();
  return [top + 2, bottom - 2].every(y => el.contains(document.elementFromPoint((left + right) / 2, y)));
}"""


def open_link(page, link):
    # The blank page only clears the last one. Firefox does not always say that it finished loading.
    page.goto("about:blank", wait_until="commit")
    page.goto(link)
    page.evaluate(SETTLE)


def check_old_links(page, base, lang):
    """Links shared before the redesign still open the right example or section."""
    stage, duo = page.locator("#stage"), page.locator("#duo")
    for anchor, slug, place in (("?example=arena#explorar", "arena", stage), ("#ritmo", "ketchup-video", stage), ("#esperar", "esperar", duo)):
        open_link(page, f"{base}/index.html{anchor}")
        expect(place).to_have_attribute("data-scene", slug)
        expect(place).to_be_in_viewport(ratio=.9)
    assert page.locator("#cases [aria-expanded=true]").evaluate(IN_SIGHT)
    for anchor, slug, place in (("reparto", "pstack-swarm", stage), ("prueba", "show-me-your-work", stage), ("variantes", "narrate-qa", stage),
                                ("casos", "show-me-your-work", stage), ("separar", "separar", duo), ("arreglar", "arreglar", duo)):
        page.evaluate("anchor => { location.hash = anchor; }", anchor)
        expect(place).to_have_attribute("data-scene", slug)
    for anchor in ("empezar", "instalar", "comandos", "uno-o-varios", "flujo", "mediciones", "plan"):
        open_link(page, f"{base}/index.html#{anchor}")
        assert page.locator(f"#{anchor}:is(p), #{anchor} :is(h2, h3)").first.evaluate(IN_SIGHT), anchor


def check_links(context, base, lang):
    """Every example has its own address: the tasks, the first phrases and the cases. Whoever opens it arrives at the same one."""
    page, visitor = context.new_page(), context.new_page()
    visitor.set_default_timeout(8000)
    home, chosen = f"{base}/index.html?lang={lang}", "#frases [aria-pressed=true], #cases [aria-expanded=true]"
    page.goto(home + "&example=tdd#ejemplos")
    visits = page.evaluate("history.length")
    for place, buttons in {"frases": page.locator("#everyday button"), "flujo": page.locator("#cases button")}.items():
        for button in buttons.all():
            button.click()
            slug = button.get_attribute("value")
            assert f"example={slug}#{place}" in page.url, page.url
            # What is on the table stays there. It is in another part of the page.
            assert page.evaluate("player.slug") == "tdd", page.url
        open_link(visitor, page.url)
        same = visitor.locator(chosen).and_(visitor.locator(f"[value={slug}]"))
        assert same.evaluate(IN_SIGHT), page.url
    assert page.evaluate("history.length") == visits
    # Leaving a case for the table does not change what was there.
    page.locator('.nav-actions a[href="#explorar"]').click()
    expect(page.locator("#stage")).to_be_in_viewport(ratio=.5)
    assert page.evaluate("player.slug") == "tdd"
    # The other language opens the same example, too.
    page.locator("#everyday button").last.click()
    page.locator("#language").click()
    expect(page.locator("html")).to_have_attribute("lang", "es" if lang == "en" else "en")
    expect(page.locator("#everyday button").last).to_have_attribute("aria-pressed", "true")
    # From a phrase to its command, and back.
    open_link(visitor, home + "&example=recall#frases")
    visitor.locator("#frases .turn:visible a").click()
    expect(visitor.locator("#stage")).to_be_in_viewport(ratio=.9)
    visitor.go_back()
    visitor.evaluate(SETTLE)
    assert visitor.locator("#everyday [value=recall]").evaluate(IN_SIGHT)
    # A case needs no place. A link that names no example leaves the first phrase as it was.
    open_link(visitor, home + "&example=arreglar")
    expect(visitor.locator("#duo")).to_have_attribute("data-scene", "arreglar")
    expect(visitor.locator("#duo")).to_be_in_viewport(ratio=.9)
    open_link(visitor, home)
    visitor.locator('.nav-actions a[href="#empezar"]').click()
    visitor.evaluate(SETTLE)
    assert visitor.locator("#empezar h2").evaluate(IN_SIGHT)
    expect(visitor.locator("#everyday button").first).to_have_attribute("aria-pressed", "true")
    # Written by hand, any words that find a task will do. The rest open the first one.
    for words, slug in {"swarm": "pstack-swarm", "video": "ketchup-video", "/ketchup": "ketchup", "no entendí": "bro", "zzz": "poteto-mode"}.items():
        assert visitor.evaluate("words => { history.replaceState(null, '', '?example=' + words); route(); return player.slug; }", words) == slug
    page.close()
    visitor.close()


def check(browser, base, lang, width, scheme, live):
    quiet = scheme == "dark"
    context = browser.new_context(viewport={"width": width, "height": 844}, color_scheme=scheme,
                                  locale=lang, reduced_motion="reduce" if quiet else "no-preference")
    context.grant_permissions(["clipboard-read", "clipboard-write"], origin=base)
    context.add_init_script(SPEAKER)
    if not live:
        context.add_init_script(NO_CARD)
    page = context.new_page()
    page.set_default_timeout(8000)
    errors, pictures = [], set()
    page.on("pageerror", lambda e: errors.append(str(e)))
    # Browsers report a wrong order to the graphics card as a mere warning.
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" or "WebGL" in m.text else None)
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.on("request", lambda r: errors.append(r.url) if not r.url.startswith((base + "/", "data:")) else None)
    page.on("request", lambda r: pictures.add(Path(r.url).stem) if "/assets/stage/" in r.url else None)
    page.goto(base + "/index.html")
    page.wait_for_function("workshop?.ready !== false")
    expect(page.locator("html")).to_have_attribute("lang", lang)
    expect(page.locator("html")).to_have_css("color-scheme", "light")
    expect(page.locator("#stage")).to_have_attribute("data-scene", "poteto-mode")
    expect(page.locator("#stage")).to_be_in_viewport(ratio=.5)
    # Less motion means the finished picture at once, with the steps still at hand.
    expect(page.locator("#stage")).to_have_attribute("data-state", "done" if quiet else "playing")
    # One simple example leads the page. The drum machine stays in its own article.
    assert "ritmo" not in page.locator("main").inner_text().lower().replace("ritmo-8", "")
    if quiet:
        page.locator("[data-theme-toggle]").click()
        page.reload()
        expect(page.locator("html")).to_have_css("color-scheme", "dark")
        page.locator("#steps button").first.click()
        expect(page.locator("#steps button").first).to_have_attribute("aria-current", "step")

    page.wait_for_function(ICONS)
    # A busy test machine must not change the size of the drawings.
    page.evaluate("() => { pace.frame = () => false; }")
    # Between them, the cases see every story with each agent.
    page.evaluate("turn => { casting.order.sort(); reshuffle(turn); }", ((lang == "en") + 2 * (width == 1280) + quiet) % 3)
    check_explorer(page, lang)
    check_place(context, base, lang)
    if not quiet:
        check_links(context, base, lang)
    check_scenes(page, lang)
    check_agents(page, lang, live, quiet)
    check_cast(page, lang)
    check_own_agent(context, base, lang)
    if live:
        check_motion(page)
        check_drawing(page, quiet)
        check_goals(page, quiet)
        check_turn(page, quiet)
        check_pace(page)
    else:
        check_poses(page)
        check_props(page)
    if not quiet:
        check_player(page, lang)
    check_sound(page, lang, quiet)
    check_shared_sound(context, base, lang, quiet)
    check_free_sound(context, base, lang, quiet)
    check_voice(page, lang, live)
    check_hands_on(page, lang)
    check_video(page, lang, quiet)
    check_start(page, lang, live)
    check_first_look(context, base, lang, quiet)
    check_finder(page, lang, quiet)
    check_cards(page)
    check_pair(page, lang, quiet)
    check_cases(page, lang)

    page.evaluate("visit('sharpen')")
    around = "[...document.querySelectorAll('#ask, #ask *')].map(part => { const {x, width, height} = part.getBoundingClientRect(); return [x, width, height]; })"
    before = page.evaluate(around)
    for i in range(2):
        page.locator("#ask .copy-request").nth(i).click()
        copied = page.evaluate("navigator.clipboard.readText()")
        assert copied == page.locator("#ask .request").nth(i).inner_text(), copied
    # The buttons say so without changing size. Firefox drifts by a hundredth of a pixel on its own.
    moved = [change for change in zip(before, page.evaluate(around)) if any(abs(was - now) > .1 for was, now in zip(*change))]
    assert not moved, moved
    page.locator("#instalar .copy-request").click()
    assert page.evaluate("navigator.clipboard.readText()") == page.locator("#instalar pre").text_content()
    if width == 1280 and not quiet:
        check_widths(page)
    page.locator("#language").click()
    expect(page.locator("html")).to_have_attribute("lang", "es" if lang == "en" else "en")
    if not quiet:
        check_old_links(page, base, lang)
    if live:
        check_return(page)
    context.close()
    assert not errors, errors
    # Live actors need no pictures.
    assert pictures == (set() if live else {"table", "props", "helper-amber", *(f"agent-{tool}" for tool in ("claude", "codex", "antigravity"))}), pictures
    if lang == "es" and not quiet:
        check_opening(browser, base, width)
        if live and width == 1280:
            check_slow_card(browser, base)
            check_fallback(browser, base)
    return f"OK {lang} {width} {scheme} {'live' if live else 'pictures'}"


def run(case, base=None):
    """One process per case keeps the combinations independent."""
    with sync_playwright() as api:
        # Here the page may play on its own. SPEAKER holds the sound back where it matters.
        browser = api.chromium.launch(channel="chrome", args=["--autoplay-policy=no-user-gesture-required"])
        try:
            if base:
                return check(browser, base, *case)
            with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT))) as server:
                Thread(target=server.serve_forever, daemon=True).start()
                try:
                    return check(browser, f"http://127.0.0.1:{server.server_address[1]}", *case)
                finally:
                    server.shutdown()
        finally:
            browser.close()


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run without -O to enable all checks.")
    cases = [*product(("es", "en"), (390, 1280), ("light", "dark"), (True,)), ("es", 390, "light", False), ("en", 1280, "dark", False)]
    with ProcessPoolExecutor(4) as pool:
        for line in pool.map(run, cases):
            print(line, flush=True)
