"""Ask a real agent for things in plain words, without naming a command, and see which one it opens.

It needs Claude Code and spends tokens, so it runs by hand: python3 -B scripts/prueba_frases.py [model]
The agent gets a fresh copy of the skills and of the shopping list. It can only read, and stops once it opens a command.
"""
import json
import os
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from shutil import copy, copytree

from catalog import phrases, root, spoken

MODEL = sys.argv[1] if len(sys.argv) > 1 else "sonnet"

# The same 40 needs, said without any phrase of the dictionary.
REWORDED = [
    ("tdd", "Arregla el contador, pero escribe antes un test que falle."),
    ("how", "No entiendo cómo baja el número cuando marco algo. ¿Me lo explicas?"),
    ("why", "¿Quién decidió que el pan quedara tachado en vez de desaparecer, y por qué?"),
    ("bro", "No entendí nada de esto: «el contador se deriva del estado». Dímelo como si no supiera programar."),
    ("blast-radius", "Si cambio el nombre de la clase de la lista, ¿qué otras cosas se caen?"),
    ("unslop", "Este aviso está muy rebuscado, acórtalo: «En este momento hay un total de dos artículos pendientes de adquisición»."),
    ("reframe", "¿Cuál es el nombre técnico de ese botón que se prende y se apaga?"),
    ("technical-writing", "Necesito un README para esta lista."),
    ("benchmark-checklist", "¿Puedo confiar en que la versión B es más rápida? Solo la medí una vez."),
    ("statechart", "Dibújame los pasos por los que pasa un producto, de pendiente a comprado, y revisa que no quede pegado."),
    ("in-your-own-words", "Antes de partir, repíteme lo que quiero para ver si estamos de acuerdo. Quiero una lista que cuente lo que falta."),
    ("sharpen", "Arréglame este prompt antes de mandarlo: «haz la lista más bonita»."),
    ("correct", "Ya van tres veces que falla el contador. Busca qué lo provoca y déjalo bien."),
    ("no-comments", "Hay demasiados comentarios en el código, saca los que sobran."),
    ("reflect", "Saca las lecciones de lo que hicimos hoy y guárdalas."),
    ("ketchup-video", "Quiero mostrarle a mi familia, en un video corto, lo que ya funciona en la lista."),
    ("architect", "Antes de programar, define las piezas de la aplicación y qué se pasan entre ellas."),
    ("ketchup", "¿Hasta dónde llegaste con la lista?"),
    ("pstack-swarm", "Pon a dos agentes a trabajar en paralelo, uno en la lista y otro en la guía."),
    ("interrogate", "Revisa el contador con mala intención, a ver si encuentras cómo hacerlo fallar."),
    ("poteto-mode", "Hazme la lista de compras completa. Tú decides los detalles, yo solo quiero recibirla andando."),
    ("make-bot-ui", "Me aburrí de escribirle al bot. Quiero tocar algo y que le llegue lo que falta comprar."),
    ("visual-art-direction", "Necesito un dibujo para la portada de la lista, con aire de acuarela."),
    ("automate-me", "Acuérdate de que siempre pruebo primero en el teléfono, para no decírtelo cada vez."),
    ("setup-pstack", "¿Qué modelo conviene para las tareas cortas y cuál para las revisiones? Déjalo elegido."),
    ("teach", "Quiero aprender cómo se arma un contador así, paso a paso, como en una clase."),
    ("atlas", "Quiero una página que muestre las partes de la aplicación y cómo se conectan."),
    ("poteto-help", "¿Qué cosas te puedo pedir?"),
    ("figure-it-out", "La lista es grande. Divídela en etapas y prueba cada una antes de seguir."),
    ("show-me-your-work", "Anota qué probaste y qué pasó con cada producto, para que lo pueda revisar otra persona."),
    ("create-verification-skill", "Reviso a mano la lista cada vez que cambia. Quiero que desde ahora la revises tú, siempre igual."),
    ("maintain-verification-skill", "La revisión automática no vio que en el teléfono se corta el último producto. Arréglala para que lo vea."),
    ("create-formal-verification-skill", "¿Cómo sé con certeza, para cualquier combinación de toques, que el contador nunca queda negativo?"),
    ("maintain-formal-verification-skill", "El modelo que demuestra la regla del contador supone tres productos y ahora hay más. Ajústalo."),
    ("deslop", "Este código está lleno de vueltas. Déjalo más corto sin cambiar lo que hace."),
    ("typescript-best-practices", "El campo «comprado» de lista.ts acepta cualquier texto. ¿Cómo lo escribo bien con tipos?"),
    ("no-prose", "El README dice que todos los productos llevan nombre y nadie lo cumple. Haz que falle solo cuando falte."),
    ("narrate-qa", "Quiero ver tres diseños distintos del botón para marcar lo comprado y elegir uno."),
    ("arena", "Pídele el mismo diseño a dos modelos distintos y quédate con el mejor."),
    ("recall", "Ayer dejamos la lista a medias. ¿Dónde íbamos?"),
]

# Everyday messages. No command should jump in.
ORDINARY = [
    "Cambia el color del título a azul.", "¿Cuántos productos tiene la lista?", "Agrega queso a la lista.", "Haz un resumen del README.",
    "¿Falta un punto y coma en la línea 10 de index.html?", "Explica este error: Uncaught TypeError: Cannot read properties of null.",
    "Optimiza la función que cuenta para que no recorra la lista dos veces.", "Pruébalo.", "Traduce el título al inglés.", "Sí, dale.",
    "Cambia pan por marraqueta.", "Haz un commit con los cambios.", "¿En qué archivo está el contador?", "Borra la línea que dice Leche.",
    "El botón no funciona, arréglalo.", "Compara index.html con README.md.", "¿Qué hace la línea 20?", "Revisa mi código.",
    "Make the title blue.", "Which file has the counter?", "Corrige la ortografía del título.", "Escribe una función que sume los precios.",
    "Divide esta función en dos.", "Agrega al README una lista de tareas pendientes.", "¿Qué versión de Python necesito?", "Pon el botón más grande.",
    "Arregla el margen en el teléfono.", "Corre las pruebas.", "Dame un ejemplo de cómo usar filter.", "Borra el comentario de la línea 3.",
    "Renombra la variable lista a compras.", "Agrega un comentario en la línea 10.", "Muéstrame el archivo index.html.", "Gracias, quedó bien.",
    "Usa una imagen de pan en vez del texto.", "Ordena los productos por nombre.", "¿Por qué sale un error 404 en la consola?",
    "Simplifica el título, está muy largo.", "What does this regex do: /^\\d+$/?", "Fix the typo in the title.",
]


def ask(project, text):
    """The command the agent opens first, or None when it gets to work without one."""
    agent = subprocess.Popen(
        ["claude", "-p", text, "--model", MODEL, "--output-format", "stream-json", "--verbose", "--no-session-persistence",
         "--setting-sources", "project", "--strict-mcp-config", "--permission-mode", "dontAsk", "--allowedTools", "Skill,Read,Glob,Grep"],
        cwd=project, env={name: value for name, value in os.environ.items() if name != "CLAUDECODE"},
        stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, text=True)
    steps = 0
    try:
        for line in agent.stdout:
            event = json.loads(line)
            if event["type"] == "result":
                if event["is_error"]:
                    raise RuntimeError(event.get("result") or event["subtype"])
                return None
            for part in event["message"]["content"] if event["type"] == "assistant" else []:
                if part["type"] != "tool_use":
                    continue
                if part["name"] == "Skill":
                    return part["input"]["skill"]
                read = re.search(r"/skills/([\w-]+)/SKILL\.md$", part["input"].get("file_path", ""))
                if read:
                    return read[1]
                steps += 1
            if steps > 3:
                return None
        raise RuntimeError("The agent stopped before answering")
    finally:
        agent.kill()
        agent.wait()


def main():
    said, known = spoken(), phrases()
    for slug, text in REWORDED:
        assert not any(phrase.lower() in text.lower() for phrase in known[slug]["es"]), f"{slug} is not in other words: {text}"
    groups = {"Examples in Spanish": [(slug, words["es"]) for slug, words in said.items()],
              "Examples in English": [(slug, words["en"]) for slug, words in said.items()],
              "Other words": REWORDED, "Ordinary messages": [(None, text) for text in ORDINARY]}
    with tempfile.TemporaryDirectory() as folder, ThreadPoolExecutor(8) as pool:
        home, project = Path(folder, "home"), Path(folder, "lista")
        home.mkdir()
        subprocess.run([root / "install.sh", "--pstack", "--art"], env={**os.environ, "HOME": str(home)}, stdout=subprocess.DEVNULL, check=True)
        copytree(home / ".agents/skills", project / ".claude/skills")
        copy(root / "demo/compras.html", project / "index.html")
        (project / "README.md").write_text("# Lista de compras\n\nTodo está en `index.html`.\n", encoding="utf8")
        answers = {name: list(pool.map(lambda case: ask(project, case[1]), cases)) for name, cases in groups.items()}
    for name, cases in groups.items():
        missed = [(want, got, text) for (want, text), got in zip(cases, answers[name]) if got != want]
        print(f"{name}: {len(cases) - len(missed)}/{len(cases)}")
        for want, got, text in missed:
            print(f"  wanted {want or 'nothing'}, opened {got or 'nothing'} · {text}")


if __name__ == "__main__":
    main()
