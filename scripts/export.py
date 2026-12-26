"""Export the portable deck using Playwright Chromium."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1]).expanduser().resolve()
if root == out or root in out.parents:
    sys.exit("Elige un directorio fuera del repositorio.")
out.mkdir(parents=True, exist_ok=True)

with sync_playwright() as api:
    browser = api.chromium.launch(channel="chrome" if "--chrome" in sys.argv else None)
    page = browser.new_page(viewport={"width": 1080, "height": 1350})
    page.emulate_media(media="print")
    page.goto((root / "carousel.html").as_uri())
    slides = page.locator("article").all()
    assert len(slides) == 10
    for n, slide in enumerate(slides, 1):
        assert slide.locator("header").inner_text().startswith(f"{n:02d}/{len(slides)} ")
        assert not slide.locator("a[href]").evaluate_all(
            "links => links.some(a => a.protocol === 'file:')"
        ), f"Lámina {n}: el PDF incluiría una ruta local"
        words = len(slide.inner_text().split()) + 2  # Printed footer adds “Agentic Playbook”.
        print(n, words)
        assert words <= 40 and slide.evaluate("""el =>
          el.offsetHeight === 1350 && el.scrollHeight <= 1350 &&
          el.scrollWidth <= 1080""")
        if slide.get_attribute("id") == "prueba":
            assert n == 7 and slide.locator("dt b").all_inner_texts() == ["1/16", "16/16"]
            assert slide.locator(".pads").evaluate_all("""grids => grids.map(grid =>
              [...grid.children].map(cell => Number(cell.classList.contains('hit'))).join('')
            )""") == ["0" * 15 + "1", "1" * 16]
        else:
            assert slide.locator("img").evaluate("img => img.naturalWidth > 0")
        slide.screenshot(path=out / f"{n:02d}.png")
    page.pdf(path=out / "playbook.pdf", prefer_css_page_size=True, print_background=True)
    browser.close()
