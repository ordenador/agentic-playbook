# ADR-001: Paralelismo Controlado por DAG, Perfiles de Ejecución y Configuración Estructurada

- **Estado:** Aceptado
- **Fecha:** 2026-12-17
- **Ámbito:** `pstack/` y capa de orquestación en `agentic-playbook`

---

## 1. Contexto y problema

Lanzar varios agentes en paralelo por intuición suele fallar de tres formas observables:

1. **Quema innecesaria de tokens:** abrir múltiples ventanas de contexto duplica lecturas, prompts y coordinación cuando un solo agente ya habría resuelto la tarea dentro de su ventana.
2. **Espera ociosa y penalización secuencial:** cuando una tarea depende del resultado de otra y aun así se lanzan todas juntas, los workers dependientes se bloquean, operan con supuestos inválidos o producen trabajo descartable.
   - *Ejemplo de referencia:* generar **7 imágenes**. Si las 7 son independientes, pueden correr en paralelo acotadas por un tope sano (`subagent-fanout`). Si **3 imágenes dependen de las 4 primeras (`4 → 3`)**, lanzar las 7 juntas es un error de arquitectura: debe ejecutarse un **workflow DAG en 2 olas** (`Ola 1: [1..4] → compuerta de verificación → Ola 2: [5..7]`).
3. **Colisiones y amplificación de fallos:** dos escritores editando el mismo archivo o módulo sin aislamiento en worktree sobrescriben trabajo; además, sin un verificador centralizado, un error temprano en una rama se propaga sin filtro al resultado final.

Hasta ahora, los comandos base de `pstack` (`poteto-mode`, `pstack-swarm`) ejecutaban el patrón solicitado sin evaluar formalmente si la tarea requería 1 agente, un workflow por olas DAG o un fan-out paralelo con rutas disjuntas, ni ajustaban topes según prioridad de **eficiencia (tokens/tiempo)**, **ahorro puro** o **velocidad reloj**.

---

## 2. Por qué elegimos estas referencias de la literatura

Cada decisión técnica de este diseño se apoya en evidencia publicada y mediciones propias en este repositorio:

| Fuente | Hallazgo clave | Decisión concreta que soporta |
|---|---|---|
| **Anthropic** · *Building Effective Agents* (2024) y *How we built our multi-agent research system* (2025) | Distingue **Workflows** (rutas controladas por código/estructura) de **Agentes** (bucle abierto); identifica el rol real de subagentes como **compresión de contexto** en lecturas anchas; cuantifica que un agente con herramientas usa **~4×** tokens que un chat normal y un multi-agente **~15×**; exige *effort-scaling rules*. | 1) Usar **Workflow DAG** determinista (`dag-router.py`) siempre que las dependencias (`4 → 3`) sean dibujables antes. 2) Elegir **`efficient` como default** con tope bajo de escritores (2–3) y modelos ligeros/medios en subagentes de lectura. |
| **Kim et al.** (MIT / Google Research / Google DeepMind) · [*Towards a Science of Scaling Agent Systems*](https://arxiv.org/abs/2512.08296) (2025–2026) | Evalúa 5 topologías (*Single-Agent, Independent, Centralized, Decentralized, Hybrid*) y logra **~87%** de acierto eligiendo topología desde propiedades de la tarea. Demuestra: (a) **saturación de línea base** (~45% en agente único ya vuelve negativo agregar pares en tareas simples/acopladas), (b) **castigo secuencial de −39% a −70%** cuando se fuerza multi-agente en pasos lineales, y (c) **amplificación de errores de `17,2×` en topología independiente vs. `4,4×` en topología centralizada**. | 1) **Regla 1-agente-primero** para trabajo pequeño, secuencial o acoplado. 2) **Prohibido fan-out sin verificador centralizado** (`central_verifier_required: true`). 3) Clasificación previa antes de despachar workers. |
| **Cemri et al.** (UC Berkeley) · *Why Do Multi-Agent LLM Systems Fail?* (MAST, 2025) | Analizó >1.600 trazas en 7 frameworks multi-agente observando tasas de fallo de **41%–86%**: **~44%** por diseño/especificación ambigua, **~32%** por desalineación entre agentes y **~24%** por verificación omitida o incorrecta. | Subir la compuerta en la Pirámide Invertida: no depender de prosa larga en `SKILL.md`, sino codificar las reglas en **código determinista** (`pstack/dag-router.py`). |
| **Cynefin (Snowden) + Interdependencia de Thompson (1967)** | Cynefin separa dominios *Clear/Complicated* de *Complex*; Thompson clasifica las dependencias en *Pooled* (`0` flechas), *Sequential* (DAG en olas) y *Reciprocal* (acoplado `A ↔ B`). | Base conceptual original del enrutador; posteriormente simplificada en el Addendum post-auditoría para conservar solo la matemática determinista del grafo sin auto-etiquetado circular. |
| **Experimento empírico propio** · [`docs/EVIDENCE.md`](../docs/EVIDENCE.md) (16 dic 2026) | En dos tareas separables, dos agentes redujeron el tiempo un **30–50 %** y elevaron el costo estimado un **30–50 %**. En un arreglo acoplado, el tiempo subió menos de un 5 % y el costo estimado un **90–95 %**. Rangos redondeados por privacidad. | Hacer **`efficient` el perfil por defecto** (paralelizar solo cuando hay ahorro real o compresión clara sin colisiones) y dejar **`speed`** como modo explícito cuando ahorrar tiempo reloj justifica pagar el multiplicador de tokens. |
| **Anthropic FDE** (Abby Sticha, 7 dic 2026) · *How Anthropic's engineers turn ideas into AI agents* | Recomienda filtrar antes si un problema realmente necesita agente vs. script/flujo simple; definir de entrada una lista corta de **errores críticos** prohibidos (*never-miss failures*); asignar **un único dueño** de decisión `go/no-go` con criterio de rollback explícito; y retroalimentar evaluaciones/regresiones desde trazas y casos reales. | 1) Refuerza el filtro `1-agente / script determinista` primero. 2) Consolida un **único verificador central** con commits revertibles y casos de regresión reales en `test_dag_router.py`. |

---

## 3. Perfiles de ejecución

> El router implementa `efficient`, `frugal` y `speed`. `quality` y el modo `team-template` quedaron como propuesta y no están disponibles ([addendum del 2026-12-22](#51-addendum-2026-12-22--prueba-de-cierre-y-encargos)).

Con cualquier perfil se queda en **1 agente** una tarea sola, un grupo acoplado (`coupled: true`) o una cadena en la que cada tarea espera a la anterior ([addendum del 2026-12-27](#52-addendum-2026-12-27--cadenas-tareas-acopladas-y-perfil-del-plan)). En el resto de los casos decide el perfil. El router no elige modelos: los niveles están en [`models.md`](../pstack/models.md).

| Perfil | Trigger natural | Objetivo | Topes y comportamiento en `dag-router.py` |
|---|---|---|---|
| **`efficient`** *(default)* | *"modo eficiente"*, *"swarm eficiente"* | Mejor relación tokens/tiempo | Mantiene **1 agente** en `<= 3` tareas pequeñas sin lectura pesada; usa **`subagent-fanout`** (tope **3 escritores / 4 lectores**) solo si son independientes (`pooled`); usa **`workflow-dag`** por olas si hay dependencias con trabajo en paralelo (`4 → 3`) o choques de escritura. |
| **`frugal`** | *"modo ahorro"* | Mínimo gasto de tokens | Serializa todas las escrituras (**tope 1 escritor**); con más de 3 tareas y dependencias las ordena en olas; solo abre subagentes paralelos (tope 2) si ninguna tarea escribe y alguna declara `read_heavy: true`. |
| **`speed`** | *"modo rápido"*, *"urgente"* | Mínimo tiempo reloj | Paraleliza toda ola con `>= 2` tareas independientes (tope **6 workers**) con despacho **`event-driven-dag`**: cada nodo hijo arranca apenas aprueban sus dependencias exactas sin esperar ramas ajenas. No aísla por sí solo: cada tarea declara `worktree_isolated: true` si tiene su propia copia. |
| **`quality`** *(no implementado)* | *"modo máxima calidad"*, *"crítico"* | Máxima confiabilidad y arquitectura | Tier frontera (`large`), `/architect` obligatorio (`require_architect: true`) e `/interrogate` obligatorio (`require_interrogate: true`). Si el diseño es disputado o abierto (`<= 2` frentes), selecciona **`arena-and-interrogate`** (`/arena` + `/interrogate`); en múltiples frentes selecciona **`team-template`** con verificador centralizado. |

---

## 4. Decisión arquitectónica: Código determinista + Flags de concurrencia

Aplicando el principio de la **Pirámide Invertida** (*no poner en prosa de prompt lo que puede vivir en código o esquema*):

1. **Router DAG determinista (`pstack/dag-router.py`, 0 tokens LLM):**
   - Valida el grafo con ordenamiento topológico de **Kahn** (falla rápido con exit code `2` ante ciclos, IDs duplicados o dependencias inexistentes).
   - Detecta colisiones de escritura comparando segmentos de ruta (y recursos compartidos `exclusive_resources`), rechazando rutas absolutas o traversal `..`, y serializa automáticamente sub-olas cuando dos nodos comparten ruta sin aislamiento por worktree.
   - Agrupa olas en lotes ejecutables según `--max-writers` y `--max-readers` (o los presets `--profile efficient|frugal|speed`).
2. **Skills livianos:** la compuerta vive directamente en el wrapper generado `pstack-swarm` (solo cuando hay `>= 2` escritores o dependencias); este ADR queda como referencia bajo demanda.
3. **Instrucciones operativas en inglés conciso + regla de idioma agnóstica:**
   - El texto operativo en `skills/*/SKILL.md`, `pstack/adapter.md` y la salida de `dag-router.py` se redacta en **inglés conciso** para reducir el costo de tokenización BPE respecto al español y alinearse con `upstream/`.
   - Las `description` de los comandos conservan frases cortas en español entre comillas, manteniendo agnóstica la regla de respuesta (*responder en el idioma del usuario*).

---

## 5. Addendum (Trim post-auditoría)

Tras una auditoría multi-modelo en modo lectura sobre el diseño inicial, se retiraron las piezas que agregaban peso de contexto o configuración sin lectura real en runtime:
- **Se retiraron `o-config.py`, `config.default.json` y `templates/`** (5 de 9 claves de configuración nunca eran leídas por el router y las plantillas duplicaban reglas ya cubiertas en upstream `pstack`).
- **Se retiró `classify_cynefin()`** del código del router porque el modelo rellenaba las etiquetas subjetivas de entrada y el script solo devolvía un eco textual.
- **Se fusionó `dag-mode` dentro de `pstack-swarm`** dejando un único punto de entrada para paralelismo y DAG, y se corrigió la validación de rutas (`..` y rutas absolutas) junto con recursos exclusivos compartidos (`ports`, `db`, `browser`).

### 5.1 Addendum (2026-12-22) · Prueba de cierre y encargos

**Problema.** El router exigía un verificador central, pero aceptaba planes sin decir cómo se verificaba cada tarea. También descartaba en silencio los campos `verify`, `inputs` y `skill`. En Ritmo 8 esa diferencia importó: el recorrido del video detectó 1 de 16 fallos y la prueba por botón detectó los 16 ([evidencia](../docs/EVIDENCE.md)).

**Decisión.**
- El router lee `verify`, `inputs` y `skill`. Si una tarea que escribe no tiene `verify`, avisa y termina con código `0`.
- `--briefs` genera un encargo de seis líneas por tarea. Es opcional para no añadir texto a cada salida.
- Una prueba compara el simulador con el router en todos los escenarios y perfiles.
- `quality` figuraba en este ADR y nunca estuvo en el router publicado. Se marca como no implementado.

**Límite.** El router comprueba que la prueba de cierre exista. No la ejecuta ni juzga si es buena. Tampoco hay una medición de cuánto mejora el resultado.

**Cuándo revisar.** Pasar de aviso a bloqueo solo si los planes reales siguen llegando sin prueba de cierre.

### 5.2 Addendum (2026-12-27) · Cadenas, tareas acopladas y perfil del plan

**Problema.** La sección 2 pide un agente para el trabajo secuencial o acoplado. El router repartía en olas las cadenas y, con `speed`, también las tareas acopladas. Además ignoraba el `profile` escrito en el plan, y `speed` decía que las copias estaban aisladas aunque ninguna tarea lo declarara.

**Decisión.**
- Una cadena en la que cada tarea espera a la anterior se queda en un agente con cualquier perfil. Lo mismo pasa si alguna tarea es `coupled`.
- El comando usa el `profile` del plan. `--profile` tiene prioridad y, si no hay ninguno, usa `efficient`.
- `speed` ya no promete copias aisladas. Cada tarea las declara con `worktree_isolated`.
- La tabla de perfiles describe solo lo que hace el router. Salieron de ella `team-template`, `/arena` y los niveles de modelo.

**Límite.** El router decide por la forma del plan. No sabe si una cadena larga ya no cabe en el contexto de un agente.

**Cuándo revisar.** Si una medición con cadenas largas muestra que varios agentes cuestan menos o pasan más pruebas.

---

## 6. Consecuencias, límites y criterios de revisión

- **Beneficios:** evita lanzar olas dependientes antes de tiempo (caso `4 → 3`), previene colisiones silenciosas de escritura y traversal, respeta por defecto el ahorro equilibrado de tokens (`efficient`), elimina archivos de configuración muertos y mantiene los prompts livianos.
- **Límites asumidos:** la utilidad del grafo depende de que quien invoca `dag-router.py` declare con honestidad `depends_on`, `writes` y `exclusive_resources` (las restricciones de symlinks sobre el árbol de archivos quedan fuera del alcance léxico).
- **Cuándo revisar este ADR:** si nuevas mediciones en muestras mayores muestran que los topes por defecto (`max_write_workers: 3`, `max_read_workers: 4`) dejan ganancias relevantes sin aprovechar.
