"""Check the bilingual examples in Chrome with the same Playwright used for Ritmo 8."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


def check_explorer(page, lang):
    buttons = page.locator("#goals button")
    expect(buttons).to_have_count(6)
    seen = []
    for i in range(6):
        buttons.nth(i).click()
        expect(buttons.nth(i)).to_have_attribute("aria-pressed", "true")
        name = buttons.nth(i).inner_text().lower()
        expect(page.locator("#verb")).to_have_text(name + ".")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.locator("#more-tasks").click()
        current = page.locator("#task-links a").evaluate_all("links => links.map(a => a.dataset.example)")
        expect(page.locator("#ejemplos")).to_have_attribute("data-current", current[0])
        seen.extend(current)
    assert len(set(seen)) == len(seen) == 40
    page.locator("#next-goal").click()
    expect(buttons.first).to_have_attribute("aria-pressed", "true")
    buttons.first.press("ArrowLeft")
    expect(buttons.last).to_be_focused()
    page.locator("#next-goal").click()
    page.keyboard.press("/")
    quick = page.locator("#quick-search")
    expect(quick).to_be_focused()
    quick.fill("xxxxzz")
    expect(page.locator("#task-links a")).to_have_count(0)
    for term in ["video", "crear un video" if lang == "es" else "create a video", "narrate-qa"]:
        quick.fill(term)
        expected = "/narrate-qa" if term == "narrate-qa" else "/ketchup-video"
        expect(page.locator("#task-links code").first).to_have_text(expected)
    quick.fill("sin jerga")
    quick.press("Enter")
    expect(page.locator("#ejemplos")).to_have_attribute("data-current", "bro")
    quick.fill("")
    page.locator("#back-goal").click()
    expect(page.locator("#ejemplos")).to_have_attribute("data-current", "ketchup-video")
    page.locator("#next-goal").click()
    if page.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"):
        expect(page.locator("#rotate-hint")).to_be_hidden()
        expect(page.locator("#turntable .roll")).to_have_count(0)
    else:
        expect(page.locator("#rotate-hint")).to_be_visible()
        area = page.locator("#turntable").bounding_box()
        x, y = area["x"] + area["width"] / 2, area["y"] + area["height"] / 2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x - area["width"] / 2.5, y)
        page.mouse.up()
        expect(page.locator("#turntable .roll")).to_be_visible()
        page.locator("#turntable").dblclick()
        expect(page.locator("#turntable .roll")).to_be_hidden()


def check_examples(page, lang):
    gallery = page.locator("#ejemplos")
    picker = gallery.locator("#choose-example")
    expect(picker.locator("option:not([disabled])")).to_have_count(40)
    # Visit every example, including the ones that share a panel.
    slugs = picker.locator("option:not([disabled])").evaluate_all("opts => opts.map(o => o.value)")
    assert len(set(slugs)) == 40
    for slug in slugs:
        picker.select_option(slug)
        expect(gallery).to_have_attribute("data-current", slug)
        panel = gallery.locator(":scope > section:visible")
        expect(panel).to_have_count(1)
        expect(panel.locator(".request code")).to_have_text("/" + slug)
        assert panel.locator(".request span").inner_text().strip(), slug
        assert panel.evaluate("el => el.scrollWidth <= el.clientWidth"), slug
        if panel.get_attribute("id") == "sample":
            assert panel.locator("#outcome").evaluate("el => el.childElementCount > 0"), slug

    page.locator("#goals button").first.click()
    page.locator('#task-links a[data-example="poteto-mode"]').click()
    bread = page.locator("#outcome input").first
    bread.check()
    expect(page.locator("#outcome output")).to_contain_text("2")
    bread.uncheck()
    expect(page.locator("#outcome output")).not_to_contain_text("2")
    page.locator("#next").click()
    expect(gallery).to_have_attribute("data-current", "make-bot-ui")
    page.locator("#previous").click()
    expect(gallery).to_have_attribute("data-current", "poteto-mode")
    picker.select_option("figure-it-out")
    expect(page.locator("#outcome input")).to_have_count(3)
    picker.select_option("tdd")
    page.locator("#outcome button").click()
    expect(page.locator("#outcome .fail")).to_contain_text("3 → 2 → 1")
    expect(page.locator("#outcome .pass")).to_contain_text("3 → 2 → 3")
    picker.select_option("make-bot-ui")
    page.locator("#outcome input").first.check()
    expect(page.locator("#outcome output")).to_contain_text("Pan" if lang == "es" else "Bread")
    picker.select_option("create-formal-verification-skill")
    expect(page.locator("#outcome tbody tr")).to_have_count(8)


def check(browser, base, lang, width, scheme):
    context = browser.new_context(viewport={"width": width, "height": 844}, color_scheme=scheme,
                                  locale=lang, reduced_motion="reduce" if scheme == "dark" else "no-preference")
    context.grant_permissions(["clipboard-read", "clipboard-write"], origin=base)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.on("request", lambda r: errors.append(r.url) if not r.url.startswith(base + "/") else None)
    page.goto(base + "/index.html")
    expect(page.locator("html")).to_have_attribute("lang", lang)
    expect(page.locator("html")).to_have_css("color-scheme", "light")
    if scheme == "dark":
        page.locator("[data-theme-toggle]").click()
        page.reload()
        expect(page.locator("html")).to_have_css("color-scheme", "dark")
    check_explorer(page, lang)
    page.locator('.hero-actions a[href="#instalar"]').click()
    expect(page.locator("#instalar h2")).to_be_in_viewport()
    page.locator("#instalar .copy-request").click()
    assert page.evaluate("navigator.clipboard.readText()") == page.locator("#instalar pre").text_content()
    rows = page.locator("#results li")
    expect(rows).to_have_count(36)
    if width == 1280 and scheme == "light":
        for row in rows.all():
            slug = row.locator("code").inner_text().removeprefix("/")
            row.locator("summary").click()
            row.locator("a").click()
            expect(page.locator("#ejemplos")).to_have_attribute("data-current", slug)
    for selector in ("summary", "details p:first-of-type"):
        texts = rows.locator(selector).all_text_contents()
        assert len(texts) == 36 and all(text.strip() for text in texts)
    for term, command in [
        ("quiero hacer un video" if lang == "es" else "I want to make a video", "/ketchup-video"),
        ("ponme al día" if lang == "es" else "catch me up", "/ketchup"),
        ("sin jerga", "/bro"),
    ]:
        page.locator("#query").fill(term)
        expect(rows.first.locator("code")).to_have_text(command)
    rows.first.locator("summary").click()
    rows.first.locator("a").click()
    expect(page.locator("#ejemplos")).to_have_attribute("data-current", "bro")
    page.reload()
    expect(page.locator("#ejemplos")).to_have_attribute("data-current", "bro")
    page.locator("#query").fill("video")
    expect(rows.first.locator("code")).to_have_text("/ketchup-video")
    page.locator("#query").fill("/ketchup-video")
    expect(rows).to_have_count(1)
    rows.locator("summary").click()
    rows.locator("button").click()
    assert page.evaluate("navigator.clipboard.readText()") == rows.locator(".sample-request").inner_text()
    page.locator("#query").fill("")
    for mode, count in [("auto", 8), ("slash", 28)]:
        page.locator("#mode").select_option(mode)
        expect(rows).to_have_count(count)

    check_examples(page, lang)
    for panel in ("reparto", "prueba", "ritmo", "variantes"):
        if panel in ("reparto", "prueba"):
            page.locator("#choose-example").select_option("ketchup-video")
            page.locator(f'#ritmo a[href="#{panel}"]').click()
        else:
            page.locator("#choose-example").select_option("ketchup-video" if panel == "ritmo" else "narrate-qa")
        expect(page.locator("#" + panel)).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if panel == "prueba":
            page.locator("#casos summary").click()
            expect(page.locator("#omisiones input")).to_have_count(16)
        if panel == "ritmo":
            page.locator("video").evaluate("v => v.play()")
            page.wait_for_function("document.querySelector('video').currentTime > 0")
            page.wait_for_function("document.querySelector('video').webkitAudioDecodedByteCount > 0", timeout=5000)
            assert ('.en.mp4' in page.locator("video").get_attribute("src")) == (lang == "en")
            page.locator("#tocar summary").click()
            expect(page.frame_locator("#tocar iframe").locator("html")).to_have_attribute("lang", lang)
            assert page.locator("video").evaluate("v => v.paused")
    page.locator('#patterns [data-step="2"]').first.click()
    expect(page.locator('#patterns [data-step="2"][aria-pressed=true]')).to_have_count(3)
    page.locator("#language").click()
    expect(page.locator("html")).to_have_attribute("lang", "es" if lang == "en" else "en")
    expect(page.locator("#variantes")).to_be_visible()
    context.close()
    assert not errors, errors
    print(f"OK {lang} {width} {scheme}")


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run without -O to enable all checks.")
    root = Path(__file__).resolve().parents[1]
    handler = partial(SimpleHTTPRequestHandler, directory=str(root))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as api:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = api.chromium.launch(channel="chrome")
        try:
            for lang in ("es", "en"):
                for width in (390, 1280):
                    for scheme in ("light", "dark"):
                        check(browser, f"http://127.0.0.1:{server.server_port}", lang, width, scheme)
        finally:
            browser.close()
            server.shutdown()
