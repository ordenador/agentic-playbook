# ¿Un agente o dos? Mídelo en tus proyectos

Este kit compara la misma tarea hecha por un agente solo y repartida entre dos. Tú ejecutas las corridas y anotas cuánto tardó cada una, cuánto costó y qué pruebas pasó. El informe te muestra qué cambió.

| Category | Tasks | Time Δ median (range) | Cost Δ median (range) | Treat pass | Sign-test p |
|---|---:|---|---|---:|---:|
| `separable` | 1 | -29.7% ([-29.7%, -29.7%]) | +31.0% ([+31.0%, +31.0%]) | 100% | 1.00000 |

Así sale con los números de ejemplo de esta guía. Dos agentes tardaron un 29,7 % menos, costaron un 31 % más y pasaron todas las pruebas. Es una sola tarea, así que la diferencia todavía puede ser casualidad.

## Los cuatro pasos

Necesitas Python 3 y una copia de este repositorio. Ejecuta los comandos desde su raíz.

### 1. Elige tus tareas

```bash
cp benchmarks/task-spec.example.json /tmp/my-suite-a.json
python3 -B benchmarks/bench.py validate-spec /tmp/my-suite-a.json
```

Cambia las tareas del ejemplo por las tuyas. Cada una dice desde qué commit parte, con qué comando se prueba y cómo se repartiría. `validate-spec` revisa ese reparto con [`pstack/dag-router.py`](../pstack/dag-router.py) y se detiene si encuentra ciclos, dependencias que no existen o rutas inseguras.

| Tipo de tarea | Cuándo usarlo |
|---|---|
| `separable` | Tiene partes independientes que pueden avanzar a la vez |
| `dag-staged` | Tiene etapas y algunas esperan a otras |
| `coupled-short` | Es un arreglo corto en el que las partes dependen entre sí |

En `coupled-short` el router recomienda un agente. Para medir cuánto cuesta repartir igual, usa dos agentes en la corrida `dag-efficient`, como hice en el piloto.

### 2. Arma el calendario

```bash
python3 -B benchmarks/bench.py plan-schedule /tmp/my-suite-a.json --repeats 3
```

Te da las corridas en orden, cada una con un nombre de rama y su comando de prueba. `single` es un agente solo y `dag-efficient`, el trabajo repartido.

### 3. Anota cada corrida

```bash
python3 -B benchmarks/bench.py record --out /tmp/runs.jsonl \
  --task-id proj-alpha-sep-01 --project-alias proj-alpha \
  --stack go-ts --category separable --arm single \
  --wall-seconds 74 --cost-usd 0.42 --tests-passed 24 --tests-total 24 \
  --limiter llm_latency
python3 -B benchmarks/bench.py record --out /tmp/runs.jsonl \
  --task-id proj-alpha-sep-01 --project-alias proj-alpha \
  --stack go-ts --category separable --arm dag-efficient \
  --wall-seconds 52 --cost-usd 0.55 --tests-passed 24 --tests-total 24 \
  --limiter llm_latency
```

Usa el mismo `--task-id` en las dos y cambia `--repeat` en cada repetición. En `--limiter` anota en qué se fue la mayor parte del tiempo: el modelo (`llm_latency`), las pruebas (`test_suite`), la compilación (`build`), la coordinación (`coordination`) o el disco y la red (`io`). También puedes guardar los tokens con `--tokens-total`. Aparecen solo en el informe en JSON.

### 4. Mira el resultado

```bash
python3 -B benchmarks/bench.py report --input /tmp/runs.jsonl
```

Imprime la tabla del comienzo y otra con el detalle de cada tarea. Para guardarlas usa `--out-md` o `--out-json`.

| Columna | Qué dice |
|---|---|
| `Time Δ` y `Cost Δ` | Cuánto cambió al repartir el trabajo. Con signo menos, bajó. Primero va la mediana y después el rango |
| `Treat pass` | Porcentaje de corridas repartidas que pasaron todas las pruebas |
| `Sign-test p` | Qué tan probable sería ver esa diferencia de tiempo por azar. Con menos de seis tareas del mismo tipo no baja de 0,05 |

## Para que la comparación sea justa

1. **Mismo punto de partida.** Las dos corridas parten del mismo commit, con el mismo nivel de modelo y las mismas pruebas.
2. **Orden alternado.** La segunda corrida puede aprovechar lo que la primera dejó en caché. El calendario cambia cuál va primero en cada repetición y en cada tarea.
3. **Varias repeticiones.** Haz al menos tres por lado, o cinco si puedes con `--repeats 5`. Una sola es apenas una señal. Las [tres comparaciones que publiqué](https://ordenador.cl/agentic-playbook/dag-lab.html#metricas) tienen una por lado y falta repetirlas.

## Llévalo al tablero de tu copia

Si publicas tu propia copia del laboratorio, `dashboard` reemplaza los resultados del tablero por los tuyos. Cambia `data/benchmarks.json` y la copia sin conexión que está dentro de `dag-lab.html`.

```bash
python3 -B benchmarks/bench.py dashboard --input /tmp/runs.jsonl
python3 -B benchmarks/bench.py dashboard --input /tmp/runs.jsonl --check
```

El tablero muestra un rango por tipo de tarea, redondeado hacia afuera de cinco en cinco puntos. Si el resultado cae justo en un múltiplo de cinco, abre el rango cinco puntos por lado. Con `--check` solo comprueba que las dos copias coincidan con tus registros. Después actualiza los resultados esperados en [`test_bench.py`](test_bench.py) y los textos que citan las cifras anteriores.
