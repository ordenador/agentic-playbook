// Each entry pairs a request with an illustrative reply in both languages.
const examples = {
  "poteto-mode": {
    task: {"es": "Organizar una tarea de principio a fin", "en": "Manage a task from start to finish"},
    es: ["Organiza la construcción de Ritmo 8 desde el primer patrón hasta la prueba de sonido.", "Primero valida los ocho pasos. Después conecta el sonido y comprueba que se detenga."],
    en: ["Plan Ritmo 8 from the first beat to the sound check.", "Check the eight steps first. Then connect audio and verify that it stops."]
  },
  "pstack-swarm": {
    task: {"es": "Repartir tareas entre varios agentes", "en": "Split work across agents"},
    es: ["Divide el trabajo entre el instrumento y la portada. Prepara el video después de integrarlos.", "En paralelo, instrumento y portada. Al terminar, integra, prueba y graba."],
    en: ["Split the instrument and cover work. Record a video after integration.", "Build the instrument and cover in parallel. Then integrate, test and record."]
  },
  "arena": {
    task: {"es": "Comparar respuestas de distintos modelos", "en": "Compare answers from different models"},
    es: ["Compara dos propuestas para cambiar el tempo sin perder el pulso.", "Reiniciar el reloj corta el compás. Ajustar el próximo paso conserva el pulso."],
    en: ["Compare two ways to change tempo without losing the beat.", "Restarting the clock cuts the bar short. Adjusting the next step keeps the pulse."]
  },
  "interrogate": {
    task: {"es": "Buscar errores antes de entregar", "en": "Find bugs before shipping"},
    es: ["Intenta reproducir golpes duplicados al iniciar y detener varias veces.", "Alterna diez veces. Si hay dos relojes activos tras el último inicio, guarda la secuencia."],
    en: ["Try to trigger duplicate beats by starting and stopping quickly.", "Toggle ten times. If two clocks are active after the last start, save the sequence."]
  },
  "figure-it-out": {
    task: {"es": "Crear un plan por etapas", "en": "Make a step-by-step plan"},
    es: ["Construye primero la cuadrícula, después el audio y al final la prueba de reproducción.", "1. Activa una casilla. 2. Comprueba que suena. 3. Detén la reproducción y verifica el silencio."],
    en: ["Build the grid, add audio and test playback in stages.", "1. Enable a pad. 2. Check for sound. 3. Stop playback and verify silence."]
  },
  "ketchup": {
    task: {"es": "Ponerme al día con los cambios", "en": "Catch me up on recent changes"},
    es: ["Ponme al día sobre la caja de ritmos.", "Ya funciona el reinicio. Falta comprobar si dos toques rápidos duplican el sonido."],
    en: ["Catch me up on the drum machine.", "Reset works. Rapid double taps still need a playback check."]
  },
  "recall": {
    task: {"es": "Retomar el trabajo de ayer", "en": "Pick up where I left off yesterday"},
    es: ["Recupera las decisiones sobre el patrón inicial de ocho pasos.", "Bombo en 1 y 5. Caja en 3 y 7. Los otros botones empiezan apagados."],
    en: ["Recover the initial eight-step pattern from the demo.", "Kick on 1 and 5. Snare on 3 and 7. All other pads start off."]
  },
  "poteto-help": {
    task: {"es": "Elegir el comando adecuado", "en": "Find the right command"},
    es: ["¿Qué comando me muestra en video el avance de Ritmo 8?", "Usa /ketchup-video para grabar un resumen o /ketchup para leerlo."],
    en: ["Which command makes a progress video for Ritmo 8?", "Use /ketchup-video for a video recap or /ketchup for a written one."]
  },
  "show-me-your-work": {
    task: {"es": "Ver cómo se comprobó el resultado", "en": "See how the result was verified"},
    es: ["Indica qué fallos de Restablecer detectó el recorrido del video y cuáles detectó la prueba de cada botón.", "El video detectó 1 de 16 fallos. La prueba por botón detectó los 16."],
    en: ["Which Reset bugs did the video and the per-pad test catch?", "The video caught 1 of 16 bugs. The per-pad check caught all 16."]
  },
  "how": {
    task: {"es": "Entender cómo funciona el código", "en": "Understand how the code works"},
    es: ["Explícame cómo suenan los golpes de la caja.", "El bombo baja de tono rápidamente. La caja usa ruido filtrado."],
    en: ["How does Ritmo 8 make its drum sounds?", "The kick drops in pitch quickly. The snare uses filtered noise."]
  },
  "why": {
    task: {"es": "Saber por qué se tomó una decisión", "en": "Find out why a decision was made"},
    es: ["Busca en el historial cuándo se eligió el patrón inicial.", "Busca el primer cambio que fija los pasos 1 y 5. Si el mensaje no explica el motivo, déjalo como desconocido."],
    en: ["Trace when the initial beat was chosen.", "Find the first change that sets steps 1 and 5. If its message gives no reason, leave it unknown."]
  },
  "teach": {
    task: {"es": "Aprender cómo se diseñó un sistema", "en": "Learn how a system was designed"},
    es: ["Enséñame cómo se convierte el tempo en intervalos entre golpes.", "A 100 pulsos por minuto, un pulso dura 0,6 segundos. Cada paso dura medio pulso, 0,3 segundos."],
    en: ["Teach me how tempo becomes time between beats.", "At 100 BPM, a beat lasts 0.6 seconds. Each step is half a beat, or 0.3 seconds."]
  },
  "bro": {
    task: {"es": "Explicar algo con palabras simples", "en": "Explain something in plain language"},
    es: ["Explícame sin jerga qué es un paso del secuenciador.", "Es una casilla del ritmo. Si la enciendes, el tambor suena cuando le llega el turno."],
    en: ["Explain a sequencer step in plain English.", "It’s one spot in the beat. Turn it on and the drum plays when its turn comes."]
  },
  "in-your-own-words": {
    task: {"es": "Confirmar que el agente entendió mi pedido", "en": "Check that the agent understood my request"},
    es: ["Repite con tus palabras cómo debería funcionar el reinicio.", "Al pulsar Restablecer, la música se detiene y vuelven los cuatro golpes originales."],
    en: ["Restate what Reset should do.", "Reset stops playback and brings back the four original hits."]
  },
  "sharpen": {
    task: {"es": "Mejorar un pedido ambiguo", "en": "Improve a vague prompt"},
    es: ["Mejora este pedido para que se pueda probar «que el ritmo no se corra».", "A 100 BPM, mide 80 intervalos. Informa cuántos se alejan más de 10 ms de los 300 ms esperados."],
    en: ["Make “keep the beat steady” testable.", "At 100 BPM, measure 80 intervals. Report how many differ from 300 ms by more than 10 ms."]
  },
  "reframe": {
    task: {"es": "Encontrar el término técnico para una idea", "en": "Find the technical term for an idea"},
    es: ["¿Cómo se llama la técnica para programar golpes antes de que suenen?", "Se llama programación anticipada. El reloj de audio recibe cada golpe antes de que deba sonar."],
    en: ["What is scheduling notes before they play called?", "It’s called lookahead scheduling. The audio clock gets each note before it is due."]
  },
  "ketchup-video": {
    task: {"es": "Hacer un video con el resumen de los avances", "en": "Make a video progress report"},
    es: ["Resume en video lo que ya funciona en Ritmo 8.", "Video de 17,5 segundos con el patrón original, un golpe nuevo y el reinicio."],
    en: ["Make a video recap of what works in Ritmo 8.", "A 17.5-second video shows the original beat, one extra hit and a reset."]
  },
  "architect": {
    task: {"es": "Diseñar la arquitectura de una aplicación", "en": "Design an app’s architecture"},
    es: ["Diseña cómo separar el reloj de la interfaz del secuenciador.", "El reloj emite el paso actual. La interfaz lo ilumina. Solo el motor de audio programa golpes."],
    en: ["Separate the clock from the sequencer interface.", "The clock emits the current step. The interface highlights it. Only the audio engine schedules hits."]
  },
  "tdd": {
    task: {"es": "Escribir pruebas antes de programar", "en": "Write tests before coding"},
    es: ["Escribe una prueba que falle si Restablecer olvida el primer bombo. Repite la prueba con cada botón por separado.", "Apaga el primer bombo. Restablece dos veces. Debe volver a encenderse y seguir encendido."],
    en: ["Write a failing test for Reset skipping kick 1. Repeat for each pad.", "Turn off kick 1. Reset twice. It must come back on and stay on."]
  },
  "typescript-best-practices": {
    task: {"es": "Revisar código TypeScript", "en": "Review TypeScript code"},
    es: ["Si migramos a TypeScript, ¿cómo tiparías un patrón de ocho pasos?", "type Track = readonly [boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean]"],
    en: ["How would you type an eight-step pattern in TypeScript?", "type Track = readonly [boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean]"]
  },
  "no-comments": {
    task: {"es": "Quitar comentarios redundantes", "en": "Remove redundant comments"},
    es: ["Quita los comentarios que repiten lo que hace el control de tempo.", "Quita «aumenta el tempo». Conserva el motivo de usar el reloj de audio."],
    en: ["Remove comments that repeat what the tempo control does.", "Remove “increase tempo”. Keep the reason for using the audio clock."]
  },
  "unslop": {
    task: {"es": "Simplificar un texto", "en": "Simplify a piece of writing"},
    es: ["Simplifica el texto de ayuda para editar golpes.", "Toca una casilla para añadir o quitar un golpe."],
    en: ["Simplify the instructions for editing a beat.", "Tap a pad to add or remove a hit."]
  },
  "technical-writing": {
    task: {"es": "Escribir documentación o un README", "en": "Write documentation or a README"},
    es: ["Redacta una guía para reproducir el primer patrón.", "Pulsa Reproducir. Toca la última caja. Pulsa Restablecer para volver al inicio."],
    en: ["Write a quick guide to playing the first beat.", "Press Play. Tap the last snare pad. Press Reset to start over."]
  },
  "make-bot-ui": {
    task: {"es": "Crear un panel de botones para un bot", "en": "Build a button panel for a bot"},
    es: ["Propón controles para que un bot reciba el patrón desde un formulario.", "Dos filas de ocho botones y una vista previa del patrón antes de enviarlo."],
    en: ["Design a form for sending the pattern to a bot.", "Two rows of eight buttons and a pattern preview before sending."]
  },
  "blast-radius": {
    task: {"es": "Anticipar qué puede romper un cambio", "en": "See what a change could break"},
    es: ["¿Qué se rompe si ampliamos el patrón de ocho a dieciséis pasos?", "Revisa las columnas, el cálculo del paso siguiente y las pruebas que esperan 16 botones en total."],
    en: ["What breaks if we expand to sixteen steps?", "Check the grid columns, next-step calculation and tests expecting 16 pads in total."]
  },
  "benchmark-checklist": {
    task: {"es": "Revisar si una comparación es justa", "en": "Check whether a benchmark is fair"},
    es: ["Revisa cómo mediríamos la precisión del ritmo sin confundirla con el tiempo de desarrollo.", "Mide la diferencia entre golpes previstos y reales en milisegundos. Registra el tiempo de desarrollo aparte."],
    en: ["Review how we measure beat accuracy.", "Measure scheduled versus actual hits in milliseconds. Record development time separately."]
  },
  "create-verification-skill": {
    task: {"es": "Crear una prueba reutilizable para el agente", "en": "Create a reusable check for the agent"},
    es: ["Crea una verificación que active la caja en el paso 8 y restaure el patrón.", "Activa caja 8, restablece y compara los 16 botones con el inicio. Falla si alguno difiere."],
    en: ["Create a check that turns on snare 8 and restores the pattern.", "Enable snare 8, reset and compare all 16 pads with the initial state. Fail on any difference."]
  },
  "maintain-verification-skill": {
    task: {"es": "Actualizar una prueba del agente", "en": "Update an agent’s verification check"},
    es: ["Actualiza la verificación del secuenciador para cubrir una pantalla pequeña.", "Repite a 390 px y comprueba que las dos filas y Restablecer sigan al alcance."],
    en: ["Extend the check to cover a small screen.", "Repeat at 390 px and check both rows and Reset are reachable."]
  },
  "create-formal-verification-skill": {
    task: {"es": "Demostrar que una regla siempre se cumple", "en": "Prove that a rule always holds"},
    es: ["Define una comprobación formal para impedir dos relojes simultáneos.", "En cada estado alcanzable, la cantidad de relojes activos debe ser 0 o 1."],
    en: ["Define an invariant that prevents two clocks from running.", "In every reachable state, the number of active clocks must be 0 or 1."]
  },
  "maintain-formal-verification-skill": {
    task: {"es": "Actualizar un modelo de verificación formal", "en": "Update a formal verification model"},
    es: ["Amplía la comprobación del reloj para contemplar reinicios consecutivos.", "Añade la secuencia reproducir → restablecer → restablecer. Debe terminar sin relojes activos."],
    en: ["Extend the clock model to cover consecutive resets.", "Add play → reset → reset. The final state must have zero running clocks."]
  },
  "statechart": {
    task: {"es": "Dibujar un diagrama de estados", "en": "Draw a state diagram"},
    es: ["Dibuja los estados de reproducción y parada.", "Detenido → Reproducir → Sonando → Detener → Detenido. Restablecer siempre vuelve a Detenido."],
    en: ["Draw playback states and transitions.", "Stopped → Play → Playing → Stop → Stopped. Reset always returns to Stopped."]
  },
  "correct": {
    task: {"es": "Corregir la causa de un error repetido", "en": "Fix the cause of a recurring bug"},
    es: ["Si se duplica un golpe al volver a reproducir, corrige la causa.", "Si el reloj anterior sigue activo, cancélalo antes de reiniciar. Añade una prueba de reinicio rápido."],
    en: ["Fix duplicate beats when playback resumes.", "If the old clock is still active, cancel it before restarting. Add a rapid restart test."]
  },
  "reflect": {
    task: {"es": "Extraer lecciones de una sesión", "en": "Capture lessons from a session"},
    es: ["¿Qué aprendimos al separar la portada del instrumento?", "Pueden avanzar por separado. El video necesita que ambos estén listos."],
    en: ["What did we learn from splitting the cover and instrument?", "They can progress independently. The video needs both to be ready."]
  },
  "no-prose": {
    task: {"es": "Convertir instrucciones en pruebas automáticas", "en": "Turn instructions into automated checks"},
    es: ["Convierte la regla de ocho pasos por pista en una prueba automática.", "assert len(track) == 8"],
    en: ["Turn the eight-step rule into an automated check.", "assert len(track) == 8"]
  },
  "automate-me": {
    task: {"es": "Crear atajos para tareas frecuentes", "en": "Create shortcuts for frequent tasks"},
    es: ["Propón un atajo local para revisar mis cambios en el secuenciador.", "«Revisa el ritmo» podría ejecutar la prueba de los 16 botones."],
    en: ["Suggest a local shortcut for checking sequencer changes.", "“Check the beat” could run the 16-pad test."]
  },
  "setup-pstack": {
    task: {"es": "Configurar los modelos y preferencias de pstack", "en": "Set up pstack models and preferences"},
    es: ["Configura mis preferencias locales para trabajar con Ritmo 8.", "Guarda las preferencias en ~/.agents/pstack/overrides.md y deja el catálogo público intacto."],
    en: ["Set local preferences for working with Ritmo 8.", "Keep preferences in ~/.agents/pstack/overrides.md and leave the public catalog untouched."]
  },
};
