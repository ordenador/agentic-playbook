# Suite A Benchmark Kit — 1 Agente vs. DAG Swarm

Protocolo reproducible para medir en tus propios proyectos cuándo paralelizar con `pstack/dag-router.py` ahorra tiempo real y cuándo conviene quedarse con **1 agente**. Alineado con `benchmark-checklist`: mismo commit base, orden alternado (`A/B`, luego `B/A`), mediana + rango, verificación funcional completa y cero datos privados publicados.

## Reglas anti-sesgo (obligatorias)

1. **Mismo punto de partida:** cada par (`single` vs. `dag-efficient`) arranca exactamente en el mismo `base_sha`, mismo tier de modelo y con la misma suite de aceptación (`tests_total`).
2. **Orden alternado (`A/B`, luego `B/A`):** alterna qué brazo corre primero en cada repetición y en cada tarea para repartir cachés calientes y carga del sistema.
3. **Mediana y rango (`>= 3` repeticiones):** no reportes una corrida aislada como veredicto. `benchmark-checklist` pide 5 por lado, así que usa `--repeats 5` si puedes. El informe local incluye la prueba exacta del signo para los pares sin empate. El piloto publicado tiene una sola corrida por configuración. Sirve como primera señal y falta repetirlo.
4. **Identifica el limitante real:** registra qué dominó el tiempo (`llm_latency`, `test_suite`, `build`, `coordination`, `io`).
5. **Privacidad por diseño:** guarda registros e informes detallados fuera del repositorio. El tablero muestra recuentos y rangos por categoría.

## Flujo en 4 comandos

### 1. Define tus tareas fuera del repo público (o parte desde la plantilla)

```bash
cp benchmarks/task-spec.example.json /tmp/my-suite-a.json
python3 -B benchmarks/bench.py validate-spec /tmp/my-suite-a.json
```

`validate-spec` valida el esquema y corre `pstack/dag-router.py` sobre cada `dag_plan` para fallar rápido ante ciclos, dependencias inexistentes o rutas inseguras.

En `coupled-short` el router recomienda un agente. Para medir cuánto cuesta repartir igual, la corrida `dag-efficient` usa dos agentes, como en el piloto.

### 2. Genera el calendario alternado

```bash
python3 -B benchmarks/bench.py plan-schedule /tmp/my-suite-a.json --repeats 3
```

### 3. Registra cada corrida en JSONL

```bash
python3 -B benchmarks/bench.py record \
  --out /tmp/runs.jsonl \
  --task-id proj-alpha-sep-01 \
  --project-alias proj-alpha \
  --stack go-ts \
  --category separable \
  --arm single \
  --repeat 1 \
  --wall-seconds 74.2 \
  --tokens-total 112400 \
  --cost-usd 0.42 \
  --tests-passed 24 \
  --tests-total 24 \
  --limiter llm_latency \
  --harness isolated-worktree
```

Repite el registro con `--arm dag-efficient` y sus propias mediciones. Usa el mismo identificador de tarea para ambas configuraciones.

### 4. Genera el informe local o actualiza el tablero

El informe detallado contiene métricas individuales. Guárdalo fuera del repositorio.

```bash
python3 -B benchmarks/bench.py report --input /tmp/runs.jsonl --out-json /tmp/report.json
```

Para actualizar `data/benchmarks.json` y la copia sin conexión de `dag-lab.html`, usa el siguiente comando. Compara `single` con `dag-efficient` y redondea los extremos hacia afuera en múltiplos de cinco puntos. Si ambos coinciden en un múltiplo exacto, amplía el rango cinco puntos por lado.

```bash
python3 -B benchmarks/bench.py dashboard --input /tmp/runs.jsonl
python3 -B benchmarks/bench.py dashboard --input /tmp/runs.jsonl --check
```

Solo quien tenga los registros originales puede recalcular el piloto. La CI comprueba los rangos publicados, su copia sin conexión y el cálculo con datos sintéticos. Si cambias el piloto, revisa los resultados esperados en `test_bench.py` y los textos que citan el estudio.

El control de privacidad acepta expresiones regulares locales en `~/.agents/private-denylist.txt`, en el archivo indicado por `PUBLIC_SAFE_DENYLIST_FILE` y en `$(git rev-parse --git-common-dir)/info/playbook-private/denylist.txt`. Esas reglas locales quedan fuera de Git.
