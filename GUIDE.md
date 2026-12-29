# Cómo trabajo con agentes

## 1. De una frase a una tarea verificable

1. Digo «ponme al día» o escribo `/ketchup` para revisar el estado sin editar. Para retomar contexto uso «en qué quedamos» o `/recall`.
2. Defino qué prueba tiene que pasar. Para un arreglo corto mantengo un único ejecutor. Con `/tdd` pido empezar por una prueba que falle.
3. Si dos tareas tienen rutas distintas, reviso dependencias y recursos exclusivos antes de repartirlas. En el [laboratorio](https://ordenador.cl/agentic-playbook/dag-lab.html#simulador), prueba el puerto compartido incluso con copias de trabajo aisladas.
4. Verifico el resultado integrado y comparo el tiempo y el costo estimado con un solo agente.

### Para empezar · Lista de compras

En la [portada](https://ordenador.cl/agentic-playbook/?lang=es#explorar) elige qué quieres hacer y después una tarea. Una animación muestra cómo la resuelve el agente. Puede ser Claude Code, Codex, Antigravity o uno distinto cada vez, y la página recuerda cuál elegiste. Puedes pausarla, repetirla o saltar a un paso. Parte en silencio y el botón del parlante activa el sonido. Si copias la dirección con el sonido encendido, quien la abra lo escucha desde su primer toque en la página. Debajo está el pedido, listo para copiar, primero con palabras comunes y después con el comando. Pulsa `/` y escribe lo que necesitas para buscar entre los 40 ejemplos.

Cada ejemplo tiene su propio enlace. Cuando eliges uno, cambia la dirección del navegador. Cópiala y quien la abra llega al mismo ejemplo. También puedes escribirla tú: `example` dice cuál es y lo que va después de `#` dice en qué parte de la página está.

| Para llegar a | Enlace |
|---|---|
| Una de las 40 tareas | [`?example=tdd#ejemplos`](https://ordenador.cl/agentic-playbook/?example=tdd#ejemplos) |
| Una frase para empezar | [`?example=recall#frases`](https://ordenador.cl/agentic-playbook/?example=recall#frases) |
| La comparación entre un agente y varios | [`?lang=es#uno-o-varios`](https://ordenador.cl/agentic-playbook/?lang=es#uno-o-varios) |
| Uno de sus tres casos | [`?example=arreglar#flujo`](https://ordenador.cl/agentic-playbook/?example=arreglar#flujo) |
| Lo que encuentre una palabra | [`?example=video`](https://ordenador.cl/agentic-playbook/?example=video) |

Agrega `&sound=on` antes de `#` para que la animación parta con sonido. Con `&agent=codex` todos los agentes son Codex. También puedes poner `claude` o `antigravity`.

Todos usan la misma [lista de compras](https://ordenador.cl/agentic-playbook/demo/compras.html). Marca el pan y faltan dos productos. Desmárcalo y vuelven a faltar tres.

El [simulador](https://ordenador.cl/agentic-playbook/dag-lab.html#simulador) parte con esa lista. En la primera ronda van juntas la lista y su guía, porque usan archivos distintos. El video espera a que las dos estén probadas.

### ¿Basta con probar lo que sale en el video?

El [video de /ketchup-video](assets/media/compras.mp4) marca y desmarca el pan. Para saber qué fallos se le escapan hice seis copias de la lista. En cada una, el contador ignora una acción sobre un producto.

| Prueba | Lista original | Fallos que detectó |
|---|---|---|
| Repetir los pasos del video, que solo toca el pan | Pasa | 2 de 6 |
| Marcar y desmarcar cada producto por separado | Pasa | 6 de 6 |

Para repetirla, ejecuta desde la raíz con Python 3 en un entorno virtual.

```sh
python3 -m pip install playwright pillow
python3 -m playwright install chromium
python3 -B scripts/prueba_compras.py
```

Si ya tienes Chrome, omite el segundo comando y añade `--chrome` al último.

Para regenerar el video necesitas además FFmpeg. Ejecuta `python3 scripts/compras.py`. El script comprueba el contador antes de mostrar cada paso y reemplaza el MP4 y su portada en los dos idiomas. Con `--lang es` o `--lang en` graba uno solo. Conserva la narración que ya tiene el video. Para cambiarla usa `--voice` con una carpeta que tenga cuatro audios por idioma, de `es-1.wav` a `es-4.wav` y de `en-1.wav` a `en-4.wav`.

### Un caso completo · Ritmo 8

Ritmo 8 es una caja de ritmos. La construí con dos agentes y es el caso del artículo y de las [diez láminas](https://ordenador.cl/agentic-playbook/carousel.html). En el [instrumento](https://ordenador.cl/agentic-playbook/demo/index.html) pulsa **Reproducir**, activa la caja en el paso 8 y pulsa **Restablecer**. Deben quedar activos el bombo en 1 y 5 y la caja en 3 y 7, con la reproducción detenida.

Para regenerar su [video](assets/media/ritmo.mp4) ejecuta `python3 scripts/ritmo.py`, con los mismos programas. El script comprueba cuatro estados y reemplaza el MP4, su portada y las capturas de los dos patrones en `assets/media/`. Con `--en` solo reemplaza el video en inglés. Conserva la narración del MP4. Para grabar los subtítulos con una voz instalada en macOS añade `--voice Paulina` en español o `--en --voice Samantha` en inglés.

Los dos videos miden 1280 × 720. Los que pides con `/ketchup-video` usan láminas de 1920 × 1080.

[¿Un agente de IA o dos? Lo que medí en tres tareas](https://ordenador.cl/agentic-playbook/docs/ritmo-8.es.html) · [One AI Agent or Two? What I Measured in Three Tasks](https://ordenador.cl/agentic-playbook/docs/ritmo-8.en.html)

### Probar Restablecer

En [Ritmo 8](https://ordenador.cl/agentic-playbook/demo/index.html), apaga el bombo del paso 1. Pulsa **Restablecer**. ¿Volvió el golpe? Pulsa otra vez. El patrón debe seguir igual. Prueba ahora con cualquier otro botón, uno por vez.

¿Cómo sé que la prueba descubriría un fallo? Hice 16 copias temporales. En cada una, **Restablecer** omitía un botón distinto.

| Prueba | Demo original | Fallos inducidos que detectó |
|---|---|---|
| Seguir el recorrido del video, que cambia la caja del paso 8 | Pasa | 1 de 16 |
| Cambiar cada botón por separado y comparar todo el patrón tras el primer y el segundo reinicio | Pasa | 16 de 16 |

El video comprueba los 16 botones al final, pero 15 ya estaban en su estado inicial. Por eso hay que cambiar cada uno antes de restablecer. El ejercicio solo cubre omisiones individuales. La calidad del audio y las combinaciones de golpes quedan fuera.

Con un agente usaría `/tdd` («primero la prueba») para pedir una prueba que falle en la copia y pase en el original. Con `/show-me-your-work` («deja evidencia») pediría un registro de cada decisión que apunte al resultado por botón. Las frases entre comillas bastan para que el agente abra cada comando.

Para repetir la comparación, ejecuta desde la raíz con Python 3 en un entorno virtual.

```sh
python3 -m pip install playwright pillow
python3 -m playwright install chromium
python3 -B scripts/prueba_ritmo.py
```

Si ya tienes Chrome, omite el segundo comando y añade `--chrome` al último. El [experimento](scripts/prueba_ritmo.py) reutiliza la prueba que genera el video y guarda las copias y capturas en una carpeta temporal. Deja intactos el instrumento y el MP4.

Para comprobar la portada con Chrome y Playwright, ejecuta `python3 -B scripts/prueba_portada.py`. Revisa los tres mensajes para empezar, las 40 animaciones con sus sonidos, el buscador y los pedidos en los dos idiomas, con dos anchos de pantalla y dos temas. También prueba la versión con imágenes, que aparece en equipos sin tarjeta gráfica.

### Mis comandos

Instala con `./install.sh --pstack` o [pídeselo a tu agente](https://ordenador.cl/agentic-playbook/?lang=es#empezar). Después abre una sesión nueva y pide lo que necesitas, escrito o dictado. Si el pedido incluye una frase de un comando, el agente lo abre solo. «Arregla el contador, pero primero la prueba» abre `/tdd`. El [diccionario](https://ordenador.cl/agentic-playbook/index.html#comandos) muestra las frases de cada uno. Con otras palabras también suele acertar, sobre todo con un modelo grande. [Lo medí con tres modelos](docs/EVIDENCE.md#7-commands-from-plain-words--december-28-2026).

En Codex CLI 0.176 o más nuevo falta un paso. Desde esa versión le muestra al agente [solo el nombre de cada comando](https://learn.chatgpt.com/docs/build-skills.md). Para que también vea las frases, agrega esto en `~/.codex/config.toml` y reinícialo. El instalador te lo recuerda, pero no toca ese archivo.

```toml
[features]
omit_skill_descriptions = false
```

Sin esas líneas, en Codex escribe `$` y el nombre, como en `$tdd`.

El adaptador usa `pstack/gen.py` para generar los comandos desde [aliases.tsv](pstack/aliases.tsv). Para añadir frases sigue el [formato de aliases.local.tsv](pstack/README.md) en `~/.agents/pstack/` y vuelve a ejecutar el instalador con `--pstack`. Guarda reglas propias en `overrides.md` en esa misma carpeta. El adaptador pide leerlas una vez por sesión. Pueden cambiar el estilo y la forma de trabajar, pero no las aprobaciones. Si editas `aliases.tsv`, ejecuta `python3 scripts/catalog.py` para actualizar el diccionario de la portada.

### Comparar uno y dos agentes

El [tablero](https://ordenador.cl/agentic-playbook/dag-lab.html#metricas) muestra qué cambió en tres tareas al sumar otro agente. Para medirlo en tus proyectos sigue [los cuatro pasos del kit](benchmarks/README.md). Al final tienes una tabla con el cambio de tiempo y de costo. Son pocas tareas, así que revisa también los [límites del piloto](docs/EVIDENCE.md#4-limits).

También comparé tres formas de encontrar un archivo. En 20 consultas, el correcto apareció entre los tres primeros resultados 19 veces con el árbol local, 18 con BM25 y 11 con el índice vectorial.

## 2. Prompt vs. `AGENTS.md` vs. Skill vs. DAG Swarm

| Pieza | Qué resuelve | Cuándo vive |
|---|---|---|
| **Prompt** | El objetivo concreto de este turno | Efímero (muere al cerrar la sesión) |
| **`AGENTS.md`** | Contrato base y puertas según costo de deshacer | Activo en cada sesión del repositorio |
| **Skill (`SKILL.md`)** | Receta repetible que se abre con una frase o con `/` | Bajo demanda |
| **DAG / Swarm** | Grupo acotado de workers en olas sin solapamiento | Solo cuando `>= 2` escritores independientes o lectura pesada justifican el costo |

---

## 3. Los 4 Pilares

### Pilar 1 — Economía de contexto
- **Acciones:** rotar sesiones antes de que crezca demasiado el contexto con un resumen breve de decisiones e hipótesis descartadas; filtrar con scripts deterministas (0 tokens LLM) antes de despertar un modelo; y mantener al mínimo el catálogo de skills siempre cargadas.
- **Rutinas en silencio:** antes de llamar a un modelo, un script comprueba si algo cambió. Si no hay novedades, termina sin enviar mensajes. Si el script falla, sí avisa.

### Pilar 2 — La Pirámide Invertida de Confianza (`@poteto`)
Cuando un error se repite, sube el nivel de defensa en este orden:
1. **Arquitectura, tipos y rutas** (hacer imposible el estado inválido, ej. rechazar `..` y rutas absolutas en el router).
2. **Lints, hooks, scripts y tests reales** (`lint-skills.py`, `test_install.sh`, `dag-router.py`).
3. **Skills y prosa mínima** (principios breves, sin repetir en cada wrapper lo que ya está en un adaptador).
4. **Revisión humana** (aprobar evidencia ejecutada, no cazar errores mecánicos a ojo).

### Pilar 3 — Paralelismo controlado por DAG
- **Compuerta previa (`pstack/dag-router.py`):** usa ordenamiento topológico de Kahn (falla con código `2` ante ciclos o dependencias desconocidas) y detecta colisiones léxicas de escritura más `exclusive_resources` compartidos (`ports`, `db`, `browser`) incluso con worktrees aislados.
- **1 agente por defecto.** En dos tareas separables, dos agentes ahorraron entre un 30 y un 50 % de tiempo y elevaron el costo estimado entre un 30 y un 50 %. En el único arreglo acoplado, el tiempo subió menos de un 5 % y el costo estimado entre un 90 y un 95 %. Son rangos redondeados. Las tareas acopladas y las cadenas en las que cada paso espera al anterior se quedan en un agente con cualquier perfil.
- **Prueba de cierre por tarea:** añade `verify` con un comando o un resultado observable. Si falta en una tarea que escribe, el router avisa y deja continuar.
- **Encargo de seis líneas (`--briefs`):** objetivo, entradas, rutas, skill, prueba de cierre y siguiente paso. Sale del plan, sin gastar tokens del modelo. [Pruébalo en el simulador](https://ordenador.cl/agentic-playbook/dag-lab.html#simulador) con «Falta la prueba».
- **Verificador independiente:** quien construye no auto-aprueba; ninguna tarea arranca hasta verificar las que necesita. Con `speed` no espera al resto de la ola.

### Pilar 4 — Autonomía por costo de deshacer
1. **Interno reversible:** leer, investigar, editar en rama/worktree y correr tests locales sin pedir permiso en cada paso.
2. **Sale del equipo:** abrir/mergear PR, publicar o enviar mensajes externos requiere borrador + evidencia y aprobación explícita (salvo autorización expresa en la sesión).
3. **Irreversible:** `force-push`, borrados destructivos, cambios de credenciales/permisos o migraciones en producción exigen confirmación humana explícita.
4. **Regla de los 2 fallos:** tras 2 intentos fallidos con la misma premisa, parar, registrar qué falló y cambiar de enfoque.

---

## 4. Arquitectura modular del paquete

- **Núcleo instalado por defecto (`./install.sh`):**
  1. **`atlas`** — Arma una página sin conexión con la arquitectura, las capacidades y la evidencia de un producto. Un script revisa cada cita y dibuja el mapa. [Mira el de este Playbook](https://ordenador.cl/agentic-playbook/docs/atlas.html).
  2. **`deslop`** — Limpieza de código pre-PR (wrappers sobrantes, `try/catch` mudos, helpers muertos) con chequeo `git log -S` antes de borrar comentarios `IMPORTANT`/`HACK`/`FIXME`.
  3. **`narrate-qa`** — Convierte walkthroughs (voz/video/capturas) en tickets con causa raíz o genera 3–4 variantes numeradas *Roll-Call*.
- **Opcional arte (`--art`):**
  4. **`visual-art-direction`** — Sunlit Patchwork, acuarela sobre papel con perillas de madera y cables de audio.
- **Opcional `pstack` (`--pstack`):**
  - Adaptador único `adapter.md` (`<= 4 KB`), modelo de tiers `models.md`, plantilla `overrides.example.md` nunca sobrescrita al actualizar, `dag-router.py` y **36 comandos** generados desde `pstack/aliases.tsv`. En cada sesión el agente lee una línea por comando, menos de 8 KB en total, y con eso reconoce sus frases ([por qué](adr/ADR-002-comandos-con-tus-palabras.md)).

---

## 5. Multi-proveedor sin duplicar ni pisar instalaciones ajenas

- Instalación única en `~/.agents/skills/` marcada con `source: agentic-playbook` (nunca borra ni pisa skills de terceros, y solo enlaza harnesses que ya existen en tu equipo).
- Claude Code, Antigravity, OpenCode y Copilot reciben enlaces a todas las skills instaladas. Codex lee `~/.agents/skills/` directamente.

## Exportar

Abre [Ritmo 8 en diez láminas](https://ordenador.cl/agentic-playbook/carousel.html). La sexta reproduce el resumen en video. En PDF y PNG aparece una ilustración con el resultado de la prueba. La [séptima](https://ordenador.cl/agentic-playbook/carousel.html#prueba) compara las dos pruebas y la última te invita a repetir el ejercicio. Usa **Guardar PDF** con márgenes y encabezados desactivados. Para generar también los PNG de 1080 × 1350 desde la raíz del proyecto, con Python 3 y Playwright, ejecuta lo siguiente.

```sh
python3 -m playwright install chromium
python3 scripts/export.py ../playbook-export
```

Si ya tienes Chrome, puedes omitir la instalación de Chromium y añadir `--chrome` al segundo comando. Elige una carpeta de salida fuera del repositorio.
