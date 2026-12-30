# Agentic Playbook

[English](README.md) · [Mario Faúndez](https://mfaundez.com/)

Agentic Playbook es mi guía para quienes programan con agentes. Incluye cuatro habilidades propias y **36 comandos adaptados de [pstack](https://github.com/cursor/plugins/tree/main/pstack), de Lauren Tan**.

Empiezo con un agente. Antes de sumar otro verifico dependencias, rutas de escritura y recursos compartidos. Después comparo tiempo, costo estimado y pruebas.

[Probar la lista de compras](https://ordenador.cl/agentic-playbook/index.html?lang=es#ejemplos) · [Ver un video de ejemplo](https://ordenador.cl/agentic-playbook/index.html?lang=es&example=ketchup-video#ejemplos) · [Repetir el experimento](GUIDE.md#basta-con-probar-lo-que-sale-en-el-video) · [Buscar comandos](https://ordenador.cl/agentic-playbook/index.html?lang=es#comandos) · [Simular un conflicto](https://ordenador.cl/agentic-playbook/dag-lab.html#simulador) · [Diez láminas](https://ordenador.cl/agentic-playbook/carousel.html) · [Exportar](GUIDE.md#exportar)

[¿Un agente de IA o dos? Lo que medí en tres tareas](https://ordenador.cl/agentic-playbook/docs/ritmo-8.es.html) · [One AI Agent or Two? What I Measured in Three Tasks](https://ordenador.cl/agentic-playbook/docs/ritmo-8.en.html)

## Empieza en tres mensajes

Escríbelos o díctalos en Claude Code o Codex. No tienes que aprenderte los comandos.

1. «Instala el Agentic Playbook en este computador. Está en github.com/ordenador/agentic-playbook»
2. En un chat nuevo, dentro de tu proyecto: «Reparte el trabajo: busca errores, textos confusos y enlaces rotos en este proyecto». Tres agentes trabajan a la vez y recibes un solo informe.
3. Sigue conversando. Con «no entendí» te lo explica en simple, con «qué falta» te dice qué queda pendiente y con «sé crítico» busca fallas y te muestra la prueba de cada una.

Cada frase abre un comando, que le entrega a tu agente un prompt completo. [Mira en qué se convierte cada mensaje](https://ordenador.cl/agentic-playbook/index.html?lang=es#empezar).

## Instalación desde la terminal

Necesitas Git, Bash y Python 3.

```bash
git clone https://github.com/ordenador/agentic-playbook.git
cd agentic-playbook
./install.sh --dry-run
./install.sh --pstack
```

Esto instala tres habilidades (`atlas`, `deslop`, `narrate-qa`), el planificador y los 36 comandos. Abre una sesión nueva y pide lo que necesitas con tus palabras, escritas o dictadas. Por ejemplo, «ponme al día con este proyecto» abre `/ketchup`. El [diccionario](https://ordenador.cl/agentic-playbook/index.html?lang=es#comandos) muestra las frases de cada comando. En Codex CLI 0.176 o más nuevo falta [una línea de configuración](GUIDE.md#mis-comandos).

Ejecuta `./install.sh` para instalar solo las tres habilidades. Agrega `--art` para incluir dirección visual. El instalador copia a `~/.agents/skills/` y enlaza las herramientas compatibles que encuentra. Para desinstalar las habilidades, usa `./install.sh --uninstall`. Las descargas y tus ajustes quedan en `~/.agents/pstack/`.

## Prueba el router DAG en 5 segundos (sin instalar nada)

Valida dependencias, detecta rutas superpuestas y genera olas de ejecución con **0 tokens LLM**:

```bash
python3 -B pstack/dag-router.py <<'JSON'
{
  "goal": "Generate 7 images (4 -> 3)",
  "tasks": [
    {"id": "img1", "writes": ["out/1.webp"]},
    {"id": "img2", "writes": ["out/2.webp"]},
    {"id": "img3", "writes": ["out/3.webp"]},
    {"id": "img4", "writes": ["out/4.webp"]},
    {"id": "img5", "depends_on": ["img1", "img2", "img3", "img4"], "writes": ["out/5.webp"]},
    {"id": "img6", "depends_on": ["img1", "img2", "img3", "img4"], "writes": ["out/6.webp"]},
    {"id": "img7", "depends_on": ["img1", "img2", "img3", "img4"], "writes": ["out/7.webp"]}
  ]
}
JSON
```

Salida esperada: `2 waves` (`Wave 1: [img1, img2, img3] -> [img4]`, `Wave 2: [img5, img6, img7]`) bajo el perfil `efficient` por defecto. También verás un aviso: ninguna tarea dice cómo se comprueba. Añade `verify` a cada una y usa `--briefs` para generar el encargo de seis líneas que recibe cada agente.

---

## Qué incluye este repositorio

- **[`skills/`](skills/)** — Skills originales propias (`< 3 KB` cada una, con instrucciones en inglés):
  - **`atlas`** *(default)* — Arma una página con la arquitectura, las capacidades y la evidencia de un producto. Rechaza citas a archivos que ya no existen. [Ver el atlas de este Playbook](https://ordenador.cl/agentic-playbook/docs/atlas.html).
  - **`deslop`** *(default)* — Higiene de código pre-PR con resguardo `git log -S` antes de tocar `IMPORTANT`/`HACK`/`FIXME`.
  - **`narrate-qa`** *(default)* — Walkthroughs narrados → tickets con causa raíz, o variantes numeradas *Roll-Call*.
  - **`visual-art-direction`** *(opt-in `--art`)* — Sunlit Patchwork, acuarela con perillas de madera y cables de sintetizador.
- **[`pstack/`](pstack/README.md)** *(opt-in `--pstack`)* — Fuente única `aliases.tsv` → `gen.py` (36 comandos con frases en español e inglés), adaptador [`adapter.md`](pstack/adapter.md), SHA fijado en [`upstream.lock`](pstack/upstream.lock) y [`dag-router.py`](pstack/dag-router.py).
- **[`GUIDE.md`](GUIDE.md)** · **[`index.html`](https://ordenador.cl/agentic-playbook/index.html)** · **[`dag-lab.html`](https://ordenador.cl/agentic-playbook/dag-lab.html)** · **[`carousel.html`](https://ordenador.cl/agentic-playbook/carousel.html)** — Guía didáctica, laboratorio interactivo DAG + tablero de métricas y presentación 4:5 exportable a PDF y PNG.
- **[`benchmarks/`](benchmarks/README.md)** · **[`data/benchmarks.json`](data/benchmarks.json)** — Kit para medir en tus proyectos cuándo conviene sumar otro agente, y los resultados de mis tres comparaciones.
- **[`docs/EVIDENCE.md`](docs/EVIDENCE.md)** · **[`adr/`](adr/)** — Lo que medí, hasta dónde llega cada resultado y las decisiones de arquitectura.
- **[`docs/INDICE.md`](docs/INDICE.md)** · **[`docs/referentes.md`](docs/referentes.md)** — Índice cronológico y mapa de referentes.
- **[`LICENSE`](LICENSE)** · **[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md)** — Licencia MIT y atribución upstream de `pstack` (`@poteto`).
