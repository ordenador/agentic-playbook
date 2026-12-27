// Localized examples. Each language contains a request, a sample reply and optional label/value pairs.
const examples = {
  "poteto-mode": {
    task: {"es": "Organizar una tarea de principio a fin", "en": "Plan, build and test a feature"},
    view: "list",
    es: ["Crea una lista con pan, leche y manzanas. Al marcar un producto, muéstrame cuántos faltan. Comprueba que pueda desmarcarlo.", "El agente planifica, construye y prueba lo que pediste. Marca el pan. ¿Quedan dos productos?"],
    en: ["Build a list with bread, milk and apples. Show how many are left when I check an item. Make sure I can uncheck it.", "The agent plans, builds and tests your request. Check bread. Are there two items left?"]
  },
  "sharpen": {
    task: {"es": "Mejorar un pedido ambiguo", "en": "Improve a vague prompt"},
    view: "change",
    es: ["Mejora este pedido para que pueda comprobar si funciona. «Hazme una lista fácil de usar».", "El pedido ahora dice qué debe pasar al tocar un producto.", [["Antes", "Hazme una lista fácil de usar."], ["Después", "Crea una lista de tres productos. Al marcar el pan, táchalo y cambia el contador de 3 a 2. Al desmarcarlo, vuelve a 3."]]],
    en: ["Make this request testable. “Give me an easy shopping list.”", "The new request says what should happen when you tap an item.", [["Before", "Give me an easy shopping list."], ["After", "Make a three-item list. Checking bread should cross it out and change the count from 3 to 2. Unchecking it should restore 3."]]]
  },
  "bro": {
    task: {"es": "Explicar algo con palabras simples", "en": "Explain something in plain language"},
    view: "change",
    es: ["Explícame en palabras simples qué significa «el contador se deriva del estado de cada elemento».", "Úsalo cuando una explicación técnica te deje con dudas.", [["Original", "El contador se deriva del estado de cada elemento."], ["En simple", "Cuenta los productos sin marcar. Si de tres compraste el pan, te faltan dos."]]],
    en: ["Explain “the count is derived from each item’s state” in plain language.", "Use it when a technical explanation leaves you puzzled.", [["Original", "The count is derived from each item’s state."], ["In plain words", "Count the unchecked items. If you bought the bread on a list of three, two are left."]]]
  },
  "figure-it-out": {
    task: {"es": "Crear un plan por etapas", "en": "Make a step-by-step plan"},
    view: "steps",
    es: ["Quiero una lista de compras. Divide el trabajo en pasos que pueda probar uno a uno.", "Pulsa cada paso cuando lo hayas comprobado en la lista.", [["Crear la lista", "¿Ves pan, leche y manzanas?"], ["Marcar el pan", "¿Queda tachado y faltan dos?"], ["Deshacer", "¿Vuelven a faltar tres?"]]],
    en: ["I want a shopping list. Break it into steps I can test one at a time.", "Check off each step as you verify it on the list.", [["Build the list", "Can you see bread, milk and apples?"], ["Check bread", "Is it crossed out with two items left?"], ["Undo", "Does the count return to three?"]]]
  },
  "ketchup": {
    task: {"es": "Ponerme al día con los cambios", "en": "Catch me up on recent changes"},
    view: "status",
    es: ["Ponme al día sobre la lista de compras. ¿Qué puedo usar y qué queda por hacer?", "Puedes marcar productos. La lista aún se pierde al cerrar la página.", [["Listo", "Marcar y desmarcar productos"], ["Listo", "Contar lo que falta"], ["Pendiente", "Guardar la compra para mañana"]]],
    en: ["Catch me up on the shopping list. What works and what is left to build?", "You can check items. The list still disappears when you close the page.", [["Done", "Check and uncheck items"], ["Done", "Count what remains"], ["To do", "Save the list for tomorrow"]]]
  },
  "statechart": {
    task: {"es": "Comprobar y dibujar un modelo de estados", "en": "Check and draw a state model"},
    view: "state",
    es: ["Modela en TLA+ cómo pasa el pan de pendiente a comprado. Comprueba que siempre pueda volver atrás y dibújalo.", "Toca el botón para recorrer los dos estados."],
    en: ["Model in TLA+ how bread goes from needed to bought. Check that it can always go back, then draw it.", "Use the button to move between the two states."]
  },
  "tdd": {
    task: {"es": "Escribir pruebas antes de programar", "en": "Write tests before coding"},
    view: "test",
    es: ["Al desmarcar el pan, el contador baja a uno en vez de volver a tres. Escribe una prueba que detecte el error y luego corrígelo.", "La misma prueba falla con el contador antiguo y pasa al contar los productos sin marcar."],
    en: ["Unchecking bread drops the count to one instead of restoring it to three. Write a test that catches the bug, then fix it.", "The same test fails with the old counter and passes when it counts unchecked items."]
  },
  "arena": {
    task: {"es": "Comparar respuestas de distintos modelos", "en": "Compare answers from different models"},
    view: "compare",
    es: ["Compara dos diseños para ver qué me falta sin perder de vista lo comprado.", "Elijo tachar. Permite revisar lo comprado y corregir un toque accidental.", [["A · Ocultar", "Leche · Manzanas"], ["B · Tachar", "Pan (comprado) · Leche · Manzanas"]]],
    en: ["Compare two ways to see what I need while keeping purchases visible.", "I’d cross items out. You can still check purchases and undo a stray tap.", [["A · Hide", "Milk · Apples"], ["B · Cross out", "Bread (bought) · Milk · Apples"]]]
  },
  "interrogate": {
    task: {"es": "Buscar errores antes de entregar", "en": "Find bugs before shipping"},
    view: "steps",
    es: ["Intenta romper el contador con dos toques rápidos en el pan. ¿Qué demostraría un fallo?", "Habría un error si el pan queda sin marcar y el contador dice uno o dos.", [["Inicio", "3 sin marcar"], ["Primer toque", "2 sin marcar"], ["Segundo toque", "Deben quedar 3 sin marcar"]]],
    en: ["Try to break the counter by tapping bread twice quickly. What would prove a bug?", "It would be a bug if bread is unchecked and the count says one or two.", [["Start", "3 unchecked"], ["First tap", "2 unchecked"], ["Second tap", "Expect 3 unchecked"]]]
  },
  "recall": {
    task: {"es": "Retomar el trabajo de ayer", "en": "Pick up where I left off yesterday"},
    view: "steps",
    es: ["Retoma la lista de ayer. ¿Qué decidimos y por dónde sigo?", "La decisión fue tachar en vez de ocultar. Falta probar cómo se deshace.", [["Ayer", "Se acordó dejar visible el pan comprado."], ["Hoy", "Ya aparece tachado."], ["Siguiente paso", "Tócalo otra vez y comprueba el contador."]]],
    en: ["Pick up yesterday’s list. What did we decide and where should I start?", "We settled on crossing items out. Undo still needs a check.", [["Yesterday", "We agreed to keep purchased bread visible."], ["Today", "It appears crossed out."], ["Next step", "Tap it again and check the count."]]]
  },
  "poteto-help": {
    task: {"es": "Elegir el comando adecuado", "en": "Find the right command"},
    view: "menu",
    es: ["¿Qué comando uso para planificar, revisar el avance o pedir un video?", "Elige una tarea para abrir su ejemplo.", [["Planificar por pasos", "/figure-it-out"], ["Ver el avance", "/ketchup"], ["Ver un video", "/ketchup-video"]]],
    en: ["Which command helps me plan, check progress or request a video?", "Pick a task to open its example.", [["Plan in stages", "/figure-it-out"], ["Check progress", "/ketchup"], ["Watch a video", "/ketchup-video"]]]
  },
  "how": {
    task: {"es": "Entender cómo funciona el código", "en": "Understand how the code works"},
    view: "count",
    es: ["¿Cómo calcula esta lista cuántos productos me faltan?", "Marca y desmarca productos para ver la resta."],
    en: ["How does this list calculate how many items I still need?", "Check and uncheck items to see the calculation."]
  },
  "why": {
    task: {"es": "Saber por qué se tomó una decisión", "en": "Find out why a decision was made"},
    view: "steps",
    es: ["Busca en el historial por qué dejamos visible el pan después de comprarlo.", "La decisión permite corregir un toque accidental.", [["Problema registrado", "Al ocultar el pan, era difícil recuperarlo."], ["Cambio", "Se dejó el pan en la lista, tachado."], ["Motivo", "Un segundo toque deshace el primero."]]],
    en: ["Look through the history for why bread stays visible after purchase.", "The decision lets shoppers undo accidental taps.", [["Reported problem", "Hidden bread was hard to recover."], ["Change", "Bread stayed on the list, crossed out."], ["Reason", "A second tap undoes the first."]]]
  },
  "teach": {
    task: {"es": "Aprender cómo se diseñó un sistema", "en": "Learn how a system was designed"},
    view: "compare",
    es: ["Enséñame dos formas de calcular cuántos productos faltan. ¿Cuál es más fácil de mantener?", "En una lista corta, contar de nuevo evita que dos datos se contradigan.", [["Guardar un número", "Cada acción debe actualizar la lista y el número."], ["Contar las casillas", "Cada cambio vuelve a contar los productos sin marcar."]]],
    en: ["Teach me two ways to track remaining items. Which is easier to maintain?", "For a short list, recounting avoids two values getting out of sync.", [["Store a number", "Every action must update both the list and the number."], ["Count the boxes", "Each change counts unchecked items again."]]]
  },
  "in-your-own-words": {
    task: {"es": "Confirmar que el agente entendió mi pedido", "en": "Check that the agent understood my request"},
    view: "compare",
    es: ["Quiero marcar lo comprado y ver lo que me falta. Antes de empezar, dime qué entendiste.", "La lista debe distinguir lo comprado. Queda una decisión de diseño.", [["Confirmado", "Marcar un producto reduce el número pendiente."], ["Por decidir", "¿Lo ocultamos o lo dejamos tachado?"]]],
    en: ["I want to check purchases and see what I still need. Tell me what you understood before starting.", "The list must distinguish purchases. One design choice is open.", [["Confirmed", "Checking an item reduces the remaining count."], ["To decide", "Should we hide it or cross it out?"]]]
  },
  "reframe": {
    task: {"es": "Encontrar el término técnico para una idea", "en": "Find the technical term for an idea"},
    view: "change",
    es: ["¿Cómo se llama un botón que marca el pan y al volver a pulsarlo lo desmarca?", "Se llama conmutador. Un mismo control alterna entre dos estados.", [["En mis palabras", "Toco una vez para marcar y otra para desmarcar."], ["Nombre técnico", "Conmutador (toggle). En una lista puedes usar una casilla de verificación."]]],
    en: ["What do you call a button that marks bread and unmarks it when pressed again?", "It is a toggle. The same control switches between two states.", [["In my words", "Tap once to mark, tap again to unmark."], ["Technical term", "Toggle. A checkbox is a good fit for a list."]]]
  },
  "architect": {
    task: {"es": "Diseñar la arquitectura de una aplicación", "en": "Design an app’s architecture"},
    view: "flow",
    es: ["Separa lo que veo, lo que cambia y lo que cuenta los productos.", "El contador lee la lista. Así no hay dos números que mantener.", [["Pantalla", "Tocas Pan"], ["Lista", "Pan queda marcado"], ["Contador", "2 pendientes"]]],
    en: ["Separate what I see, what changes and what counts my groceries.", "The counter reads the list, so there are no separate totals to maintain.", [["Screen", "Tap Bread"], ["List", "Bread is checked"], ["Counter", "2 remaining"]]]
  },
  "typescript-best-practices": {
    task: {"es": "Revisar código TypeScript", "en": "Review TypeScript code"},
    view: "code",
    es: ["El campo comprado acepta cualquier valor. ¿Cómo evito guardar la palabra «no» por error en TypeScript?", "El tipo boolean permite dos respuestas, sí (true) y no (false).", [["Antes", "type Item = { bought: any }"], ["Después", "type Item = { bought: boolean }"]]],
    en: ["The bought field accepts anything. How do I keep the word “no” out in TypeScript?", "A boolean allows two answers, yes (true) and no (false).", [["Before", "type Item = { bought: any }"], ["After", "type Item = { bought: boolean }"]]]
  },
  "no-comments": {
    task: {"es": "Quitar comentarios redundantes", "en": "Remove redundant comments"},
    view: "code",
    es: ["Quita el comentario que repite lo que hace la línea de código al comprar el pan.", "La instrucción sigue marcando el pan como comprado.", [["Antes", "// Marcar como comprado\nbread.bought = true;"], ["Después", "bread.bought = true;"]]],
    en: ["Remove the comment that repeats what the line does when I buy bread.", "The instruction still marks bread as bought.", [["Before", "// Mark as bought\nbread.bought = true;"], ["After", "bread.bought = true;"]]]
  },
  "unslop": {
    task: {"es": "Simplificar un texto", "en": "Simplify a piece of writing"},
    view: "change",
    es: ["Acorta este aviso sin perder información. «En este momento, hay un total de dos artículos pendientes de adquisición».", "El aviso conserva el dato importante y se lee de un vistazo.", [["Antes", "En este momento, hay un total de dos artículos pendientes de adquisición."], ["Después", "Te faltan dos productos."]]],
    en: ["Shorten this notice without losing information. “There are currently a total of two items remaining to be purchased.”", "The message keeps the important number and is easy to scan.", [["Before", "There are currently a total of two items remaining to be purchased."], ["After", "Two items left."]]]
  },
  "technical-writing": {
    task: {"es": "Escribir documentación o un README", "en": "Write documentation or a README"},
    view: "steps",
    es: ["Escribe una guía de tres pasos para alguien que abre la lista por primera vez.", "La guía explica qué tocar y qué esperar.", [["Revisa", "Busca el producto en la lista."], ["Marca", "Toca su nombre. Aparecerá tachado."], ["Corrige", "Si te equivocas, vuelve a tocarlo."]]],
    en: ["Write a three-step guide for someone opening the list for the first time.", "The guide tells you where to tap and what to expect.", [["Look", "Find the item on the list."], ["Check", "Tap its name. It will be crossed out."], ["Undo", "Tap it again if you made a mistake."]]]
  },
  "make-bot-ui": {
    task: {"es": "Crear un panel de botones para un bot", "en": "Build a button panel for a bot"},
    view: "bot",
    es: ["Haz un panel para elegir qué falta comprar y ver el mensaje antes de enviarlo.", "Cambia la selección para preparar un mensaje. Esta demo no envía nada."],
    en: ["Build a panel to select what to buy and preview the message before sending.", "Change the selection to draft a message. This demo sends nothing."]
  },
  "blast-radius": {
    task: {"es": "Anticipar qué puede romper un cambio", "en": "See what a change could break"},
    view: "flow",
    es: ["Si borro el pan de la lista en vez de marcarlo, ¿qué más cambia?", "El total parece correcto, pero ya no puedo recuperar el pan con un toque.", [["Lista", "El pan desaparece"], ["Contador", "Quedan 2"], ["Deshacer", "Falta el botón del pan"]]],
    en: ["What else changes if I delete bread instead of checking it off?", "The total looks right, but I can no longer bring bread back with a tap.", [["List", "Bread disappears"], ["Counter", "2 left"], ["Undo", "The bread button is gone"]]]
  },
  "benchmark-checklist": {
    task: {"es": "Revisar si una comparación es justa", "en": "Check whether a benchmark is fair"},
    view: "compare",
    es: ["Una versión tardó 8 segundos con 3 productos. Otra tardó 10 con 10. ¿Cuál es más rápida?", "Estos tiempos de ejemplo no bastan. Repite con la misma lista y las mismas acciones.", [["A · 8 segundos", "3 productos"], ["B · 10 segundos", "10 productos"]]],
    en: ["One version took 8 seconds for 3 items, another took 10 for 10. Which is faster?", "These sample times are inconclusive. Repeat with the same list and actions.", [["A · 8 seconds", "3 items"], ["B · 10 seconds", "10 items"]]]
  },
  "create-verification-skill": {
    task: {"es": "Crear una prueba reutilizable para el agente", "en": "Create a reusable check for the agent"},
    view: "steps",
    es: ["Crea una prueba que pueda repetir cada vez que cambie la lista.", "La prueba debe fallar si cualquiera de estos números cambia.", [["Preparar", "Empieza con 3 productos sin marcar."], ["Ejecutar", "Marca el pan. Deben quedar 2."], ["Restaurar", "Desmarca el pan. Deben quedar 3."]]],
    en: ["Create a check I can reuse whenever the list changes.", "The check should fail if any of these counts change.", [["Prepare", "Start with 3 unchecked items."], ["Run", "Check bread. Expect 2 left."], ["Restore", "Uncheck bread. Expect 3 left."]]]
  },
  "maintain-verification-skill": {
    task: {"es": "Actualizar una prueba del agente", "en": "Update an agent’s verification check"},
    view: "change",
    es: ["Amplía la prueba para detectar si el último producto se sale de la pantalla del teléfono.", "La prueba conserva el conteo y añade un tamaño de pantalla.", [["Antes", "Probar el contador en escritorio."], ["Después", "Repetir a 390 px y comprobar que se puede tocar Manzanas sin desplazar la página hacia los lados."]]],
    en: ["Extend the check to catch the last item falling off the phone screen.", "The count check stays and gains a screen size.", [["Before", "Check the counter on desktop."], ["After", "Repeat at 390 px and verify Apples can be tapped without scrolling sideways."]]]
  },
  "create-formal-verification-skill": {
    task: {"es": "Demostrar que una regla siempre se cumple", "en": "Prove that a rule always holds"},
    view: "rule",
    es: ["Define la regla que impide que el contador sea negativo y muéstrame sus casos para tres productos.", "Hay ocho combinaciones de casillas. En todas, el número pendiente está entre cero y tres."],
    en: ["Define the rule that prevents a negative count and show the cases for three items.", "There are eight checkbox combinations. In every case the remaining count is between zero and three."]
  },
  "maintain-formal-verification-skill": {
    task: {"es": "Actualizar un modelo de verificación formal", "en": "Update a formal verification model"},
    view: "change",
    es: ["Ahora se pueden añadir productos. Ajusta la regla que limitaba la compra a tres.", "El límite debe seguir el tamaño actual de la lista.", [["Antes", "0 ≤ pendientes ≤ 3"], ["Después", "0 ≤ pendientes ≤ total de productos"]]],
    en: ["Shoppers can now add items. Update the rule that limited the list to three.", "The limit must follow the current size of the list.", [["Before", "0 ≤ remaining ≤ 3"], ["After", "0 ≤ remaining ≤ item count"]]]
  },
  "correct": {
    task: {"es": "Corregir la causa de un error repetido", "en": "Fix the cause of a recurring bug"},
    view: "code",
    es: ["Arregla el contador que resta uno incluso cuando desmarco el pan. Evita que vuelva a pasar.", "Cuenta los productos sin marcar y prueba dos toques seguidos. El total debe volver a tres.", [["Antes", "remaining -= 1;"], ["Después", "remaining = items.filter(item => !item.bought).length;"]]],
    en: ["Fix the count that decreases even when I uncheck bread. Keep it from happening again.", "Count unchecked items and test two taps in a row. The total must return to three.", [["Before", "remaining -= 1;"], ["After", "remaining = items.filter(item => !item.bought).length;"]]]
  },
  "reflect": {
    task: {"es": "Extraer lecciones de una sesión", "en": "Capture lessons from a session"},
    view: "change",
    es: ["¿Qué aprendimos del error al desmarcar el pan? Propón una regla para la próxima vez.", "La próxima revisión debe comprobar las dos direcciones del cambio.", [["Lo que pasó", "Solo comprobamos que el número bajara."], ["Nueva regla", "Si una acción se puede deshacer, prueba también cómo se deshace."]]],
    en: ["What did the undo bug teach us? Suggest a rule for next time.", "The next review should check the change in both directions.", [["What happened", "We only checked that the count went down."], ["New rule", "If an action can be undone, test the undo too."]]]
  },
  "no-prose": {
    task: {"es": "Convertir instrucciones en pruebas automáticas", "en": "Turn instructions into automated checks"},
    view: "code",
    es: ["Convierte «todos los productos tienen nombre» en una prueba automática.", "La prueba falla si algún nombre está vacío o solo contiene espacios.", [["Regla escrita", "Cada producto necesita un nombre."], ["Prueba en Python", "assert all(item.name.strip() for item in items)"]]],
    en: ["Turn “every item has a name” into an automated check.", "The check fails if any name is empty or contains only spaces.", [["Written rule", "Every item needs a name."], ["Python check", "assert all(item.name.strip() for item in items)"]]]
  },
  "automate-me": {
    task: {"es": "Guardar mis preferencias de trabajo", "en": "Save my working preferences"},
    view: "change",
    es: ["Siempre pido la misma revisión de la lista. Guárdala como preferencia para no repetirla.", "El agente busca lo que pido seguido y propone una regla. Tú decides si guardarla en tu archivo local overrides.md.", [["Pedido repetido", "Prueba marcar, desmarcar y contar en teléfono y escritorio."], ["Preferencia propuesta", "Antes de entregar un cambio en la lista, prueba marcar, desmarcar y contar en teléfono y escritorio."]]],
    en: ["I always ask for the same list checks. Save them as a preference so I don’t have to repeat them.", "The agent looks for requests I repeat and suggests a rule. You decide whether to save it in your local overrides.md file.", [["Repeated request", "Test checking, unchecking and counting on phone and desktop."], ["Suggested preference", "Before handing over a change to the list, test checking, unchecking and counting on phone and desktop."]]]
  },
  "setup-pstack": {
    task: {"es": "Configurar los modelos y preferencias de pstack", "en": "Set up pstack models and preferences"},
    view: "compare",
    es: ["¿Dónde guardo mi forma de trabajar y mis modelos sin cambiar la instalación de los demás?", "Son dos archivos locales en ~/.agents/pstack/.", [["overrides.md", "Prefiero ver una prueba antes de aplicar cambios."], ["models.md", "Elegir el modelo para tareas pequeñas y para revisiones."]]],
    en: ["Where can I keep my preferences and models without changing anyone else’s setup?", "These are two local files in ~/.agents/pstack/.", [["overrides.md", "I prefer to see a test before applying changes."], ["models.md", "Choose the model for small tasks and reviews."]]]
  },
  "deslop": {
    task: {"es": "Simplificar código sin cambiar lo que hace", "en": "Simplify code without changing behavior"},
    view: "code",
    es: ["Simplifica el código que comprueba si compré el pan. Verifica que el resultado sea el mismo.", "Si bought ya indica sí o no, basta con leer ese valor.", [["Antes", "return bread.bought ? true : false;"], ["Después", "return bread.bought;"]]],
    en: ["Simplify the code that checks if I bought bread. Verify the result stays the same.", "If bought already tells us yes or no, return it directly.", [["Before", "return bread.bought ? true : false;"], ["After", "return bread.bought;"]]]
  },
  "atlas": {
    task: {"es": "Ver cómo funciona una aplicación por dentro", "en": "Map how an app works"},
    view: "flow",
    es: ["Haz un mapa de esta página. ¿Qué partes intervienen cuando busco un comando?", "El atlas completo conecta cada parte con sus pruebas. Abre el mapa para inspeccionarlas.", [["Persona", "Escribe «video»"], ["Buscador", "Filtra 36 comandos"], ["Resultado", "Abre /ketchup-video"]]],
    en: ["Map this page. Which parts work together when I search for a command?", "The full atlas connects each part to its tests. Open the map to inspect them.", [["Person", "Types “video”"], ["Search", "Filters 36 commands"], ["Result", "Opens /ketchup-video"]]]
  },
  "visual-art-direction": {
    task: {"es": "Dar un estilo a una ilustración", "en": "Set the style of an illustration"},
    view: "art",
    es: ["Ilustra dos ayudantes de madera que revisan una lista de compras. Usa acuarela, luz natural y una mesa de madera clara.", "La imagen cuenta la tarea sin texto. Esta habilidad se instala con ./install.sh --art."],
    en: ["Illustrate two wooden helpers checking a shopping list. Use watercolor, daylight and a light wooden table.", "The picture tells the story without text. Install this skill with ./install.sh --art."]
  },
  "ketchup-video": {
    task: {"es": "Hacer un video con el resumen de los avances", "en": "Make a video progress report"},
    panel: "ritmo",
    es: ["Resume en video lo que ya funciona en Ritmo 8.", "Video de 17,5 segundos con el patrón original, un golpe nuevo y el reinicio."],
    en: ["Make a video recap of what works in Ritmo 8.", "A 17.5-second video shows the original beat, one extra hit and a reset."]
  },
  "pstack-swarm": {
    task: {"es": "Repartir tareas entre varios agentes", "en": "Split work across agents"},
    panel: "reparto",
    es: ["Divide el trabajo entre el instrumento y la portada. Prepara el video después de integrarlos.", "En paralelo, instrumento y portada. Al terminar, integra, prueba y graba."],
    en: ["Split the work between the instrument and the home page. Record a video after integration.", "Build the instrument and the home page in parallel. Then integrate, test and record."]
  },
  "show-me-your-work": {
    task: {"es": "Registrar cada decisión con su evidencia", "en": "Log each decision with its evidence"},
    panel: "prueba",
    es: ["Compara la prueba del video con la de cada botón. Registra cada decisión con su evidencia.", "El registro apunta a los dos resultados. El video detectó 1 de 16 fallos. La prueba por botón detectó los 16."],
    en: ["Compare the video check with the per-pad test. Log each decision with its evidence.", "The log points to both results. The video caught 1 of 16 bugs. The per-pad test caught all 16."]
  },
  "narrate-qa": {
    task: {"es": "Probar tres diseños del mismo control", "en": "Try three designs for the same control"},
    panel: "variantes",
  },
};
