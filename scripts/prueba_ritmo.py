"""Compare the video walkthrough with a per-pad reset check on isolated copies."""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from ritmo import ROOT, ResetMismatch, capture


def check_pads(page):
    """Return the indices that failed either reset, isolating each edit."""
    return page.evaluate("""() => {
        const pads = [...document.querySelectorAll('#grid button')];
        const reset = document.querySelector('#reset');
        const read = () => pads.map(p => p.ariaPressed === 'true' ? '1' : '0').join('');
        const initial = '10001000' + '00100010';
        if (read() !== initial) throw Error('Patrón inicial inesperado');
        const failures = [];
        for (const [i, pad] of pads.entries()) {
            pad.click();
            const changed = initial.split('');
            changed[i] = changed[i] === '1' ? '0' : '1';
            if (read() !== changed.join('')) throw Error('Cambio inesperado en ' + pad.ariaLabel);
            reset.click();
            const once = read();
            reset.click();
            if (once !== initial || read() !== initial) failures.push(i);
            // Undo a skipped pad so the next case starts from the original pattern.
            if (read() !== initial) pad.click();
            if (read() !== initial) throw Error('No se pudo aislar el siguiente caso');
        }
        return failures;
    }""")


def compare(browser, folder):
    source = (ROOT / "demo/index.html").read_text(encoding="utf-8")
    assignment = "button.ariaPressed = pattern[index]"
    if source.count(assignment) != 1:
        raise SystemExit("Revisa la instrucción de Restablecer antes de generar variantes.")

    video = browser.new_page(viewport={"width": 640, "height": 360}, device_scale_factor=2)
    pads = browser.new_page()
    detected_video, detected_pads = [], []
    print("Botón omitido    Video    Botón por botón")
    for i in [None, *range(16)]:
        html = folder / f"ritmo-{i}.html"
        variant = source if i is None else source.replace(
            assignment, f"index === {i} ? null : ({assignment})"
        )
        html.write_text(variant, encoding="utf-8")
        try:
            capture(video, folder, instrument=html)
            mismatch = False
        except ResetMismatch:
            # Other failures (audio, layout, timeouts) invalidate the run.
            mismatch = True
        pads.goto(html.as_uri())
        failures = check_pads(pads)
        if i is None:
            if mismatch or failures:
                raise SystemExit("El control sin cambios falló. Se cancela la comparación.")
            print("Original         Pasa     Pasa")
            continue
        label = pads.locator('#grid button').nth(i).get_attribute('aria-label')
        if failures and failures != [i]:
            raise SystemExit(f"Fallo inesperado al omitir {label}: {failures}")
        if mismatch:
            detected_video.append(i)
        if failures:
            detected_pads.append(i)
        print(f"{label:<17}{'Sí' if mismatch else 'No':<9}{'Sí' if failures else 'No'}")

    print(f"Fallos detectados con el video {len(detected_video)}/16 "
          f"y botón por botón {len(detected_pads)}/16.")
    if detected_video != [15] or detected_pads != list(range(16)):
        raise SystemExit("Los resultados difieren de la lámina. Revisa las pruebas y los datos.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chrome", action="store_true", help="Usa Chrome en lugar de Chromium.")
    args = parser.parse_args()
    if not __debug__:
        parser.error("Ejecuta la prueba sin desactivar las aserciones de Python.")
    with TemporaryDirectory() as tmp, sync_playwright() as api:
        browser = api.chromium.launch(channel="chrome" if args.chrome else None)
        try:
            compare(browser, Path(tmp))
        finally:
            browser.close()
