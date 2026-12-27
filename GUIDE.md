# Cómo trabajo con agentes

## 1. De una frase a una tarea verificable

1. Digo «ponme al día» o escribo `/ketchup` para revisar el estado sin editar. Para retomar contexto uso «en qué estábamos ayer» o `/recall`.
2. Defino qué prueba tiene que pasar. Para un arreglo corto mantengo un único ejecutor. Con `/tdd` pido empezar por una prueba que falle.
3. Si dos tareas tienen rutas distintas, reviso dependencias y recursos exclusivos antes de repartirlas. En el [laboratorio](dag-lab.html#simulador), prueba el puerto compartido incluso con copias de trabajo aisladas.
4. Verifico el resultado integrado y comparo el tiempo y el costo estimado con un solo agente.

### Para empezar · Lista de compras

En la [portada](https://ordenador.cl/agentic-playbook/?lang=es#explorar), elige qué quieres hacer. Cada categoría reúne tareas relacionadas. Pulsa `/` para buscar entre los 40 ejemplos o usa las flechas junto a la maqueta para cambiar de categoría.

Abre la [lista de compras](https://ordenador.cl/agentic-playbook/?lang=es#ejemplos). Marca el pan y verás que quedan dos productos. Desmárcalo y vuelven a quedar tres. En «Explorar los 40 ejemplos» puedes elegir otra tarea y comparar el pedido con su resultado.

### Un ejemplo completo · Ritmo 8

En la [portada](https://ordenador.cl/agentic-playbook/?lang=es#ejemplos) puedes copiar pedidos, ver el [MP4 narrado de /ketchup-video](assets/media/ritmo.mp4) y probar el cambio en el [instrumento](demo/index.html). Pulsa **Reproducir**, activa la caja en el paso 8 y pulsa **Restablecer**. Deben quedar activos el bombo en 1 y 5 y la caja en 3 y 7, con la reproducción detenida.

El [simulador](dag-lab.html#simulador) muestra el plan simplificado de este trabajo. En la primera ronda se pueden editar el instrumento y la portada por separado. La segunda prepara el video tras verificar el resultado integrado. El catálogo propone cómo pedir otras tareas sobre este ejemplo. Las cifras de Suite A corresponden a experimentos independientes.

Para regenerar el video necesitas Python 3, Pillow, Playwright, Chromium y FFmpeg. Ejecuta `python3 scripts/ritmo.py` desde la raíz o añade `--chrome` si usas Chrome. El script comprueba cuatro estados de la demo y reemplaza el MP4, su portada y las capturas de los dos patrones en `assets/media/`. Con `--en` solo reemplaza el video y la portada en inglés. Este MP4 mide 1280 × 720. Los videos que pides con `/ketchup-video` usan láminas de 1920 × 1080. Por defecto conserva la narración del MP4 existente. Para grabar los subtítulos con una voz instalada en macOS añade `--voice Paulina` en español o `--en --voice Samantha` en inglés.

[¿Un agente de IA o dos? Lo que medí en tres tareas](docs/ritmo-8.es.html) · [One AI Agent or Two? What I Measured in Three Tasks](docs/ritmo-8.en.html)

### Probar Restablecer

En [Ritmo 8](demo/index.html), apaga el bombo del paso 1. Pulsa **Restablecer**. ¿Volvió el golpe? Pulsa otra vez. El patrón debe seguir igual. Prueba ahora con cualquier otro botón, uno por vez.

¿Cómo sé que la prueba descubriría un fallo? Hice 16 copias temporales. En cada una, **Restablecer** omitía un botón distinto.

| Prueba | Demo original | Fallos inducidos que detectó |
|---|---|---|
| Seguir el recorrido del video, que cambia la caja del paso 8 | Pasa | 1 de 16 |
| Cambiar cada botón por separado y comparar todo el patrón tras el primer y el segundo reinicio | Pasa | 16 de 16 |

El video comprueba los 16 botones al final, pero 15 ya estaban en su estado inicial. [Elige cuál omitir](index.html#prueba) para ver por qué importa cambiarlo antes. El ejercicio solo cubre omisiones individuales. La calidad del audio y las combinaciones de golpes quedan fuera.

Con un agente usaría `/tdd` («test primero») para pedir una prueba que falle en la copia y pase en el original. Con `/show-me-your-work` («deja evidencia») pediría un registro de cada decisión que apunte al resultado por botón. Ambos requieren escribir el comando.

Para repetir la comparación, ejecuta desde la raíz con Python 3 en un entorno virtual.

```sh
python3 -m pip install playwright pillow
python3 -m playwright install chromium
python3 -B scripts/prueba_ritmo.py
```

Si ya tienes Chrome, omite el segundo comando y añade `--chrome` al último. El [experimento](scripts/prueba_ritmo.py) reutiliza la prueba que genera el video y guarda las copias y capturas en una carpeta temporal. Deja intactos el instrumento y el MP4.

Para comprobar la portada con Chrome y Playwright, ejecuta `python3 -B scripts/prueba_portada.py`. Revisa los dos idiomas, el buscador y los ejemplos en dos anchos de pantalla y dos temas.

### Mis comandos

Instala con `./install.sh --pstack` y abre el [buscador](index.html#comandos). De las 36 entradas de [aliases.tsv](pstack/aliases.tsv), 8 permiten activación por frase cuando la herramienta lo admite. Las otras 28 requieren el comando explícito. Por ejemplo, «hazlo con TDD» ayuda a encontrar `/tdd`.

El adaptador usa `pstack/gen.py` para generar los comandos. Para añadir frases sigue el [formato de aliases.local.tsv](pstack/README.md) en `~/.agents/pstack/` y vuelve a ejecutar el instalador con `--pstack`. Guarda reglas propias en `overrides.md` en esa misma carpeta. El sitio solo lee el índice público. Si editas el TSV público, ejecuta `python3 scripts/catalog.py` para actualizarlo.

### Verificar el tablero de Suite A

El [tablero](dag-lab.html#metricas) muestra rangos redondeados de tres comparaciones. El comando comprueba los datos públicos y la copia sin conexión. Para recalcular los rangos necesitas tus propios registros de ejecución.

```sh
python3 -B -m unittest discover -s benchmarks -p 'test_*.py'
```

Consulta [el método](benchmarks/README.md) y los [límites del piloto](docs/EVIDENCE.md). La prueba de búsqueda de símbolos es independiente. En 20 consultas, el archivo apareció entre los tres primeros resultados 19 veces con el árbol local, 18 con BM25 y 11 con el índice vectorial.

## 2. Prompt vs. `AGENTS.md` vs. Skill vs. DAG Swarm

| Pieza | Qué resuelve | Cuándo vive |
|---|---|---|
| **Prompt** | El objetivo concreto de este turno | Efímero (muere al cerrar la sesión) |
| **`AGENTS.md`** | Contrato base y puertas según costo de deshacer | Activo en cada sesión del repositorio |
| **Skill (`SKILL.md`)** | Receta repetible (`auto-trigger` o `solo-slash`) | Bajo demanda o explícita según alcance |
| **DAG / Swarm** | Grupo acotado de workers en olas sin solapamiento | Solo cuando `>= 2` escritores independientes o lectura pesada justifican el costo |

---

## 3. Los 4 Pilares

### Pilar 1 — Economía de contexto
- **Acciones:** rotar sesiones antes de que crezca demasiado el contexto con un resumen breve de decisiones e hipótesis descartadas; filtrar con scripts deterministas (0 tokens LLM) antes de despertar un modelo; y mantener al mínimo el catálogo de skills siempre cargadas.
- **Rutinas en silencio:** antes de llamar a un modelo, un script comprueba si algo cambió. Si no hay novedades, termina sin enviar mensajes. Si el script falla, sí avisa.

### Pilar 2 — La Pirámide Invertida de Confianza (`@poteto`)
Cuando un error se repite, sube el nivel de defensa en este orden:
1. **Arquitectura, tipos y rutas** (hacer imposible el estado inválido, ej. rechazar `..` y rutas absolutas en el router).
2. **Lints, hooks, scripts y tests reales** (`check-public-safe.sh`, `lint-skills.py`, `test_install.sh`, `dag-router.py`).
3. **Skills y prosa mínima** (principios breves, sin repetir en cada wrapper lo que ya está en un adaptador).
4. **Revisión humana** (aprobar evidencia ejecutada, no cazar errores mecánicos a ojo).

### Pilar 3 — Paralelismo controlado por DAG
- **Compuerta previa (`pstack/dag-router.py`):** usa ordenamiento topológico de Kahn (falla con código `2` ante ciclos o dependencias desconocidas) y detecta colisiones léxicas de escritura más `exclusive_resources` compartidos (`ports`, `db`, `browser`) incluso con worktrees aislados.
- **1 agente por defecto.** En dos tareas separables, dos agentes ahorraron entre un 30 y un 50 % de tiempo y elevaron el costo estimado entre un 30 y un 50 %. En el único arreglo acoplado, el tiempo subió menos de un 5 % y el costo estimado entre un 90 y un 95 %. Son rangos redondeados. Las tareas acopladas y las cadenas en las que cada paso espera al anterior se quedan en un agente con cualquier perfil.
- **Prueba de cierre por tarea:** añade `verify` con un comando o un resultado observable. Si falta en una tarea que escribe, el router avisa y deja continuar.
- **Encargo de seis líneas (`--briefs`):** objetivo, entradas, rutas, skill, prueba de cierre y siguiente paso. Sale del plan, sin gastar tokens del modelo. [Pruébalo en el simulador](dag-lab.html#simulador) con «Falta la prueba».
- **Verificador independiente:** quien construye no auto-aprueba; ninguna tarea arranca hasta verificar las que necesita. Con `speed` no espera al resto de la ola.

### Pilar 4 — Autonomía por costo de deshacer
1. **Interno reversible:** leer, investigar, editar en rama/worktree y correr tests locales sin pedir permiso en cada paso.
2. **Sale del equipo:** abrir/mergear PR, publicar o enviar mensajes externos requiere borrador + evidencia y aprobación explícita (salvo autorización expresa en la sesión).
3. **Irreversible:** `force-push`, borrados destructivos, cambios de credenciales/permisos o migraciones en producción exigen confirmación humana explícita.
4. **Regla de los 2 fallos:** tras 2 intentos fallidos con la misma premisa, parar, registrar qué falló y cambiar de enfoque.

---

## 4. Arquitectura modular del paquete

- **Núcleo instalado por defecto (`./install.sh`):**
  1. **`atlas`** — Arma una página sin conexión con la arquitectura, las capacidades y la evidencia de un producto. Un script revisa cada cita y dibuja el mapa. [Mira el de este Playbook](docs/atlas.html).
  2. **`deslop`** — Limpieza de código pre-PR (wrappers sobrantes, `try/catch` mudos, helpers muertos) con chequeo `git log -S` antes de borrar comentarios `IMPORTANT`/`HACK`/`FIXME`.
  3. **`narrate-qa`** — Convierte walkthroughs (voz/video/capturas) en tickets con causa raíz o genera 3–4 variantes numeradas *Roll-Call*.
- **Opcional arte (`--art`):**
  4. **`visual-art-direction`** — Sunlit Patchwork, acuarela sobre papel con perillas de madera y cables de audio.
- **Opcional `pstack` (`--pstack`):**
  - Adaptador único `adapter.md` (`<= 4 KB`), modelo de tiers `models.md`, plantilla `overrides.example.md` nunca sobrescrita al actualizar, `dag-router.py` y **36 comandos** generados desde `pstack/aliases.tsv` (**8** auto-disparo + **28** solo-slash para mantener el catálogo bajo ~1.4 KB).

---

## 5. Multi-proveedor sin duplicar ni pisar instalaciones ajenas

- Instalación única en `~/.agents/skills/` marcada con `source: agentic-playbook` (nunca borra ni pisa skills de terceros, y solo enlaza harnesses que ya existen en tu equipo).
- Claude Code recibe symlinks de las skills instaladas en `~/.claude/skills/`; Codex lee `~/.agents/skills/` + `agents/openai.yaml` (`allow_implicit_invocation: true|false`); Antigravity/OpenCode/Copilot reciben por defecto solo el núcleo auto-disparo (`--all-links` habilita enlaces directos para los 36 comandos).

## Exportar

Abre [Ritmo 8 en diez láminas](carousel.html). La sexta reproduce el resumen en video. En PDF y PNG aparece una ilustración con el resultado de la prueba. La [séptima](carousel.html#prueba) compara las dos pruebas y la última te invita a repetir el ejercicio. Usa **Guardar PDF** con márgenes y encabezados desactivados. Para generar también los PNG de 1080 × 1350 desde la raíz del proyecto, con Python 3 y Playwright, ejecuta lo siguiente.

```sh
python3 -m playwright install chromium
python3 scripts/export.py ../playbook-export
```

Si ya tienes Chrome, puedes omitir la instalación de Chromium y añadir `--chrome` al segundo comando. Elige una carpeta de salida fuera del repositorio.
