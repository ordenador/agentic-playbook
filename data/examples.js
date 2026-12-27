// What each command is for: a request to copy, the captions of its scene and, when the scene can be used, a hint.
// All of them are about the same shopping list. The drawings live in scenes.js.
const examples = {
  "poteto-mode": {
    task: {es: "Hacer una tarea de principio a fin", en: "Take a task from start to finish"},
    ask: {es: "Crea una lista con pan, leche y manzanas. Al marcar un producto, muéstrame cuántos faltan. Comprueba que pueda desmarcarlo.",
      en: "Build a list with bread, milk and apples. Show how many are left when I check an item. Make sure I can uncheck it."},
    steps: {es: ["Pides lo que necesitas.", "Hace un plan y lo construye.", "Lo prueba antes de entregarlo.", "Queda lista para usar."],
      en: ["You say what you need.", "It makes a plan and builds it.", "It tests it before handing it over.", "It’s ready to use."]},
    hint: {es: "Te toca. Marca el pan.", en: "Your turn. Check the bread."}
  },
  "make-bot-ui": {
    task: {es: "Crear un panel de botones para un bot", en: "Build a button panel for a bot"},
    ask: {es: "Haz un panel para elegir qué falta comprar y ver el mensaje antes de enviarlo.",
      en: "Build a panel to pick what we still need and see the message before sending it."},
    steps: {es: ["Pides botones para no escribir.", "Eliges con un toque.", "El panel arma el mensaje para el bot."],
      en: ["You ask for buttons instead of typing.", "You pick with a tap.", "The panel writes the message for the bot."]},
    hint: {es: "Elige otros productos. Esta demo no envía nada.", en: "Pick other items. This demo sends nothing."}
  },
  "visual-art-direction": {
    task: {es: "Dar un estilo a una ilustración", en: "Set the style of an illustration"},
    ask: {es: "Ilustra dos ayudantes de madera que revisan una lista de compras. Usa acuarela, luz natural y una mesa de madera clara.",
      en: "Illustrate two wooden helpers checking a shopping list. Use watercolor, daylight and a light wooden table."},
    steps: {es: ["Describes la escena.", "Elige técnica, luz y colores.", "Pinta una imagen con ese estilo."],
      en: ["You describe the scene.", "It picks technique, light and colors.", "It paints the picture in that style."]}
  },
  "automate-me": {
    task: {es: "Guardar mis preferencias de trabajo", en: "Save my working preferences"},
    ask: {es: "Siempre pido la misma revisión de la lista. Guárdala como preferencia para no repetirla.",
      en: "I always ask for the same list checks. Save them as a preference so I don’t have to repeat them."},
    steps: {es: ["Pides lo mismo una y otra vez.", "Nota la costumbre y propone una regla.", "Tú decides si se guarda.", "La próxima vez ya lo sabe."],
      en: ["You keep asking for the same thing.", "It spots the habit and suggests a rule.", "You decide whether to save it.", "Next time it already knows."]}
  },
  "setup-pstack": {
    task: {es: "Elegir el modelo para cada tipo de tarea", en: "Choose a model for each kind of task"},
    ask: {es: "Configura qué modelo usar en las tareas cortas y cuál en las revisiones. Guárdalo solo en mi equipo.",
      en: "Set up which model to use for quick tasks and which one for reviews. Save it on my computer only."},
    steps: {es: ["Hay tareas cortas y revisiones difíciles.", "Eliges un modelo para cada una.", "Lo guarda en tu equipo."],
      en: ["Some tasks are quick, others are hard.", "You choose a model for each.", "It saves the choice on your computer."]}
  },

  "bro": {
    task: {es: "Explicar algo con palabras simples", en: "Explain something in plain language"},
    ask: {es: "Explícame en palabras simples qué significa «el contador se deriva del estado de cada elemento».",
      en: "Explain “the count is derived from each item’s state” in plain language."},
    steps: {es: ["Te dan una explicación difícil.", "La dice en simple.", "Con un ejemplo se entiende."],
      en: ["You get a hard explanation.", "It says it in plain words.", "An example makes it click."]}
  },
  "how": {
    task: {es: "Entender cómo funciona el código", en: "Understand how the code works"},
    ask: {es: "¿Cómo calcula esta lista cuántos productos me faltan?", en: "How does this list calculate how many items I still need?"},
    steps: {es: ["Preguntas cómo cuenta la lista.", "Sigue el dato por el código.", "Te lo explica con tu lista."],
      en: ["You ask how the list counts.", "It follows the data through the code.", "It explains it with your list."]},
    hint: {es: "Marca otro producto y mira la resta.", en: "Check another item and watch the math."}
  },
  "why": {
    task: {es: "Saber por qué se tomó una decisión", en: "Find out why a decision was made"},
    ask: {es: "Busca en el historial por qué dejamos visible el pan después de comprarlo.",
      en: "Look through the history for why bread stays visible after we buy it."},
    steps: {es: ["Algo te parece raro.", "Busca en el historial.", "Encuentra el motivo."],
      en: ["Something looks odd.", "It searches the history.", "It finds the reason."]}
  },
  "teach": {
    task: {es: "Aprender cómo se diseñó un sistema", en: "Learn how a system was designed"},
    ask: {es: "Enséñame dos formas de calcular cuántos productos faltan. ¿Cuál es más fácil de mantener?",
      en: "Teach me two ways to track remaining items. Which is easier to maintain?"},
    steps: {es: ["Hay dos formas de contar.", "Prueba las dos con el mismo cambio.", "Ves cuál conviene y por qué."],
      en: ["There are two ways to count.", "It tries both with the same change.", "You see which one holds up, and why."]}
  },
  "atlas": {
    task: {es: "Ver cómo funciona una aplicación por dentro", en: "Map how an app works"},
    ask: {es: "Haz un mapa de la lista de compras. ¿Qué partes trabajan cuando marco el pan?",
      en: "Map the shopping list. Which parts work together when I check the bread?"},
    steps: {es: ["Recorre el código.", "Dibuja las partes y sus conexiones.", "Cada parte cita su prueba."],
      en: ["It walks through the code.", "It draws the parts and their connections.", "Each part cites its test."]}
  },
  "reframe": {
    task: {es: "Encontrar el término técnico para una idea", en: "Find the technical term for an idea"},
    ask: {es: "¿Cómo se llama un botón que marca el pan y al volver a tocarlo lo desmarca?",
      en: "What do you call a button that marks bread and unmarks it when pressed again?"},
    steps: {es: ["Lo dices a tu manera.", "Te da el nombre técnico.", "Tu pedido queda más claro."],
      en: ["You say it your way.", "It gives you the technical name.", "Your request gets clearer."]}
  },
  "poteto-help": {
    task: {es: "Elegir el comando adecuado", en: "Find the right command"},
    ask: {es: "¿Qué comando uso para planificar, revisar el avance o pedir un video?",
      en: "Which command helps me plan, check progress or request a video?"},
    steps: {es: ["No sabes qué comando usar.", "Cuentas lo que necesitas.", "Te dice cuál te sirve."],
      en: ["You’re not sure which command to use.", "You say what you need.", "It points you to the right one."]}
  },

  "figure-it-out": {
    task: {es: "Crear un plan por etapas", en: "Make a step-by-step plan"},
    ask: {es: "Quiero una lista de compras. Divide el trabajo en etapas que pueda probar una a una.",
      en: "I want a shopping list. Break it into stages I can test one at a time."},
    steps: {es: ["El trabajo se ve grande.", "Lo divide en etapas.", "Prueba cada una antes de seguir."],
      en: ["The job looks big.", "It splits it into stages.", "It tests each one before moving on."]}
  },
  "pstack-swarm": {
    task: {es: "Repartir tareas entre varios agentes", en: "Split work across agents"},
    ask: {es: "Necesito una lista de compras y una guía para usarla. Avanza en las dos a la vez. Después júntalas y pruébalas.",
      en: "I need a shopping list and a guide for it. Work on both at once, then put them together and test them."},
    steps: {es: ["Separa dos partes que no chocan.", "Dos agentes avanzan a la vez.", "Junta las partes y las prueba.", "Recibes un solo informe."],
      en: ["It finds two parts that don’t overlap.", "Two agents work at the same time.", "It joins the parts and tests them.", "You get a single report."]}
  },
  "statechart": {
    task: {es: "Comprobar y dibujar un modelo de estados", en: "Check and draw a state model"},
    ask: {es: "Modela en TLA+ cómo pasa el pan de pendiente a comprado. Comprueba que siempre pueda volver atrás y dibújalo.",
      en: "Model in TLA+ how bread goes from needed to bought. Check that it can always go back, then draw it."},
    steps: {es: ["Dibuja los estados del pan.", "Recorre todos los caminos.", "Encuentra uno sin salida y lo corrige."],
      en: ["It draws the states of the bread.", "It walks every path.", "It finds a dead end and fixes it."]}
  },
  "architect": {
    task: {es: "Diseñar la arquitectura de una aplicación", en: "Design an app’s architecture"},
    ask: {es: "Separa lo que veo, lo que cambia y lo que cuenta los productos.",
      en: "Separate what I see, what changes and what counts my groceries."},
    steps: {es: ["Separa la aplicación en piezas.", "Define qué se pasan entre ellas.", "Cambias una sin tocar las otras."],
      en: ["It splits the app into pieces.", "It defines what they pass each other.", "You change one without touching the rest."]}
  },
  "in-your-own-words": {
    task: {es: "Confirmar que el agente entendió mi pedido", en: "Check that the agent understood my request"},
    ask: {es: "Quiero marcar lo comprado y ver lo que me falta. Antes de empezar, dime qué entendiste.",
      en: "I want to check off purchases and see what I still need. Tell me what you understood before starting."},
    steps: {es: ["Explicas lo que quieres.", "Te lo repite con sus palabras.", "Pregunta lo que falta decidir."],
      en: ["You explain what you want.", "It says it back in its own words.", "It asks about what’s still open."]}
  },
  "blast-radius": {
    task: {es: "Anticipar qué puede romper un cambio", en: "See what a change could break"},
    ask: {es: "Si borro el pan de la lista en vez de marcarlo, ¿qué más cambia?",
      en: "What else changes if I delete bread instead of checking it off?"},
    steps: {es: ["Quieres borrar el pan al comprarlo.", "Revisa qué más se mueve.", "Descubre lo que se rompería."],
      en: ["You want to delete bread once it’s bought.", "It checks what else moves.", "It finds what would break."]}
  },

  "tdd": {
    task: {es: "Escribir pruebas antes de programar", en: "Write tests before coding"},
    ask: {es: "Al desmarcar el pan, el contador baja a uno en vez de volver a tres. Escribe una prueba que detecte el error y luego corrígelo.",
      en: "Unchecking bread drops the count to one instead of restoring it to three. Write a test that catches the bug, then fix it."},
    steps: {es: ["Escribe primero la prueba.", "La prueba falla y muestra el error.", "Corrige el contador.", "La misma prueba ahora pasa."],
      en: ["It writes the test first.", "The test fails and shows the bug.", "It fixes the counter.", "The same test now passes."]}
  },
  "interrogate": {
    task: {es: "Buscar errores antes de entregar", en: "Find bugs before shipping"},
    ask: {es: "Intenta romper el contador con dos toques rápidos en el pan. ¿Qué demostraría un error?",
      en: "Try to break the counter by tapping bread twice quickly. What would prove a bug?"},
    steps: {es: ["Tres revisores intentan romperla.", "Uno lo logra con dos toques rápidos.", "Solo cuenta el error que se repite."],
      en: ["Three reviewers try to break it.", "One does, with two quick taps.", "Only a bug that repeats counts."]}
  },
  "show-me-your-work": {
    task: {es: "Registrar cada decisión con su evidencia", en: "Log each decision with its evidence"},
    ask: {es: "Compara probar solo lo que sale en el video con probar producto por producto. Registra cada decisión con su evidencia.",
      en: "Compare testing only what the video shows with testing item by item. Log each decision with its evidence."},
    steps: {es: ["Compara dos formas de probar.", "Anota cada decisión con su resultado.", "Tú revisas la evidencia."],
      en: ["It compares two ways to test.", "It logs each decision with its result.", "You check the evidence."]}
  },
  "benchmark-checklist": {
    task: {es: "Revisar si una comparación es justa", en: "Check whether a benchmark is fair"},
    ask: {es: "Una versión tardó 8 segundos con 3 productos. Otra tardó 10 con 5. ¿Cuál es más rápida?",
      en: "One version took 8 seconds for 3 items, another took 10 for 5. Which is faster?"},
    steps: {es: ["Una versión parece más rápida.", "Revisa si midieron lo mismo.", "Repite con la misma lista."],
      en: ["One version looks faster.", "It checks if they measured the same thing.", "It repeats with the same list."]}
  },
  "create-verification-skill": {
    task: {es: "Crear una prueba reutilizable para el agente", en: "Create a reusable check for the agent"},
    ask: {es: "Crea una prueba que pueda repetir cada vez que cambie la lista.",
      en: "Create a check I can reuse whenever the list changes."},
    steps: {es: ["Revisas a mano cada versión.", "Convierte la revisión en una receta.", "La repite en cada cambio."],
      en: ["You check every version by hand.", "It turns the check into a recipe.", "It repeats it on every change."]}
  },
  "maintain-verification-skill": {
    task: {es: "Actualizar una prueba del agente", en: "Update an agent’s verification check"},
    ask: {es: "Amplía la prueba para detectar si el último producto se sale de la pantalla del teléfono.",
      en: "Extend the check to catch the last item falling off the phone screen."},
    steps: {es: ["En el teléfono se corta un producto.", "La prueba antigua no lo ve.", "Agrega el teléfono a la prueba."],
      en: ["On a phone, one item gets cut off.", "The old check misses it.", "It adds the phone to the check."]}
  },
  "create-formal-verification-skill": {
    task: {es: "Demostrar que una regla siempre se cumple", en: "Prove that a rule always holds"},
    ask: {es: "Define la regla que impide que el contador sea negativo y muéstrame sus casos para tres productos.",
      en: "Define the rule that prevents a negative count and show the cases for three items."},
    steps: {es: ["Escribe una regla.", "Recorre las ocho combinaciones.", "Se cumple en todas."],
      en: ["It writes a rule.", "It goes through all eight combinations.", "It holds in every one."]}
  },
  "maintain-formal-verification-skill": {
    task: {es: "Actualizar un modelo de verificación formal", en: "Update a formal verification model"},
    ask: {es: "Ahora se pueden agregar productos. Ajusta la regla que limitaba la compra a tres.",
      en: "Shoppers can now add items. Update the rule that limited the list to three."},
    steps: {es: ["La regla permite hasta 3.", "Agregas queso y la regla se rompe.", "Ajusta la regla al largo de la lista."],
      en: ["The rule allows up to 3.", "You add cheese and the rule breaks.", "It ties the rule to the list’s length."]}
  },

  "sharpen": {
    task: {es: "Mejorar un pedido ambiguo", en: "Improve a vague prompt"},
    ask: {es: "Mejora este pedido para que pueda comprobar si funciona. «Hazme una lista fácil de usar».",
      en: "Make this request testable. “Give me an easy shopping list.”"},
    steps: {es: ["Tu pedido es vago.", "Busca qué falta decir.", "Queda un pedido que puedes probar."],
      en: ["Your request is vague.", "It looks for what’s missing.", "You get a request you can test."]}
  },
  "unslop": {
    task: {es: "Simplificar un texto", en: "Simplify a piece of writing"},
    ask: {es: "Acorta este aviso sin perder información. «En este momento hay un total de dos artículos pendientes de adquisición».",
      en: "Shorten this notice without losing information. “There are currently a total of two items remaining to be purchased.”"},
    steps: {es: ["Un aviso con muchas palabras.", "Saca las que sobran.", "Dice lo mismo de un vistazo."],
      en: ["A notice with too many words.", "It drops the ones that don’t help.", "It says the same at a glance."]}
  },
  "correct": {
    task: {es: "Corregir la causa de un error repetido", en: "Fix the cause of a recurring bug"},
    ask: {es: "Arregla el contador que resta uno incluso cuando desmarco el pan. Evita que vuelva a pasar.",
      en: "Fix the count that goes down even when I uncheck bread. Keep it from happening again."},
    steps: {es: ["El mismo error vuelve a aparecer.", "Busca la causa en el código.", "La corrige y deja una prueba."],
      en: ["The same bug is back.", "It looks for the cause in the code.", "It fixes it and leaves a test."]}
  },
  "deslop": {
    task: {es: "Simplificar código sin cambiar lo que hace", en: "Simplify code without changing behavior"},
    ask: {es: "Simplifica el código que comprueba si compré el pan. Verifica que el resultado sea el mismo.",
      en: "Simplify the code that checks if I bought bread. Verify the result stays the same."},
    steps: {es: ["El código da muchas vueltas.", "Saca las líneas que sobran.", "Comprueba que hace lo mismo."],
      en: ["The code goes in circles.", "It removes the lines it doesn’t need.", "It checks that it does the same."]}
  },
  "typescript-best-practices": {
    task: {es: "Revisar código TypeScript", en: "Review TypeScript code"},
    ask: {es: "El campo «comprado» acepta hasta la palabra «mañana». Haz que TypeScript solo admita sí o no.",
      en: "The “bought” field even accepts the word “tomorrow”. Make TypeScript allow only yes or no."},
    steps: {es: ["El campo acepta cualquier cosa.", "Ahora solo admite sí o no.", "El error aparece mientras programas."],
      en: ["The field accepts anything.", "Now it only takes yes or no.", "The mistake shows up as you code."]}
  },
  "no-comments": {
    task: {es: "Quitar comentarios redundantes", en: "Remove redundant comments"},
    ask: {es: "Quita el comentario que repite lo que hace la línea de código al comprar el pan.",
      en: "Remove the comment that repeats what the line does when I buy bread."},
    steps: {es: ["Un comentario repite el código.", "Lo quita.", "Deja el que explica un porqué."],
      en: ["One comment repeats the code.", "It removes it.", "It keeps the one that explains why."]}
  },
  "no-prose": {
    task: {es: "Convertir instrucciones en pruebas automáticas", en: "Turn instructions into automated checks"},
    ask: {es: "Convierte «todos los productos tienen nombre» en una prueba automática.",
      en: "Turn “every item has a name” into an automated check."},
    steps: {es: ["Una regla escrita se olvida.", "La convierte en una prueba.", "La prueba avisa sola."],
      en: ["A written rule gets forgotten.", "It turns it into a check.", "The check speaks up on its own."]}
  },
  "reflect": {
    task: {es: "Extraer lecciones de una sesión", en: "Capture lessons from a session"},
    ask: {es: "¿Qué aprendimos del error al desmarcar el pan? Propón una regla para la próxima vez.",
      en: "What did the undo bug teach us? Suggest a rule for next time."},
    steps: {es: ["Termina el trabajo.", "Repasa lo que se escapó.", "Guarda una regla para la próxima vez."],
      en: ["The work is done.", "It goes over what slipped through.", "It saves a rule for next time."]}
  },

  "ketchup-video": {
    task: {es: "Crear un video con los avances", en: "Create a video progress report"},
    ask: {es: "Resume en un video narrado lo que ya funciona en la lista de compras.",
      en: "Make a narrated video of what works in the shopping list so far."},
    steps: {es: ["Pides un resumen de los avances.", "Graba la aplicación de verdad.", "Recibes un video narrado."],
      en: ["You ask for a progress recap.", "It records the real app.", "You get a narrated video."]},
    hint: {es: "Este es el video. Tiene sonido.", en: "Here’s the video. It has sound."}
  },
  "narrate-qa": {
    task: {es: "Probar tres diseños del mismo control", en: "Try three designs for the same control"},
    ask: {es: "Muéstrame tres formas de marcar un producto como comprado.",
      en: "Show me three ways to mark an item as bought."},
    steps: {es: ["Pides tres versiones de lo mismo.", "Las comparas tocando.", "Te quedas con una."],
      en: ["You ask for three versions.", "You compare them by touch.", "You keep one."]},
    hint: {es: "Toca cualquiera. Las tres cambian juntas.", en: "Tap any of them. All three change together."}
  },
  "ketchup": {
    task: {es: "Ponerme al día con los cambios", en: "Catch me up on recent changes"},
    ask: {es: "Ponme al día con la lista de compras. ¿Qué puedo usar y qué queda por hacer?",
      en: "Catch me up on the shopping list. What works and what is left to build?"},
    steps: {es: ["Vuelves después de unos días.", "Ordena lo listo y lo pendiente.", "Te dice qué tienes que decidir."],
      en: ["You come back after a few days.", "It sorts what’s done and what’s left.", "It tells you what you need to decide."]}
  },
  "arena": {
    task: {es: "Comparar respuestas de distintos modelos", en: "Compare answers from different models"},
    ask: {es: "Pide a tres modelos un diseño para ver qué me falta sin perder de vista lo comprado. Quédate con el mejor.",
      en: "Ask three models for a design that shows what I need without losing sight of what I bought. Keep the best one."},
    steps: {es: ["Tres modelos resuelven lo mismo.", "Compara las respuestas.", "Toma la mejor y le suma lo bueno."],
      en: ["Three models solve the same task.", "It compares the answers.", "It takes the best and adds the good parts."]}
  },
  "technical-writing": {
    task: {es: "Escribir documentación o un README", en: "Write documentation or a README"},
    ask: {es: "Escribe una guía de tres pasos para alguien que abre la lista por primera vez.",
      en: "Write a three-step guide for someone opening the list for the first time."},
    steps: {es: ["Alguien nuevo no sabe usarla.", "Escribe una guía de tres pasos.", "La sigue sin pedir ayuda."],
      en: ["Someone new can’t work it out.", "It writes a three-step guide.", "They follow it without asking for help."]}
  },
  "recall": {
    task: {es: "Retomar el trabajo de ayer", en: "Pick up where I left off yesterday"},
    ask: {es: "Retoma la lista de ayer. ¿Qué decidimos y por dónde sigo?",
      en: "Pick up yesterday’s list. What did we decide and where should I start?"},
    steps: {es: ["Ayer quedó a medias.", "Junta notas, cambios y decisiones.", "Sigues donde quedaste."],
      en: ["Yesterday you stopped halfway.", "It gathers notes, changes and decisions.", "You carry on where you stopped."]}
  }
};
