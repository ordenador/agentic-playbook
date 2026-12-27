"""Compare the video walkthrough with an item-by-item check on six broken copies of the shopping list."""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from compras import ROOT, WrongCount, walkthrough

APP = ROOT / "demo/compras.html"
HOOK = "box.addEventListener('change', recount);"


def check_items(page):
    """Return the (item, action) pairs with a wrong count, one item at a time."""
    failures = []
    for i, name in enumerate(page.locator("label span").all_inner_texts()):
        page.reload()
        box, left = page.locator("input").nth(i), page.locator("output b")
        for action, expected in (("marcar", "2"), ("desmarcar", "3")):
            box.set_checked(action == "marcar")
            if left.inner_text() != expected:
                failures.append((name, action))
    return failures


def check_page(browser):
    """The list works with a keyboard, in both languages and on a phone."""
    for lang, first in (("es", "Pan"), ("en", "Bread")):
        page = browser.new_page(viewport={"width": 320, "height": 640})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(f"{APP.as_uri()}?lang={lang}")
        assert page.locator("label span").first.inner_text() == first
        page.keyboard.press("Tab")
        page.keyboard.press("Space")
        assert page.locator("output b").inner_text() == "2"
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert not errors, errors
        page.close()


def compare(browser, folder):
    source = APP.read_text(encoding="utf-8")
    if source.count(HOOK) != 1:
        raise SystemExit("Revisa la instrucción que actualiza el contador antes de generar las copias.")
    page = browser.new_page()
    items = ["Pan", "Leche", "Manzanas"]
    cases = [(i, action) for i in range(len(items)) for action in ("marcar", "desmarcar")]
    found = {"video": [], "productos": []}
    print("El contador no cambia al     Video    Producto por producto")
    for case in [None, *cases]:
        copy = folder / "copia.html"
        variant = source
        if case:
            i, action = case
            broken = f"box === boxes[{i}] && box.checked === {str(action == 'marcar').lower()}"
            variant = source.replace(HOOK, f"box.addEventListener('change', () => {broken} || recount());")
        copy.write_text(variant, encoding="utf-8")
        page.goto(copy.as_uri())
        try:
            walkthrough(page)
            missed = True
        except WrongCount:
            # Any other failure invalidates the comparison.
            missed = False
        page.goto(copy.as_uri())
        failures = check_items(page)
        if case is None:
            if not missed or failures:
                raise SystemExit("La lista sin cambios falló. Se cancela la comparación.")
            print("(sin cambios)                Pasa     Pasa")
            continue
        if failures and failures != [(items[i], action)]:
            raise SystemExit(f"Fallo inesperado en {items[i]}, {action}: {failures}")
        if not missed:
            found["video"].append(case)
        if failures:
            found["productos"].append(case)
        print(f"{action + ' ' + items[i]:<29}{'No' if missed else 'Sí':<9}{'Sí' if failures else 'No'}")
    print(f"Fallos detectados con el video {len(found['video'])}/{len(cases)} "
          f"y producto por producto {len(found['productos'])}/{len(cases)}.")
    if (len(found["video"]), len(found["productos"])) != (2, 6):
        raise SystemExit("Los resultados difieren del ejemplo /show-me-your-work. Revisa las pruebas y los datos.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chrome", action="store_true", help="Usa Chrome en lugar de Chromium.")
    args = parser.parse_args()
    if not __debug__:
        parser.error("Ejecuta la prueba sin desactivar las aserciones de Python.")
    with TemporaryDirectory() as tmp, sync_playwright() as api:
        browser = api.chromium.launch(channel="chrome" if args.chrome else None)
        try:
            check_page(browser)
            compare(browser, Path(tmp))
        finally:
            browser.close()
