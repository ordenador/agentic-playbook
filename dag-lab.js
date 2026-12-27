(function (rootScope) {
  "use strict";

  var PROFILES = {
    efficient: { max_write_workers: 3, max_read_workers: 4, dispatch_mode: "wave-gated-dag" },
    frugal: { max_write_workers: 1, max_read_workers: 2, dispatch_mode: "sequential-first" },
    speed: { max_write_workers: 6, max_read_workers: 6, dispatch_mode: "event-driven-dag" }
  };

  var VALID_SIZES = { small: true, medium: true, large: true };
  var WINDOWS_DRIVE_RE = /^[A-Za-z]:/;

  function normParts(rawPath) {
    var cleaned = String(rawPath).trim().replace(/\\/g, "/");
    if (!cleaned) {
      throw new Error("Write path cannot be empty");
    }
    if (cleaned.charAt(0) === "/" || WINDOWS_DRIVE_RE.test(cleaned)) {
      throw new Error("Absolute write paths are not allowed: " + JSON.stringify(rawPath));
    }
    var rawSegments = cleaned.split("/");
    if (rawSegments.indexOf("..") !== -1) {
      throw new Error("Parent traversal '..' is not allowed in write path: " + JSON.stringify(rawPath));
    }
    return rawSegments.filter(function (seg) {
      return seg && seg !== ".";
    });
  }

  function pathsCollide(pathA, pathB) {
    var partsA = normParts(pathA);
    var partsB = normParts(pathB);
    if (!partsA.length || !partsB.length) {
      return true;
    }
    var minLen = Math.min(partsA.length, partsB.length);
    for (var i = 0; i < minLen; i++) {
      if (partsA[i] !== partsB[i]) {
        return false;
      }
    }
    return true;
  }

  function tasksCollide(taskA, taskB) {
    var conflicts = [];
    var resSetB = Object.create(null);
    taskB.exclusive_resources.forEach(function (r) {
      resSetB[r] = true;
    });
    var seenRes = Object.create(null);
    var sharedRes = [];
    taskA.exclusive_resources.forEach(function (r) {
      if (resSetB[r] && !seenRes[r]) {
        seenRes[r] = true;
        sharedRes.push(r);
      }
    });
    sharedRes.sort();
    sharedRes.forEach(function (r) {
      conflicts.push("resource:" + r);
    });

    if (taskA.writes.length && taskB.writes.length) {
      if (!(taskA.worktree_isolated && taskB.worktree_isolated)) {
        taskA.writes.forEach(function (wa) {
          taskB.writes.forEach(function (wb) {
            if (pathsCollide(wa, wb)) {
              conflicts.push(wa + " <-> " + wb);
            }
          });
        });
      }
    }
    return conflicts;
  }

  function normalizeTask(raw) {
    if (!raw || typeof raw !== "object" || !raw.id || typeof raw.id !== "string") {
      throw new Error("Each task must be an object with a non-empty string 'id'");
    }
    var tid = raw.id.trim();
    var size = raw.size || "medium";
    if (!VALID_SIZES[size]) {
      throw new Error("Task '" + tid + "' has invalid size '" + size + "'");
    }
    var depsRaw = Array.isArray(raw.depends_on) ? raw.depends_on : [];
    var writesRaw = Array.isArray(raw.writes) ? raw.writes : [];
    var resRaw = Array.isArray(raw.exclusive_resources) ? raw.exclusive_resources : [];

    var seenDeps = Object.create(null);
    var deps = [];
    depsRaw.forEach(function (d) {
      if (typeof d !== "string") {
        throw new Error("Task '" + tid + "' depends_on must be strings");
      }
      if (!seenDeps[d]) {
        seenDeps[d] = true;
        deps.push(d);
      }
    });

    writesRaw.forEach(function (w) {
      if (typeof w !== "string") {
        throw new Error("Task '" + tid + "' writes must be strings");
      }
      normParts(w);
    });

    var resources = [];
    resRaw.forEach(function (r) {
      if (typeof r !== "string") {
        throw new Error("Task '" + tid + "' exclusive_resources must be strings");
      }
      var trimmed = r.trim();
      if (trimmed) {
        resources.push(trimmed);
      }
    });

    var inputsRaw = raw.inputs || [];
    if (!Array.isArray(inputsRaw) || !inputsRaw.every(function (i) { return typeof i === "string"; })) {
      throw new Error("Task '" + tid + "' inputs must be a list of strings");
    }
    ["skill", "verify"].forEach(function (field) {
      if (typeof (raw[field] || "") !== "string") {
        throw new Error("Task '" + tid + "' " + field + " must be a string");
      }
    });

    return {
      id: tid,
      title: String(raw.title || tid),
      depends_on: deps,
      writes: writesRaw.slice(),
      exclusive_resources: resources,
      read_heavy: Boolean(raw.read_heavy),
      size: size,
      coupled: Boolean(raw.coupled),
      worktree_isolated: Boolean(raw.worktree_isolated),
      inputs: inputsRaw.map(function (i) { return i.trim(); }).filter(Boolean),
      skill: (raw.skill || "").trim(),
      verify: (raw.verify || "").trim()
    };
  }

  function buildBriefs(waves) {
    var tasks = [].concat.apply([], waves);
    return tasks.map(function (t) {
      return {
        id: t.id,
        goal: t.title,
        inputs: t.inputs,
        after: t.depends_on,
        writes: t.writes,
        isolated: t.worktree_isolated,
        locks: t.exclusive_resources,
        skill: t.skill,
        verify: t.verify,
        next: tasks
          .filter(function (other) { return other.depends_on.indexOf(t.id) !== -1; })
          .map(function (other) { return other.id; })
      };
    });
  }

  function topologicalWaves(tasks) {
    var byId = Object.create(null);
    var children = Object.create(null);
    var inDegree = Object.create(null);

    tasks.forEach(function (task) {
      if (byId[task.id]) {
        throw new Error("Duplicate task id: '" + task.id + "'");
      }
      byId[task.id] = task;
      children[task.id] = [];
    });

    tasks.forEach(function (task) {
      var tid = task.id;
      task.depends_on.forEach(function (dep) {
        if (dep === tid) {
          throw new Error("Self-dependency cycle on task '" + tid + "'");
        }
        if (!byId[dep]) {
          throw new Error("Task '" + tid + "' depends on unknown task '" + dep + "'");
        }
        children[dep].push(tid);
      });
      inDegree[tid] = task.depends_on.length;
    });

    var ready = [];
    tasks.forEach(function (t) {
      if (inDegree[t.id] === 0) {
        ready.push(t.id);
      }
    });

    var waves = [];
    var visited = 0;
    while (ready.length) {
      waves.push(ready.map(function (id) { return byId[id]; }));
      visited += ready.length;
      var nextReady = [];
      ready.forEach(function (tid) {
        children[tid].forEach(function (child) {
          inDegree[child] -= 1;
          if (inDegree[child] === 0) {
            nextReady.push(child);
          }
        });
      });
      ready = nextReady;
    }

    if (visited !== tasks.length) {
      var cyclic = tasks
        .filter(function (t) { return inDegree[t.id] > 0; })
        .map(function (t) { return t.id; });
      throw new Error("Hay un ciclo entre estas tareas: " + cyclic.join(", "));
    }
    return waves;
  }

  function splitWaveCollisions(wave) {
    var subWaves = [];
    var collisions = [];

    wave.forEach(function (task) {
      var placed = false;
      for (var i = 0; i < subWaves.length; i++) {
        var sw = subWaves[i];
        var swOverlaps = [];
        for (var j = 0; j < sw.length; j++) {
          var existing = sw[j];
          var ov = tasksCollide(task, existing);
          if (ov.length) {
            swOverlaps.push({ id: existing.id, paths: ov });
          }
        }
        if (!swOverlaps.length) {
          sw.push(task);
          placed = true;
          break;
        }
        swOverlaps.forEach(function (item) {
          collisions.push({ task_a: item.id, task_b: task.id, paths: item.paths });
        });
      }
      if (!placed) {
        subWaves.push([task]);
      }
    });

    return { subWaves: subWaves, collisions: collisions };
  }

  function resolveSettings(profileName, maxWriters, maxReaders) {
    if (!PROFILES[profileName]) {
      throw new Error("Unknown profile '" + profileName + "'");
    }
    var base = PROFILES[profileName];
    var settings = {
      max_write_workers: base.max_write_workers,
      max_read_workers: base.max_read_workers,
      dispatch_mode: base.dispatch_mode
    };
    if (typeof maxWriters === "number") {
      if (maxWriters < 1) throw new Error("--max-writers must be >= 1");
      settings.max_write_workers = Math.min(settings.max_write_workers, maxWriters);
    }
    if (typeof maxReaders === "number") {
      if (maxReaders < 1) throw new Error("--max-readers must be >= 1");
      settings.max_read_workers = Math.min(settings.max_read_workers, maxReaders);
    }
    return settings;
  }

  function routePlan(plan, cliProfile, maxWriters, maxReaders) {
    if (!plan || typeof plan !== "object") {
      throw new Error("Input plan must be a JSON object");
    }
    if (!Array.isArray(plan.tasks) || !plan.tasks.length) {
      throw new Error("Input plan must define a non-empty 'tasks' array");
    }
    var tasks = plan.tasks.map(normalizeTask);
    var profileName = cliProfile || String(plan.profile || "efficient");
    var settings = resolveSettings(profileName, maxWriters, maxReaders);

    var rawWaves = topologicalWaves(tasks);
    var effectiveWaves = [];
    var writeCollisions = [];
    rawWaves.forEach(function (wave) {
      var split = splitWaveCollisions(wave);
      split.subWaves.forEach(function (sw) { effectiveWaves.push(sw); });
      split.collisions.forEach(function (c) { writeCollisions.push(c); });
    });

    var hasEdges = tasks.some(function (t) { return t.depends_on.length > 0; });
    var hasCoupled = tasks.some(function (t) { return t.coupled; });
    var nTasks = tasks.length;
    var allReadOnly = tasks.every(function (t) { return t.writes.length === 0; });
    var anyReadHeavy = tasks.some(function (t) { return t.read_heavy; });
    var allSmallNoRead = tasks.every(function (t) { return t.size === "small" && !t.read_heavy; });

    var selectedMode;
    var reason;
    if (nTasks === 1) {
      selectedMode = "single-agent";
      reason = "Una sola tarea. Un agente evita el costo de coordinar a varios.";
    } else if (hasCoupled) {
      selectedMode = "single-agent";
      reason = "Tareas acopladas. Un agente evita rehacer trabajo y sincronizar cambios.";
    } else if (rawWaves.length === nTasks) {
      selectedMode = "single-agent";
      reason = "Cada tarea espera a la anterior. Más agentes sumarían traspasos sin ahorrar tiempo.";
    } else if (profileName === "frugal") {
      if (allReadOnly && anyReadHeavy) {
        selectedMode = hasEdges ? "workflow-dag" : "subagent-fanout";
        reason = "Mucha lectura y ninguna escritura. Unos pocos lectores resumen el contexto.";
      } else if (hasEdges && nTasks > 3) {
        selectedMode = "workflow-dag";
        reason = "Hay dependencias. El perfil de ahorro permite un solo escritor por ola.";
      } else {
        selectedMode = "single-agent";
        reason = "El perfil de ahorro deja las escrituras en un agente para no multiplicar tokens.";
      }
    } else if (profileName === "speed") {
      if (hasEdges || effectiveWaves.length > 1) {
        selectedMode = "workflow-dag";
        reason = "Hay dependencias o conflictos. Cada tarea empieza cuando terminan las que necesita.";
      } else {
        selectedMode = "subagent-fanout";
        reason = "Tareas independientes. Van en paralelo hasta el tope.";
      }
    } else {
      if (allSmallNoRead && nTasks <= 3) {
        selectedMode = "single-agent";
        reason = "Tres tareas pequeñas o menos, sin lecturas pesadas. El router recomienda un agente.";
      } else if (hasEdges || effectiveWaves.length > 1) {
        selectedMode = "workflow-dag";
        reason = "Hay dependencias o choques de escritura. Se ordenan en olas y cada una se verifica antes de seguir.";
      } else {
        selectedMode = "subagent-fanout";
        reason = "Tareas independientes. Se reparten en grupos paralelos con un tope.";
      }
    }

    var wavePlan = effectiveWaves.map(function (wave, idx) {
      var waveReadOnly = wave.every(function (t) { return t.writes.length === 0; });
      var limit;
      if (selectedMode === "single-agent") {
        limit = 1;
      } else if (profileName === "frugal" && !(allReadOnly && anyReadHeavy)) {
        limit = 1;
      } else if (waveReadOnly) {
        limit = settings.max_read_workers;
      } else {
        limit = settings.max_write_workers;
      }
      var batches = [];
      for (var i = 0; i < wave.length; i += limit) {
        batches.push(wave.slice(i, i + limit).map(function (t) { return t.id; }));
      }
      return {
        wave: idx + 1,
        task_ids: wave.map(function (t) { return t.id; }),
        read_only: waveReadOnly,
        max_concurrency: limit,
        batches: batches
      };
    });

    return {
      goal: String(plan.goal || ""),
      profile: profileName,
      selected_mode: selectedMode,
      reason: reason,
      raw_wave_count: rawWaves.length,
      effective_wave_count: effectiveWaves.length,
      waves: wavePlan,
      write_collisions: writeCollisions,
      max_write_workers: selectedMode === "single-agent" ? 1 : settings.max_write_workers,
      max_read_workers: selectedMode === "single-agent" ? 1 : settings.max_read_workers,
      dispatch_mode: settings.dispatch_mode,
      central_verifier_required: true,
      missing_verify: tasks
        .filter(function (t) { return t.writes.length && !t.verify; })
        .map(function (t) { return t.id; }),
      briefs: buildBriefs(effectiveWaves)
    };
  }

  var SCENARIOS = {
    "compras": {
      label: "Lista de compras",
      hint: "La lista y la guía se escriben en archivos distintos, así que van a la vez. El video espera a que las dos estén probadas.",
      worktreeToggleEnabled: false,
      plan: {
        goal: "Lista de compras con su guía y un video",
        tasks: [
          { id: "lista", title: "Construir la lista de compras", writes: ["compras.html"], size: "medium", verify: "Al desmarcar el pan, el contador vuelve a 3" },
          { id: "guia", title: "Escribir la guía de uso", writes: ["GUIA.md"], size: "medium", verify: "Una persona marca el pan siguiendo la guía" },
          { id: "video", depends_on: ["lista", "guia"], title: "Grabar el resumen", writes: ["compras.mp4"], size: "medium", verify: "El video muestra el contador en 3, 2 y 3" }
        ]
      }
    },
    "images-4-to-3": {
      label: "7 imágenes (4 → 3)",
      hint: "Las imágenes 5, 6 y 7 dependen de las 4 primeras. Lanzar las 7 juntas rompería las composiciones.",
      worktreeToggleEnabled: false,
      plan: {
        goal: "Generate 7 images (4 -> 3)",
        tasks: [
          { id: "img1", writes: ["out/1.webp"], size: "medium", verify: "test -s out/1.webp" },
          { id: "img2", writes: ["out/2.webp"], size: "medium", verify: "test -s out/2.webp" },
          { id: "img3", writes: ["out/3.webp"], size: "medium", verify: "test -s out/3.webp" },
          { id: "img4", writes: ["out/4.webp"], size: "medium", verify: "test -s out/4.webp" },
          { id: "img5", depends_on: ["img1", "img2", "img3", "img4"], writes: ["out/5.webp"], size: "medium", verify: "test -s out/5.webp" },
          { id: "img6", depends_on: ["img1", "img2", "img3", "img4"], writes: ["out/6.webp"], size: "medium", verify: "test -s out/6.webp" },
          { id: "img7", depends_on: ["img1", "img2", "img3", "img4"], writes: ["out/7.webp"], size: "medium", verify: "test -s out/7.webp" }
        ]
      }
    },
    "file-collision": {
      label: "Choque en src/api/",
      hint: "t1 escribe en src/api/ y t2 en src/api/auth.ts; t3 toca src/api2/foo.ts (carpeta hermana, sin colisión). Activa worktrees aislados para ver cómo t2 sube a la Ola 1.",
      worktreeToggleEnabled: true,
      plan: {
        goal: "Detect overlapping dir prefix but allow sibling dir",
        tasks: [
          { id: "t1", depends_on: [], writes: ["src/api/"], size: "medium", verify: "npm test -- src/api" },
          { id: "t2", depends_on: [], writes: ["src/api/auth.ts"], size: "medium", verify: "npm test -- src/api/auth" },
          { id: "t3", depends_on: [], writes: ["src/api2/foo.ts"], size: "medium", verify: "npm test -- src/api2" }
        ]
      }
    },
    "shared-resource": {
      label: "Puerto y DB compartidos",
      hint: "Aunque t1 y t2 corran en worktrees aislados, ambos bloquean db:local (y e2e_a usa port:3000). El router los serializa.",
      worktreeToggleEnabled: false,
      plan: {
        goal: "Serialize tasks sharing exclusive local DB even in isolated worktrees",
        tasks: [
          {
            id: "e2e_a",
            writes: ["tests/a.spec.ts"],
            worktree_isolated: true,
            exclusive_resources: ["port:3000", "db:local"],
            size: "medium",
            verify: "npx playwright test tests/a.spec.ts"
          },
          {
            id: "e2e_b",
            writes: ["tests/b.spec.ts"],
            worktree_isolated: true,
            exclusive_resources: ["db:local"],
            size: "medium",
            verify: "npx playwright test tests/b.spec.ts"
          }
        ]
      }
    },
    "coupled-fix": {
      label: "Fix corto acoplado",
      hint: "En arreglos cortos acoplados (coupled: true), cualquier perfil deja 1 agente para evitar trabajo de coordinación. En el único caso medido, el costo estimado casi se duplicó con dos agentes.",
      worktreeToggleEnabled: false,
      plan: {
        goal: "Keep coupled small fixes in a single agent",
        tasks: [
          { id: "t1", writes: ["pkg/a.go"], size: "small", coupled: true, verify: "go test ./pkg/..." },
          { id: "t2", writes: ["pkg/b.go"], size: "small", coupled: true, verify: "go test ./pkg/..." }
        ]
      }
    },
    "missing-check": {
      label: "Falta la prueba",
      hint: "No hay choques, pero web no dice cómo sabremos que quedó bien. El router avisa y deja seguir. Añadir verify cuesta una línea antes de encargar el trabajo.",
      worktreeToggleEnabled: false,
      plan: {
        goal: "Warn when a task has no done check",
        tasks: [
          { id: "api", title: "Crear el acceso", writes: ["api/"], size: "medium", verify: "go test ./api/..." },
          { id: "web", title: "Mostrar el formulario", writes: ["web/"], size: "medium" },
          { id: "union", title: "Conectar formulario y acceso", depends_on: ["api", "web"], writes: ["app/"], size: "medium", verify: "npx playwright test tests/login.spec.ts" }
        ]
      }
    },
    "cycle-error": {
      label: "Ciclo imposible (A ↔ B)",
      hint: "Kahn detecta la dependencia circular con código de salida 2 antes de gastar un solo token LLM.",
      worktreeToggleEnabled: false,
      plan: {
        goal: "Fail fast on circular dependencies",
        tasks: [
          { id: "A", depends_on: ["B"], writes: ["a.txt"] },
          { id: "B", depends_on: ["A"], writes: ["b.txt"] }
        ]
      }
    }
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      PROFILES: PROFILES,
      SCENARIOS: SCENARIOS,
      routePlan: routePlan
    };
  }
  if (rootScope) {
    rootScope.DagRouter = {
      PROFILES: PROFILES,
      SCENARIOS: SCENARIOS,
      routePlan: routePlan
    };
  }

  if (typeof document === "undefined") {
    return;
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function briefRows(brief) {
    var inputs = brief.inputs.slice();
    if (brief.after.length) inputs.push("resultado verificado de " + brief.after.join(", "));
    var scope = brief.writes.length ? (brief.isolated ? "copia aislada" : "copia compartida") : "solo lectura";
    var defaultCheck = brief.writes.length
      ? "Sin definir. Se aplica el mínimo: no empeorar la base y pasar sus pruebas"
      : "entrega lo que encontró, con evidencia";
    if (brief.locks.length) scope += ", reserva " + brief.locks.join(", ");
    return [
      ["Objetivo", brief.goal],
      ["Recibe", inputs.join("; ") || "nada declarado"],
      ["Escribe", (brief.writes.join(", ") || "nada") + " (" + scope + ")"],
      ["Skill", brief.skill || "ninguna"],
      ["Termina cuando", brief.verify || defaultCheck],
      ["Después", "verificador central" + (brief.next.length ? ", luego " + brief.next.join(", ") : "")]
    ];
  }

  function formatBand(bounds) {
    if (!bounds) return "Sin datos";
    var low = bounds[0], high = bounds[1];
    if (high <= 0) return Math.abs(high) + "–" + Math.abs(low) + " % menos";
    if (low >= 0) return low + "–" + high + " % más";
    return low + " % a +" + high + " %";
  }

  function formatCategoryLabel(cat) {
    if (cat === "separable") return "Separable";
    if (cat === "dag-staged") return "DAG por olas";
    if (cat === "coupled-short") return "Acoplado corto";
    return cat;
  }

  function formatStatusLabel(status) {
    if (status === "powered") return "Diferencia significativa en alguna categoría";
    if (status === "inconclusive") return "Estado: No concluyente";
    return "Estado: Piloto inicial (en recolección)";
  }

  function initSimulator() {
    var scenarioBtns = document.querySelectorAll("[data-scenario]");
    var profileBtns = document.querySelectorAll("[data-profile]");
    var worktreeCheckbox = document.getElementById("sim-worktree");
    var worktreeWrap = document.getElementById("sim-worktree-wrap");
    var hintEl = document.getElementById("sim-hint");
    var statusEl = document.getElementById("sim-status");
    var outputEl = document.getElementById("sim-output");
    var cliPreEl = document.getElementById("sim-cli-code");

    if (!scenarioBtns.length || !outputEl) return;

    var state = {
      scenarioKey: Object.keys(SCENARIOS)[0],
      profile: "efficient",
      worktreeIsolated: false,
      briefsOpen: false
    };

    function buildEffectivePlan() {
      var spec = SCENARIOS[state.scenarioKey];
      var cloned = JSON.parse(JSON.stringify(spec.plan));
      if (spec.worktreeToggleEnabled) {
        cloned.tasks.forEach(function (t) {
          t.worktree_isolated = state.worktreeIsolated;
        });
      }
      return { spec: spec, plan: cloned };
    }

    function render() {
      var built = buildEffectivePlan();
      var spec = built.spec;
      var plan = built.plan;

      scenarioBtns.forEach(function (btn) {
        btn.setAttribute("aria-pressed", btn.getAttribute("data-scenario") === state.scenarioKey ? "true" : "false");
      });
      profileBtns.forEach(function (btn) {
        btn.setAttribute("aria-pressed", btn.getAttribute("data-profile") === state.profile ? "true" : "false");
      });

      if (worktreeCheckbox && worktreeWrap) {
        worktreeCheckbox.disabled = !spec.worktreeToggleEnabled;
        worktreeWrap.classList.toggle("is-disabled", !spec.worktreeToggleEnabled);
        if (!spec.worktreeToggleEnabled) {
          worktreeCheckbox.checked = Boolean(plan.tasks[0] && plan.tasks[0].worktree_isolated);
        } else {
          worktreeCheckbox.checked = state.worktreeIsolated;
        }
      }

      if (hintEl) hintEl.textContent = spec.hint;
      if (cliPreEl) {
        cliPreEl.textContent =
          "python3 -B pstack/dag-router.py --profile " +
          state.profile +
          " --briefs <<'JSON'\n" +
          JSON.stringify(plan, null, 2) +
          "\nJSON";
      }

      outputEl.innerHTML = "";

      try {
        var result = routePlan(plan, state.profile);
        var taskById = Object.create(null);
        plan.tasks.forEach(function (t) { taskById[t.id] = t; });

        var summaryBar = el("div", "sim-verdict-row");
        summaryBar.appendChild(el("span", "verdict-mode", "Modo: " + result.selected_mode));
        summaryBar.appendChild(el("span", "verdict-spec", "Olas: " + result.effective_wave_count));
        summaryBar.appendChild(
          el(
            "span",
            "verdict-spec",
            "Topes: " + result.max_write_workers + "W / " + result.max_read_workers + "R · " + result.dispatch_mode
          )
        );
        outputEl.appendChild(summaryBar);

        var reasonP = el("p", "sim-reason", result.reason);
        outputEl.appendChild(reasonP);

        if (result.write_collisions.length) {
          var colBox = el("div", "collision-banner");
          var colTitle = el(
            "strong",
            null,
            "Colisiones detectadas y serializadas (" + result.write_collisions.length + "):"
          );
          colBox.appendChild(colTitle);
          var colList = el("ul");
          result.write_collisions.forEach(function (col) {
            colList.appendChild(
              el("li", null, col.task_a + " vs " + col.task_b + " → " + col.paths.join(", "))
            );
          });
          colBox.appendChild(colList);
          outputEl.appendChild(colBox);
        }

        if (result.missing_verify.length) {
          var missingBox = el("div", "collision-banner");
          missingBox.appendChild(el("strong", null, "Falta decir cómo se comprueba: " + result.missing_verify.join(", ")));
          missingBox.appendChild(el("p", null, "Es un aviso. El plan puede continuar."));
          outputEl.appendChild(missingBox);
        }

        var eventDriven = result.selected_mode === "workflow-dag" && result.dispatch_mode === "event-driven-dag";
        var wavesWrap = el("div", "wave-list");
        result.waves.forEach(function (w, idx) {
          var waveCard = el("div", "wave-row");
          var head = el("div", "wave-head");
          head.appendChild(el("strong", null, "Ola " + w.wave));
          head.appendChild(
            el(
              "span",
              "wave-meta",
              (w.read_only ? "Solo lectura" : "Escritura") + " · concurrencia máx " + w.max_concurrency
            )
          );
          waveCard.appendChild(head);

          var batchesWrap = el("div", "wave-batches");
          w.batches.forEach(function (batch, bIdx) {
            if (bIdx > 0) {
              batchesWrap.appendChild(el("span", "batch-arrow", "→"));
            }
            var batchGroup = el("div", "batch-group");
            batchGroup.appendChild(el("span", "batch-label", "Lote " + (bIdx + 1)));
            var chips = el("div", "batch-chips");
            batch.forEach(function (tid) {
              var tObj = taskById[tid] || {};
              var chip = el("div", "worker-chip");
              chip.appendChild(el("code", null, tid));
              var detail = (tObj.writes && tObj.writes.length ? tObj.writes.join(", ") : "solo lectura");
              if (tObj.exclusive_resources && tObj.exclusive_resources.length) {
                detail += " [" + tObj.exclusive_resources.join(", ") + "]";
              }
              chip.appendChild(el("span", null, detail));
              chips.appendChild(chip);
            });
            batchGroup.appendChild(chips);
            batchesWrap.appendChild(batchGroup);
          });
          waveCard.appendChild(batchesWrap);
          wavesWrap.appendChild(waveCard);

          if (idx < result.waves.length - 1) {
            wavesWrap.appendChild(
              el(
                "div",
                "wave-gate",
                eventDriven
                  ? "Ola " + (w.wave + 1) + ": cada tarea empieza cuando se verifican las que necesita o con las que choca, sin esperar al resto"
                  : "Compuerta central: verificar Ola " + w.wave + " en verde antes de abrir Ola " + (w.wave + 1)
              )
            );
          }
        });
        outputEl.appendChild(wavesWrap);

        var briefsBox = el("details", "brief-drawer");
        briefsBox.open = state.briefsOpen;
        briefsBox.addEventListener("toggle", function () { state.briefsOpen = briefsBox.open; });
        briefsBox.appendChild(el("summary", null, "Qué recibe cada tarea (" + result.briefs.length + ")"));
        var briefsList = el("div", "brief-list");
        result.briefs.forEach(function (brief) {
          var card = el("section", "brief-card");
          card.appendChild(el("h4", null, brief.id));
          var rows = el("dl");
          briefRows(brief).forEach(function (row) {
            var pair = el("div", row[0] === "Termina cuando" && !brief.verify && brief.writes.length ? "is-missing" : null);
            pair.appendChild(el("dt", null, row[0]));
            pair.appendChild(el("dd", null, row[1]));
            rows.appendChild(pair);
          });
          card.appendChild(rows);
          briefsList.appendChild(card);
        });
        briefsBox.appendChild(briefsList);
        outputEl.appendChild(briefsBox);

        if (statusEl) {
          statusEl.textContent =
            "Simulación actualizada: " +
            spec.label +
            ", perfil " +
            state.profile +
            ", modo " +
            result.selected_mode +
            ", " +
            result.effective_wave_count +
            " ola(s)" +
            (result.missing_verify.length ? ", sin prueba de cierre: " + result.missing_verify.join(", ") : "") +
            ".";
        }
      } catch (err) {
        var errBox = el("div", "error-banner");
        errBox.appendChild(el("strong", null, "Exit code 2: Plan rechazado en 0 tokens LLM"));
        errBox.appendChild(el("p", null, err.message));
        outputEl.appendChild(errBox);
        if (statusEl) {
          statusEl.textContent = "Error detectado por el router DAG: " + err.message;
        }
      }
    }

    scenarioBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.scenarioKey = btn.getAttribute("data-scenario");
        render();
      });
    });

    profileBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.profile = btn.getAttribute("data-profile");
        render();
      });
    });

    if (worktreeCheckbox) {
      worktreeCheckbox.addEventListener("change", function () {
        state.worktreeIsolated = Boolean(worktreeCheckbox.checked);
        render();
      });
    }

    render();
  }

  function renderBenchmarkDashboard(data) {
    var statusBadge = document.getElementById("bench-status-badge");
    var progressLabel = document.getElementById("bench-progress-label");
    var progressFill = document.getElementById("bench-progress-fill");
    var progressTrack = document.getElementById("bench-progress-track");
    var catSummaryEl = document.getElementById("bench-category-summary");

    if (!data || data.schema_version !== 2 || !catSummaryEl) return;

    var s = data.summary;
    if (statusBadge) {
      statusBadge.textContent = formatStatusLabel(s.status);
      statusBadge.className = "bench-status-note" + (s.status === "powered" ? " is-powered" : "");
    }
    if (progressLabel) {
      progressLabel.textContent =
        s.paired_tasks_total +
        " / " +
        s.target_paired_tasks +
        " tareas emparejadas (" +
        s.progress_pct +
        "%)";
    }
    if (progressFill) {
      progressFill.style.width = s.progress_pct + "%";
    }
    if (progressTrack) {
      progressTrack.setAttribute("aria-valuenow", String(s.paired_tasks_total));
      progressTrack.setAttribute("aria-valuemax", String(s.target_paired_tasks));
    }

    catSummaryEl.replaceChildren();
    ["separable", "coupled-short", "dag-staged"].forEach(function (cat) {
      var c = data.categories[cat];
      var item = el("div", "bench-cat-pill");
      item.appendChild(el("span", "bench-cat-name", formatCategoryLabel(cat) + " · n = " + c.task_count));
      if (c.task_count === 0) {
        item.appendChild(el("strong", null, "Sin mediciones"));
      } else {
        item.appendChild(el("strong", null, "Tiempo · " + formatBand(c.time_band_pct)));
        item.appendChild(el("span", "bench-cat-sub", "Costo estimado · " + formatBand(c.cost_band_pct)));
      }
      catSummaryEl.appendChild(item);
    });
  }

  function initBenchmarks() {
    var fallbackEl = document.getElementById("benchmark-fallback");
    var fallbackData = null;
    if (fallbackEl && fallbackEl.textContent) {
      try {
        fallbackData = JSON.parse(fallbackEl.textContent);
      } catch (_err) {
        fallbackData = null;
      }
    }

    if (typeof fetch === "function" && window.location && window.location.protocol !== "file:") {
      fetch("data/benchmarks.json")
        .then(function (resp) {
          if (!resp.ok) throw new Error("HTTP " + resp.status);
          return resp.json();
        })
        .then(function (jsonData) {
          renderBenchmarkDashboard(jsonData.schema_version === 2 ? jsonData : fallbackData);
        })
        .catch(function () {
          if (fallbackData) renderBenchmarkDashboard(fallbackData);
        });
    } else if (fallbackData) {
      renderBenchmarkDashboard(fallbackData);
    }
  }

  function initCopyButtons() {
    document.querySelectorAll(".copy-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var targetSel = btn.getAttribute("data-copy-target");
        var elTarget = targetSel ? document.querySelector(targetSel) : null;
        var text = elTarget ? elTarget.textContent.trim() : btn.getAttribute("data-copy-text") || "";
        if (!text || !navigator.clipboard) return;
        navigator.clipboard.writeText(text).then(function () {
          var original = btn.textContent;
          btn.textContent = "Copiado";
          setTimeout(function () {
            btn.textContent = original;
          }, 1600);
        });
      });
    });
  }

  initSimulator();
  initBenchmarks();
  initCopyButtons();
})(typeof window !== "undefined" ? window : globalThis);
