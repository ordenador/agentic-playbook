"""Build the narrated Ritmo 8 recap from checked instrument states."""
import argparse
import subprocess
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
        (folder / f'{len(slides)-1}.txt').write_text(caption, encoding='utf-8')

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


def narrate(folder, count, voice):
    """Read each caption separately and align it with its slide."""
    inputs, filters = [], []
    for index in range(count):
        audio = folder / f'{index}.aiff'
        subprocess.run(['say', '-v', voice, '-r', '165', '-o', audio, '-f', folder / f'{index}.txt'], check=True)
        seconds = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                                                 '-of', 'csv=p=0', audio]))
        if seconds > HOLD / FPS - .15:
            raise ValueError(f'Caption {index + 1} is too long for this voice.')
        inputs.extend(['-i', audio])
        delay = 150 + round(1000 * index * (HOLD + FADE) / FPS)
        filters.append(f'[{index}:a]adelay={delay}:all=1[a{index}]')
    duration = (count * HOLD + (count - 1) * FADE) / FPS
    mix = ''.join(f'[a{i}]' for i in range(count))
    filters.append(f'{mix}amix=inputs={count}:normalize=0,loudnorm=I=-16:TP=-2:LRA=7,apad')
    output = folder / 'voice.m4a'
    subprocess.run(['ffmpeg', '-v', 'error', *inputs, '-filter_complex', ';'.join(filters),
                    '-t', str(duration), '-ar', '48000', '-c:a', 'aac', '-b:a', '128k', output], check=True)
    return output


def render(slides, folder, *, english=False, voice=None):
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
    stem = 'ritmo.en' if english else 'ritmo'
    previous = dest / f'{stem}.mp4'
    track = narrate(folder, len(slides), voice) if voice else previous
    if track.exists():
        narrated = folder / 'narrated.mp4'
        subprocess.run(['ffmpeg', '-v', 'error', '-i', output, '-i', track, '-map', '0:v', '-map', '1:a:0?',
                        '-c', 'copy', '-movflags', '+faststart', narrated], check=True)
        output = narrated
    if english:
        (dest / 'paso-8.en.webp').write_bytes((folder / 'paso-8.webp').read_bytes())
    else:
        for name in ('inicio.webp', 'paso-8.webp'):
            (dest / name).write_bytes((folder / name).read_bytes())
        slides[0].save(dest / 'ritmo.webp', quality=92)
    (dest / f'{stem}.mp4').write_bytes(output.read_bytes())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--chrome', action='store_true')
    parser.add_argument('--en', action='store_true')
    parser.add_argument('--voice', help='macOS say voice to replace the existing narration')
    args = parser.parse_args()
    base = Path('/tmp/ketchup-video')
    base.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=base) as tmp, sync_playwright() as api:
        browser = api.chromium.launch(channel='chrome' if args.chrome else None)
        page = browser.new_page(viewport={'width': 640, 'height': 360}, device_scale_factor=2)
        slides = capture(page, Path(tmp), english=args.en)
        browser.close()
        render(slides, Path(tmp), english=args.en, voice=args.voice)
