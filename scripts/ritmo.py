"""Build the silent Ritmo 8 recap from checked instrument states."""
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
FPS = 12
HOLD = 4 * FPS
FADE = FPS // 2


class ResetMismatch(AssertionError):
    """The video reached the reset step but the original pattern did not return."""


def save_pattern(page, name, folder):
    page.mouse.move(1, 1)
    path = folder / f'{name}.png'
    page.locator('#grid').screenshot(path=path)
    Image.open(path).save(folder / f'{name}.webp', lossless=True)


def capture(page, folder, *, english=False, instrument=ROOT / "demo/index.html"):
    page.goto(instrument.as_uri() + ('?lang=en' if english else ''))
    page.add_style_tag(content="main { padding-block: 12px }")
    page.evaluate("""() => {
        const line = document.createElement('div');
        line.id = 'subtitle';
        line.style.cssText = 'position:fixed;bottom:0;width:100%;text-align:center;' +
            'background:#245f5e;color:white;font:600 21px/54px system-ui';
        document.body.append(line);
    }""")
    assert page.locator('main').bounding_box()['height'] <= 306
    pads = page.locator('#grid button')
    initial = pads.evaluate_all('buttons => buttons.map(b => b.ariaPressed)')
    assert [i for i, state in enumerate(initial) if state == 'true'] == [0, 4, 10, 14]
    slides = []

    def slide(caption):
        page.locator('#subtitle').evaluate('(el, text) => el.textContent = text', caption)
        assert page.locator('#subtitle').bounding_box()['height'] == 54
        assert len(caption.split()) <= HOLD * 3 / FPS
        path = folder / f'{len(slides)}.png'
        page.mouse.move(1, 1)
        page.screenshot(path=path)
        slides.append(Image.open(path).convert('RGB'))

    slide('Start with four hits.' if english else 'El patrón empieza con cuatro golpes.')
    save_pattern(page, 'inicio', folder)
    pads.last.click()
    assert pads.last.get_attribute('aria-pressed') == 'true'
    slide('I added a snare hit on step 8.' if english else 'Añadí un golpe de caja en el paso 8.')
    save_pattern(page, 'paso-8', folder)
    page.locator('#play').click()
    page.wait_for_selector('#grid span.current')
    assert page.locator('#play').inner_text() == ('Stop' if english else 'Detener')
    slide('I can play the edited beat.' if english else 'Puedo reproducir el ritmo editado.')
    page.locator('#reset').click()
    assert page.locator('#play').inner_text() == ('Play' if english else 'Reproducir')
    if initial != pads.evaluate_all('buttons => buttons.map(b => b.ariaPressed)'):
        raise ResetMismatch("Restablecer no recuperó el patrón inicial.")
    slide('Reset stops playback and restores the original beat.' if english else 'Restablecer detiene el ritmo y recupera el original.')
    return slides


def render(slides, folder, *, english=False):
    output = folder / 'ritmo.mp4'
    cmd = ['ffmpeg', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
           '-s', '1280x720', '-r', str(FPS), '-i', '-', '-an', '-c:v', 'libx264',
           '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(output)]
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as encoder:
        for i, slide in enumerate(slides):
            if i:
                for n in range(1, FADE + 1):
                    encoder.stdin.write(Image.blend(slides[i-1], slide, n/(FADE+1)).tobytes())
            pixels = slide.tobytes()
            for _ in range(HOLD):
                encoder.stdin.write(pixels)
    if encoder.returncode:
        raise SystemExit(encoder.returncode)
    dest = ROOT / 'assets/media'
    dest.mkdir(exist_ok=True)
    if not english:
        for name in ('inicio.webp', 'paso-8.webp'):
            (dest / name).write_bytes((folder / name).read_bytes())
    stem = 'ritmo.en' if english else 'ritmo'
    slides[0].save(dest / f'{stem}.webp', quality=92)
    (dest / f'{stem}.mp4').write_bytes(output.read_bytes())


if __name__ == '__main__':
    base = Path('/tmp/ketchup-video')
    base.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=base) as tmp, sync_playwright() as api:
        browser = api.chromium.launch(channel='chrome' if '--chrome' in sys.argv else None)
        page = browser.new_page(viewport={'width': 640, 'height': 360}, device_scale_factor=2)
        english = '--en' in sys.argv
        slides = capture(page, Path(tmp), english=english)
        browser.close()
        render(slides, Path(tmp), english=english)
