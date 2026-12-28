"""Record the narrated shopping list recap from the real page."""
import argparse
import subprocess
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
FPS = 30
LEAD = .3  # Silence before each line.

# Seconds on screen and caption of each scene. The captions are also the narration.
SCRIPT = {
    "es": [(3.8, "La lista empieza con tres productos por comprar."),
           (3.9, "Al marcar el pan, se tacha y faltan dos."),
           (4.3, "Si me equivoco, lo desmarco y vuelven a ser tres."),
           (3.8, "Lo que falta es guardar la lista para mañana.")],
    "en": [(3.8, "The list starts with three items to buy."),
           (3.9, "Checking bread crosses it out and leaves two."),
           (4.3, "A slip? Uncheck it, and three are left again."),
           (3.8, "Next up is saving the list for tomorrow.")],
}

# A caption, a visible pointer and a slow camera around the real page.
CREW = """() => {
  const css = document.createElement('style');
  css.textContent = `
    body { min-height: 0; height: 306px; padding: 40px 0 0; overflow: hidden; transform-origin: 50% 45% }
    #list { zoom: .8 }
    #caption { position: fixed; z-index: 3; inset: auto 0 0; background: #1f6361; color: #fff; font: 600 21px/54px system-ui; text-align: center }
    #ring, #pointer { pointer-events: none }
    #ring { position: fixed; z-index: 1; width: 46px; height: 46px; margin: -23px; border: 4px solid #1f6361; border-radius: 50% }
    #pointer { position: fixed; z-index: 2; left: -5px; top: -3px; width: 30px; filter: drop-shadow(0 2px 2px #0005) }`;
  document.head.append(css);
  const add = (id, html = '') => {
    const node = Object.assign(document.createElement('div'), {id, innerHTML: html});
    document.documentElement.append(node);
    return node;
  };
  const caption = add('caption'), ring = add('ring');
  const pointer = add('pointer', '<svg viewBox="0 0 24 24"><path d="M4 2v18l4-4 3 7 4-2-3-6h6z" fill="#332b24" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>');
  window.crew = {
    say: text => { caption.textContent = text; },
    shot({ms, zoom, reach, press}) {
      document.body.style.transform = `scale(${zoom})`;
      const box = document.querySelector('input').getBoundingClientRect();
      const x = 590 + (box.x + box.width * .8 - 590) * reach, y = 268 + (box.y + box.height * .8 - 268) * reach;
      pointer.style.transform = `translate(${x}px, ${y}px)`;
      Object.assign(ring.style, {left: x + 'px', top: y + 'px', scale: .5 + press, opacity: 1 - press});
      // The page's own transitions follow the film, not the clock on the wall.
      for (const change of document.getAnimations()) {
        change.pause();
        change.currentTime = ms;
      }
    }
  };
}"""


class WrongCount(AssertionError):
    """The counter did not show what the video says."""


def walkthrough(page, scene=lambda *args: None):
    """The steps of the video. Each one checks the counter before it is told."""
    box, left = page.locator("input").first, page.locator("output b")

    def expect_left(number):
        if left.inner_text() != str(number):
            raise WrongCount(f"Se esperaban {number} y la lista muestra {left.inner_text()}.")

    expect_left(3)
    scene("start")
    box.check()
    expect_left(2)
    scene("check")
    box.uncheck()
    expect_left(3)
    scene("undo")
    scene("next")


def ease(p):
    p = min(1, max(0, p))
    return p * p * (3 - 2 * p)


def shot(name, t):
    """Camera zoom, how close the pointer is to the bread, and how far a press has gone."""
    if name == "start":
        return 1 + .1 * ease(t - 2.4), ease(t - 2.4), 1
    if name == "check":
        return 1.1, 1, min(1, t / .45)
    if name == "undo":
        return 1.1 - .1 * ease(t - 2.8), 1 - ease(t - 2.8), min(1, t / .45)
    return 1, 0, 1


class Film:
    """Draws each scene frame by frame and sends it to the encoder."""

    def __init__(self, page, script, encoder):
        self.page, self.encoder, self.poster = page, encoder, None
        self.script = dict(zip(("start", "check", "undo", "next"), script, strict=True))

    def scene(self, name):
        seconds, text = self.script[name]
        self.page.evaluate("text => crew.say(text)", text)
        before = None
        for frame in range(round(seconds * FPS)):
            t = frame / FPS
            now = shot(name, t)
            if now != before or t < .5:
                zoom, reach, press = before = now
                self.page.evaluate("shot => crew.shot(shot)", {"ms": 1000 * t, "zoom": zoom, "reach": reach, "press": press})
                picture = Image.open(BytesIO(self.page.screenshot())).convert("RGB")
                self.poster = self.poster or picture
            self.encoder.stdin.write(picture.tobytes())


def seconds_of(audio):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", audio]))


def narrate(folder, clips, script):
    """Place each line at the start of its scene and level the track."""
    inputs, filters, at = [], [], 0
    for i, ((seconds, text), clip) in enumerate(zip(script, clips, strict=True)):
        if LEAD + seconds_of(clip) > seconds - .1:
            raise SystemExit(f"La frase «{text}» dura más que su escena.")
        inputs += ["-i", clip]
        filters.append(f"[{i}:a]aresample=48000,adelay={round(1000 * (at + LEAD))}:all=1[a{i}]")
        at += seconds
    mix = "".join(f"[a{i}]" for i in range(len(clips)))
    filters.append(f"{mix}amix=inputs={len(clips)}:normalize=0,loudnorm=I=-16:TP=-2:LRA=7,apad")
    track = folder / "voice.m4a"
    subprocess.run(["ffmpeg", "-v", "error", *inputs, "-filter_complex", ";".join(filters), "-t", str(at),
                    "-ar", "48000", "-ac", "1", "-c:a", "aac", "-b:a", "96k", track], check=True)
    return track


def record(browser, lang, voice=None):
    media = ROOT / "assets/media"
    video = media / ("compras.en.mp4" if lang == "en" else "compras.mp4")
    page = browser.new_page(viewport={"width": 640, "height": 360}, device_scale_factor=2)
    page.goto((ROOT / "demo/compras.html").as_uri() + "?lang=" + lang)
    page.evaluate(CREW)
    with TemporaryDirectory() as tmp:
        silent, final = Path(tmp) / "silent.mp4", Path(tmp) / "final.mp4"
        track = narrate(Path(tmp), [Path(voice) / f"{lang}-{i}.wav" for i in range(1, 5)], SCRIPT[lang]) if voice else video
        command = ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "1280x720", "-r", str(FPS),
                   "-i", "-", "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p", silent]
        with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
            film = Film(page, SCRIPT[lang], encoder)
            walkthrough(page, film.scene)
        if encoder.returncode:
            raise SystemExit(encoder.returncode)
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", silent, "-i", track, "-map", "0:v", "-map", "1:a:0",
                        "-c", "copy", "-movflags", "+faststart", final], check=True)
        video.write_bytes(final.read_bytes())
        film.poster.save(video.with_suffix(".webp"), quality=82, method=6)
    page.close()
    print(f"{video.relative_to(ROOT)} · {seconds_of(video):.1f} s · {video.stat().st_size // 1024} KB")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--lang", choices=SCRIPT, help="Graba un solo idioma. Sin esta opción graba los dos.")
    parser.add_argument("--chrome", action="store_true", help="Usa Chrome en lugar de Chromium.")
    parser.add_argument("--voice", metavar="CARPETA", help="Carpeta con es-1.wav … es-4.wav y en-1.wav … en-4.wav. Sin ella se conserva la narración actual.")
    args = parser.parse_args()
    with sync_playwright() as api:
        browser = api.chromium.launch(channel="chrome" if args.chrome else None)
        for lang in [args.lang] if args.lang else SCRIPT:
            record(browser, lang, args.voice)
        browser.close()
