"""Check the home page and its animated examples in Chrome, in both languages."""
from concurrent.futures import ProcessPoolExecutor
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from itertools import product
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]

# Open an example and play it from the start, also when the reader asked for less motion.
PLAY = "slug => { visit(slug); player.play(); }"

# Watch a scene without waiting for it: the clock advances by hand.
# Returns the texts that leave before anyone can read them and the cards that stretch in plain sight.
WATCH = """async stage => {
  const {player} = document.querySelector(stage);
  const shown = new Map(), widths = new Map(), faults = new Set();
  for (let n = 0; player.state === 'playing'; n++) {
    if (n > 1200) throw Error('La escena no termina');
    player.scene.tick(50);
    for (let i = 0; i < 12; i++) await null;
    for (const el of player.stage.querySelectorAll('.text.actor')) {
      if (Number(el.style.opacity) > .7) shown.set(el, (shown.get(el) || 0) + 50);
      else if (shown.has(el)) {
        const words = el.textContent.trim().split(/\\s+/);
        if (shown.get(el) < 300 + 200 * words.length) faults.add('no alcanza a leerse: ' + words.join(' ').slice(0, 60) + ' · ' + shown.get(el) + ' ms');
        shown.delete(el);
      }
    }
    for (const el of player.stage.querySelectorAll('.paper.actor')) {
      if (Math.abs(el.offsetWidth - (widths.get(el) ?? el.offsetWidth)) > 1) faults.add('se estira: ' + el.className);
      widths.set(el, el.offsetWidth);
    }
  }
  return [...faults];
}"""

# Text that leaves the stage, is cut, is too small, or lands on other text. Nobody stands on the replay button either.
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
  for (const actor of button ? stage.querySelectorAll('.actor') : []) {
    const box = actor.getBoundingClientRect();
    // A helper's picture leaves room for its arms, so its body is the middle half.
    const arms = actor.matches('.helper') ? box.width / 4 : 0;
    const w = Math.min(box.right - arms, button.right) - Math.max(box.left + arms, button.left);
    const h = Math.min(box.bottom, button.bottom) - Math.max(box.top, button.top);
    if (Number(actor.style.opacity) && w > 0 && h > 0 && w * h > .25 * button.width * button.height)
      faults.push('queda sobre el botón: ' + actor.className);
  }
  return faults;
}"""


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def no_sideways_scroll(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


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
        seen.extend(slugs)
    assert len(seen) == len(set(seen)) == 40, len(set(seen))

    goals.first.click()
    goals.first.press("ArrowLeft")
    expect(goals.last).to_be_focused()
    goals.last.press("ArrowRight")
    expect(goals.first).to_have_attribute("aria-pressed", "true")
    tasks.nth(1).click()
    expect(stage).to_have_attribute("data-scene", "make-bot-ui")
    assert "example=make-bot-ui" in page.url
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
    search.fill("v")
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


def check_widths(page):
    """From a small phone to a desktop, nothing sticks out and the goals never touch each other."""
    for width in (320, 375, 768, 900, 1024, 1280):
        page.set_viewport_size({"width": width, "height": 844})
        no_sideways_scroll(page)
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
        faults += [f"{lang} {slug} {fault}" for fault in story_faults(page, "#stage")]
        assert page.evaluate("player.scene.beats.length") == len(captions), slug
        assert page.locator("#ask code").inner_text() == "/" + slug
        assert len(page.locator("#ask .request span").inner_text().strip()) > 20, slug
    assert not faults, "\n".join(faults)


def check_motion(page):
    """Helpers move their feet when they walk and swing a hammer when they work."""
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
    """The overview lists the 36 commands and the four original skills."""
    cards = page.locator("#results li")
    query, mode = page.locator("#query"), page.locator("#mode")
    query.scroll_into_view_if_needed()
    expect(cards).to_have_count(40)
    # Each card shows how its story ends and plays it under the pointer.
    query.hover()
    preview = cards.nth(1).locator(".stage")
    expect(preview).to_have_attribute("data-state", "done")
    cards.nth(1).hover()
    expect(preview).to_have_attribute("data-state", "done" if quiet else "playing")
    query.hover()
    expect(preview).to_have_attribute("data-state", "done")
    for term, command in [("quiero hacer un video" if lang == "es" else "I want to make a video", "/ketchup-video"),
                          ("ponme al día" if lang == "es" else "catch me up", "/ketchup"), ("sin jerga", "/bro")]:
        query.fill(term)
        expect(cards.first.locator("code")).to_have_text(command)
    query.fill("/ketchup-video")
    expect(cards).to_have_count(1)
    query.fill("xxxxzz")
    expect(page.locator("#count")).to_contain_text("Sin resultados" if lang == "es" else "No results")
    query.fill("")
    for value, count in [("auto", 8), ("slash", 28), ("own", 4), ("", 40)]:
        mode.select_option(value)
        expect(cards).to_have_count(count)
    page.locator('#results a[data-example="recall"]').click()
    expect(page.locator("#stage")).to_have_attribute("data-scene", "recall")
    expect(page.locator("#stage")).to_be_in_viewport()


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


def check_cases(page, lang):
    """One agent or two: each case has its own scene and only measured numbers."""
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


def check_video(page, lang):
    page.evaluate(PLAY, "ketchup-video")
    page.evaluate(WATCH, "#stage")
    video = page.locator("#stage video")
    expect(video).to_be_visible()
    assert (".en.mp4" in video.get_attribute("src")) == (lang == "en")
    assert video.get_attribute("aria-label").strip()
    video.evaluate("v => { v.muted = true; return v.play(); }")
    page.wait_for_function("document.querySelector('#stage video').currentTime > 0")
    page.wait_for_function("document.querySelector('#stage video').webkitAudioDecodedByteCount > 0", timeout=5000)
    page.evaluate("visit('bro')")
    expect(video).to_have_count(0)


def check_old_links(page, base, lang):
    """Links shared before the redesign still open the right example or section."""
    for anchor, slug in {"?example=tdd#ejemplos": "tdd", "#ritmo": "ketchup-video", "#reparto": "pstack-swarm",
                         "#prueba": "show-me-your-work", "#variantes": "narrate-qa", "#casos": "show-me-your-work",
                         "?example=arena#explorar": "arena"}.items():
        page.goto("about:blank")
        page.goto(f"{base}/index.html{anchor}")
        expect(page.locator("#stage")).to_have_attribute("data-scene", slug)
        expect(page.locator("#stage")).to_be_in_viewport()
    for anchor in ("instalar", "comandos", "flujo", "mediciones", "plan"):
        page.goto("about:blank")
        page.goto(f"{base}/index.html#{anchor}")
        expect(page.locator("#" + anchor)).to_be_in_viewport()


def check(browser, base, lang, width, scheme):
    quiet = scheme == "dark"
    context = browser.new_context(viewport={"width": width, "height": 844}, color_scheme=scheme,
                                  locale=lang, reduced_motion="reduce" if quiet else "no-preference")
    context.grant_permissions(["clipboard-read", "clipboard-write"], origin=base)
    page = context.new_page()
    page.set_default_timeout(8000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.on("request", lambda r: errors.append(r.url) if not r.url.startswith((base + "/", "data:")) else None)
    page.goto(base + "/index.html")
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

    check_explorer(page, lang)
    check_scenes(page, lang)
    check_motion(page)
    check_props(page)
    if not quiet:
        check_player(page, lang)
    check_hands_on(page, lang)
    check_video(page, lang)
    check_finder(page, lang, quiet)
    check_cards(page)
    check_cases(page, lang)

    page.evaluate("visit('sharpen')")
    page.locator("#ask .copy-request").click()
    copied = page.evaluate("navigator.clipboard.readText()")
    assert copied == page.locator("#ask .request").inner_text(), copied
    page.locator("#instalar .copy-request").click()
    assert page.evaluate("navigator.clipboard.readText()") == page.locator("#instalar pre").text_content()
    if width == 1280 and not quiet:
        check_widths(page)
    page.locator("#language").click()
    expect(page.locator("html")).to_have_attribute("lang", "es" if lang == "en" else "en")
    if width == 1280 and not quiet:
        check_old_links(page, base, lang)
    context.close()
    assert not errors, errors
    if lang == "es" and not quiet:
        check_opening(browser, base, width)
    return f"OK {lang} {width} {scheme}"


def run(case, base=None):
    """One process per case keeps the eight combinations independent."""
    with sync_playwright() as api:
        browser = api.chromium.launch(channel="chrome")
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
    cases = list(product(("es", "en"), (390, 1280), ("light", "dark")))
    with ProcessPoolExecutor(4) as pool:
        for line in pool.map(run, cases):
            print(line, flush=True)
