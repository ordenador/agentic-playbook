// What each command is for: how to ask for it in plain words, the same request after the command, the captions of its scene
// and, when the scene can be used, a hint. A few also say how they sound in a chat, the brief that turns into and its toy.
// The plain words always include a phrase of data/commands.js.
// All of them are about the same shopping list. The drawings live in scenes.js.
const examples = {
  "poteto-mode": {
    task: {es: "Encargarle todo a un agente", en: "Hand everything to one agent"},
    say: {es: "Hazme una lista con pan, leche y manzanas que cuente lo que falta. Encárgate de todo y entrégala probada.",
      en: "Build me a list with bread, milk and apples that counts what’s left. Work on your own and hand it over tested."},
    ask: {es: "Hazme una lista con pan, leche y manzanas que cuente lo que falta. Entrégala probada.",
      en: "Build me a list with bread, milk and apples that counts what’s left. Hand it over tested."},
    chat: {es: "hazlo tú hasta que quede listo", en: "just do it, keep going until it works"},
    brief: {es: "Repite el objetivo y busca el cambio más chico que lo cumple. Haz un plan, constrúyelo y pruébalo. Muéstrame la prueba de que funciona.",
      en: "Restate the goal and find the smallest change that meets it. Make a plan, build it and test it. Show me the proof that it works."},
    busy: "cheer flag",
    steps: {es: ["Pides lo que necesitas.", "Hace un plan y lo construye.", "Lo prueba antes de entregarlo.", "Queda lista para usar."],
      en: ["You say what you need.", "It makes a plan and builds it.", "It tests it before handing it over.", "It’s ready to use."]},
    hint: {es: "Te toca. Marca el pan.", en: "Your turn. Check the bread."}
  },
  "make-bot-ui": {
    task: {es: "Crear un panel de botones para un bot", en: "Build a button panel for a bot"},
    say: {es: "Quiero un panel de botones para avisarle al bot qué falta comprar. Muéstrame el mensaje antes de enviarlo.",
      en: "I want a panel of buttons to tell the bot what we still need. Show me the message before it goes out."},
    ask: {es: "Quiero avisarle al bot qué falta comprar. Muéstrame el mensaje antes de enviarlo.",
      en: "I want to tell the bot what we still need. Show me the message before it goes out."},
    steps: {es: ["Pides botones para no escribir.", "Eliges con un toque.", "El panel arma el mensaje para el bot."],
      en: ["You ask for buttons instead of typing.", "You pick with a tap.", "The panel writes the message for the bot."]},
    hint: {es: "Elige otros productos. Esta demo no envía nada.", en: "Pick other items. This demo sends nothing."}
  },
  "visual-art-direction": {
    task: {es: "Dar un estilo a una ilustración", en: "Set the style of an illustration"},
    say: {es: "Haz una ilustración de dos ayudantes de madera que revisan una lista de compras. En acuarela y con luz de día.",
      en: "Make an illustration of two wooden helpers checking a shopping list. Watercolor, in daylight."},
    ask: {es: "Dos ayudantes de madera revisan una lista de compras. En acuarela y con luz de día.",
      en: "Two wooden helpers check a shopping list. Watercolor, in daylight."},
    steps: {es: ["Describes la escena.", "Elige técnica, luz y colores.", "Pinta una imagen con ese estilo."],
      en: ["You describe the scene.", "It picks technique, light and colors.", "It paints the picture in that style."]}
  },
  "automate-me": {
    task: {es: "Guardar mis preferencias de trabajo", en: "Save my working preferences"},
    say: {es: "Siempre te pido que pruebes la lista en el teléfono. Guarda mis preferencias para no repetirlo.",
      en: "I always ask you to test the list on a phone. Save my preferences so I don’t have to repeat it."},
    ask: {es: "Siempre te pido que pruebes la lista en el teléfono. No quiero repetirlo.",
      en: "I always ask you to test the list on a phone. I don’t want to repeat it."},
    steps: {es: ["Pides lo mismo una y otra vez.", "Nota la costumbre y propone una regla.", "Tú decides si se guarda.", "La próxima vez ya lo sabe."],
      en: ["You keep asking for the same thing.", "It spots the habit and suggests a rule.", "You decide whether to save it.", "Next time it already knows."]}
  },
  "setup-pstack": {
    task: {es: "Elegir el modelo para cada tipo de tarea", en: "Choose a model for each kind of task"},
    say: {es: "Configura los modelos. Quiero uno rápido para tareas cortas y otro mejor para las revisiones.",
      en: "Set up the models. I want a fast one for quick tasks and a better one for reviews."},
    ask: {es: "Quiero un modelo rápido para tareas cortas y otro mejor para las revisiones.",
      en: "I want a fast model for quick tasks and a better one for reviews."},
    steps: {es: ["Hay tareas cortas y revisiones difíciles.", "Eliges un modelo para cada una.", "Lo guarda en tu equipo."],
      en: ["Some tasks are quick, others are hard.", "You choose a model for each.", "It saves the choice on your computer."]}
  },

  "bro": {
    task: {es: "Explicar algo con palabras simples", en: "Explain something in plain language"},
    say: {es: "¿Qué es eso de que «el contador se deriva del estado de cada elemento»? Dímelo en simple.",
      en: "The docs say “the count is derived from each item’s state”. Tell me that in plain words."},
    ask: {es: "¿Qué es eso de que «el contador se deriva del estado de cada elemento»?",
      en: "What does “the count is derived from each item’s state” mean?"},
    chat: {es: "no entendí, dímelo en simple", en: "that went over my head, say it in plain words"},
    brief: {es: "Repite tu último mensaje sin palabras técnicas. Más corto y más claro, como una persona que le habla a otra.",
      en: "Say your last message again without jargon. Shorter and clearer, like one person talking to another."},
    busy: "talk bulb",
    steps: {es: ["Te dan una explicación difícil.", "La dice en simple.", "Con un ejemplo se entiende."],
      en: ["You get a hard explanation.", "It says it in plain words.", "An example makes it click."]}
  },
  "how": {
    task: {es: "Entender cómo funciona el código", en: "Understand how the code works"},
    say: {es: "Marco el pan y el número de abajo baja solo. ¿Cómo funciona esto?",
      en: "I check the bread and the number below goes down by itself. How does this work?"},
    ask: {es: "Marco el pan y el número de abajo baja solo.",
      en: "I check the bread and the number below goes down by itself."},
    steps: {es: ["Preguntas cómo cuenta la lista.", "Sigue el dato por el código.", "Te lo explica con tu lista."],
      en: ["You ask how the list counts.", "It follows the data through the code.", "It explains it with your list."]},
    hint: {es: "Marca otro producto y mira la resta.", en: "Check another item and watch the math."}
  },
  "why": {
    task: {es: "Saber por qué se tomó una decisión", en: "Find out why a decision was made"},
    say: {es: "El pan sigue en la lista después de comprarlo. ¿Por qué está así?",
      en: "Bread stays on the list after I buy it. Why is it like that?"},
    ask: {es: "El pan sigue en la lista después de comprarlo.",
      en: "Bread stays on the list after I buy it."},
    steps: {es: ["Algo te parece raro.", "Busca en el historial.", "Encuentra el motivo."],
      en: ["Something looks odd.", "It searches the history.", "It finds the reason."]}
  },
  "teach": {
    task: {es: "Aprender cómo se diseñó un sistema", en: "Learn how a system was designed"},
    say: {es: "Explícame cómo funciona el contador y qué otra forma había de hacerlo.",
      en: "Teach me how the counter works and what other way there was to do it."},
    ask: {es: "El contador de la lista y qué otra forma había de hacerlo.",
      en: "The list’s counter, and what other way there was to do it."},
    steps: {es: ["Hay dos formas de contar.", "Prueba las dos con el mismo cambio.", "Ves cuál conviene y por qué."],
      en: ["There are two ways to count.", "It tries both with the same change.", "You see which one holds up, and why."]}
  },
  "atlas": {
    task: {es: "Ver cómo funciona una aplicación por dentro", en: "Map how an app works"},
    say: {es: "Hazme un atlas del producto para ver qué partes trabajan cuando marco el pan.",
      en: "Make me a product atlas, to see which parts work when I check the bread."},
    ask: {es: "¿Qué partes de la lista trabajan cuando marco el pan?",
      en: "Which parts of the list work when I check the bread?"},
    steps: {es: ["Recorre el código.", "Dibuja las partes y sus conexiones.", "Cada parte cita su prueba."],
      en: ["It walks through the code.", "It draws the parts and their connections.", "Each part cites its test."]}
  },
  "reframe": {
    task: {es: "Encontrar el término técnico para una idea", en: "Find the technical term for an idea"},
    say: {es: "Ese botón que se prende y se apaga, ¿cómo se llama en la industria?",
      en: "That button that goes on and off. What does the industry call it?"},
    ask: {es: "Ese botón que se prende y se apaga.",
      en: "That button that goes on and off."},
    steps: {es: ["Lo dices a tu manera.", "Te da el nombre técnico.", "Tu pedido queda más claro."],
      en: ["You say it your way.", "It gives you the technical name.", "Your request gets clearer."]}
  },
  "poteto-help": {
    task: {es: "Elegir el comando adecuado", en: "Find the right command"},
    say: {es: "Quiero pedir un video y no sé cómo. ¿Qué comando uso?",
      en: "I’d like a video and I don’t know how to ask. Which command do I use?"},
    ask: {es: "Quiero pedir un video.",
      en: "I’d like a video."},
    steps: {es: ["No sabes qué comando usar.", "Cuentas lo que necesitas.", "Te dice cuál te sirve."],
      en: ["You’re not sure which command to use.", "You say what you need.", "It points you to the right one."]}
  },

  "figure-it-out": {
    task: {es: "Crear un plan por etapas", en: "Make a step-by-step plan"},
    say: {es: "Quiero una lista de compras. Hazlo por fases, para ir probando cada una.",
      en: "I want a shopping list. Do it in phases, so I can test each one."},
    ask: {es: "Quiero una lista de compras y probar cada etapa.",
      en: "I want a shopping list, and to test each stage."},
    steps: {es: ["El trabajo se ve grande.", "Lo divide en etapas.", "Prueba cada una antes de seguir."],
      en: ["The job looks big.", "It splits it into stages.", "It tests each one before moving on."]}
  },
  "pstack-swarm": {
    task: {es: "Repartir el trabajo entre varios agentes", en: "Split the work between several agents"},
    say: {es: "Necesito la lista de compras y su guía. Reparte el trabajo entre dos agentes y al final júntalo.",
      en: "I need the shopping list and its guide. Split the work between two agents and join it at the end."},
    ask: {es: "La lista de compras y su guía. Al final júntalas.",
      en: "The shopping list and its guide. Join them at the end."},
    steps: {es: ["Separa dos partes que no chocan.", "Dos agentes avanzan a la vez.", "Junta las partes y las prueba.", "Recibes un solo informe."],
      en: ["It finds two parts that don’t overlap.", "Two agents work at the same time.", "It joins the parts and tests them.", "You get a single report."]}
  },
  "statechart": {
    task: {es: "Comprobar y dibujar un modelo de estados", en: "Check and draw a state model"},
    say: {es: "Haz un diagrama de estados del pan, de pendiente a comprado. Revisa que siempre pueda volver atrás.",
      en: "Draw a state diagram of the bread, from needed to bought. Check that it can always go back."},
    ask: {es: "El pan, de pendiente a comprado. Revisa que siempre pueda volver atrás.",
      en: "The bread, from needed to bought. Check that it can always go back."},
    steps: {es: ["Dibuja los estados del pan.", "Recorre todos los caminos.", "Encuentra uno sin salida y lo corrige."],
      en: ["It draws the states of the bread.", "It walks every path.", "It finds a dead end and fixes it."]}
  },
  "architect": {
    task: {es: "Diseñar la arquitectura de una aplicación", en: "Design an app’s architecture"},
    say: {es: "Diseña la arquitectura de la lista. Separa lo que veo, lo que cambia y lo que cuenta.",
      en: "Design the architecture of the list. Separate what I see, what changes and what counts."},
    ask: {es: "Separa lo que veo, lo que cambia y lo que cuenta la lista.",
      en: "Separate what I see, what changes and what counts in the list."},
    steps: {es: ["Separa la aplicación en piezas.", "Define qué se pasan entre ellas.", "Cambias una sin tocar las otras."],
      en: ["It splits the app into pieces.", "It defines what they pass each other.", "You change one without touching the rest."]}
  },
  "in-your-own-words": {
    task: {es: "Confirmar que el agente entendió mi pedido", en: "Check that the agent understood my request"},
    say: {es: "Quiero marcar lo comprado y ver lo que falta. Antes de empezar, dime qué entendiste.",
      en: "I want to check off what I bought and see what’s left. Before you start, tell me what you understood."},
    ask: {es: "Quiero marcar lo comprado y ver lo que falta.",
      en: "I want to check off what I bought and see what’s left."},
    steps: {es: ["Explicas lo que quieres.", "Te lo repite con sus palabras.", "Pregunta lo que falta decidir."],
      en: ["You explain what you want.", "It says it back in its own words.", "It asks about what’s still open."]}
  },
  "blast-radius": {
    task: {es: "Anticipar qué puede romper un cambio", en: "See what a change could break"},
    say: {es: "Quiero borrar el pan al comprarlo, en vez de marcarlo. ¿Qué puede romper esto?",
      en: "I want to delete the bread when I buy it instead of checking it off. What could this break?"},
    ask: {es: "Quiero borrar el pan al comprarlo, en vez de marcarlo.",
      en: "I want to delete the bread when I buy it instead of checking it off."},
    steps: {es: ["Quieres borrar el pan al comprarlo.", "Revisa qué más se mueve.", "Descubre lo que se rompería."],
      en: ["You want to delete bread once it’s bought.", "It checks what else moves.", "It finds what would break."]}
  },

  "tdd": {
    task: {es: "Escribir pruebas antes de programar", en: "Write tests before coding"},
    say: {es: "Al desmarcar el pan, el contador baja en vez de subir. Arréglalo, pero primero la prueba.",
      en: "When I uncheck the bread, the count goes down instead of up. Fix it, but write the test first."},
    ask: {es: "Al desmarcar el pan, el contador baja en vez de subir.",
      en: "When I uncheck the bread, the count goes down instead of up."},
    steps: {es: ["Escribe primero la prueba.", "La prueba falla y muestra el error.", "Corrige el contador.", "La misma prueba ahora pasa."],
      en: ["It writes the test first.", "The test fails and shows the bug.", "It fixes the counter.", "The same test now passes."]}
  },
  "interrogate": {
    task: {es: "Buscar errores antes de entregar", en: "Find bugs before shipping"},
    say: {es: "El contador ya está listo. Intenta romperlo con toques rápidos y muéstrame qué falla.",
      en: "The counter is ready. Try to break it with quick taps and show me what fails."},
    ask: {es: "El contador de la lista, con toques rápidos.",
      en: "The list’s counter, with quick taps."},
    chat: {es: "sé crítico, ¿qué puede fallar?", en: "be critical, what could go wrong?"},
    brief: {es: "Que varios revisores intenten romper este cambio. Una falla solo cuenta si trae la prueba que la muestra. No arregles nada todavía.",
      en: "Have several reviewers try to break this change. A finding only counts if it comes with a run that proves it. Don’t fix anything yet."},
    busy: "look bug",
    steps: {es: ["Tres revisores intentan romperla.", "Uno lo logra con dos toques rápidos.", "Solo cuenta el error que se repite."],
      en: ["Three reviewers try to break it.", "One does, with two quick taps.", "Only a bug that repeats counts."]}
  },
  "show-me-your-work": {
    task: {es: "Registrar cada decisión con su evidencia", en: "Log each decision with its evidence"},
    say: {es: "Prueba la lista producto por producto y deja evidencia de cada decisión.",
      en: "Test the list item by item and leave evidence of each decision."},
    ask: {es: "Prueba la lista producto por producto.",
      en: "Test the list item by item."},
    steps: {es: ["Compara dos formas de probar.", "Anota cada decisión con su resultado.", "Tú revisas la evidencia."],
      en: ["It compares two ways to test.", "It logs each decision with its result.", "You check the evidence."]}
  },
  "benchmark-checklist": {
    task: {es: "Revisar si una comparación es justa", en: "Check whether a benchmark is fair"},
    say: {es: "Una versión tardó 8 segundos con 3 productos y la otra 10 con 5. Audita estos números antes de que elija.",
      en: "One version took 8 seconds for 3 items and the other took 10 for 5. Audit these numbers before I choose."},
    ask: {es: "Una versión tardó 8 segundos con 3 productos y la otra 10 con 5. ¿Cuál elijo?",
      en: "One version took 8 seconds for 3 items and the other took 10 for 5. Which one do I choose?"},
    steps: {es: ["Una versión parece más rápida.", "Revisa si midieron lo mismo.", "Repite con la misma lista."],
      en: ["One version looks faster.", "It checks if they measured the same thing.", "It repeats with the same list."]}
  },
  "create-verification-skill": {
    task: {es: "Crear una prueba reutilizable para el agente", en: "Create a reusable check for the agent"},
    say: {es: "Reviso a mano la lista cada vez que cambia. Crea una prueba repetible que lo haga por mí.",
      en: "I check the list by hand every time it changes. Create a repeatable check that does it for me."},
    ask: {es: "Reviso a mano la lista cada vez que cambia.",
      en: "I check the list by hand every time it changes."},
    steps: {es: ["Revisas a mano cada versión.", "Convierte la revisión en una receta.", "La repite en cada cambio."],
      en: ["You check every version by hand.", "It turns the check into a recipe.", "It repeats it on every change."]}
  },
  "maintain-verification-skill": {
    task: {es: "Actualizar una prueba del agente", en: "Update an agent’s verification check"},
    say: {es: "En el teléfono se corta el último producto y nadie avisó. Actualiza la prueba repetible para que lo vea.",
      en: "On a phone the last item gets cut off and nothing warned us. Update the repeatable check so it sees it."},
    ask: {es: "En el teléfono se corta el último producto y nadie avisó.",
      en: "On a phone the last item gets cut off and nothing warned us."},
    steps: {es: ["En el teléfono se corta un producto.", "La prueba antigua no lo ve.", "Agrega el teléfono a la prueba."],
      en: ["On a phone, one item gets cut off.", "The old check misses it.", "It adds the phone to the check."]}
  },
  "create-formal-verification-skill": {
    task: {es: "Demostrar que una regla siempre se cumple", en: "Prove that a rule always holds"},
    say: {es: "El contador nunca puede ser negativo. Crea una verificación formal que lo demuestre.",
      en: "The count can never be negative. Create a formal verification that proves it."},
    ask: {es: "El contador nunca puede ser negativo.",
      en: "The count can never be negative."},
    steps: {es: ["Escribe una regla.", "Recorre las ocho combinaciones.", "Se cumple en todas."],
      en: ["It writes a rule.", "It goes through all eight combinations.", "It holds in every one."]}
  },
  "maintain-formal-verification-skill": {
    task: {es: "Actualizar un modelo de verificación formal", en: "Update a formal verification model"},
    say: {es: "Ahora se pueden agregar productos. Actualiza la verificación formal, que solo admite tres.",
      en: "Shoppers can now add items. Update the formal verification, which only allows three."},
    ask: {es: "Ahora se pueden agregar productos y la regla solo admite tres.",
      en: "Shoppers can now add items, and the rule only allows three."},
    steps: {es: ["La regla permite hasta 3.", "Agregas queso y la regla se rompe.", "Ajusta la regla al largo de la lista."],
      en: ["The rule allows up to 3.", "You add cheese and the rule breaks.", "It ties the rule to the list’s length."]}
  },

  "sharpen": {
    task: {es: "Mejorar un pedido ambiguo", en: "Improve a vague prompt"},
    say: {es: "Mejora este pedido para que pueda comprobar si funciona. «Hazme una lista fácil de usar».",
      en: "Improve this request so I can check whether it works. “Give me an easy shopping list.”"},
    ask: {es: "«Hazme una lista fácil de usar». Quiero poder comprobar si funciona.",
      en: "“Give me an easy shopping list.” I want to be able to check whether it works."},
    chat: {es: "dame un prompt para hacer una tienda", en: "give me a prompt to build an online shop"},
    brief: {es: "Di qué haría aquí un experto que yo no pedí, de qué partiría y cómo se comprueba el resultado. Reescribe mi pedido con todo eso.",
      en: "Say what an expert would do here that I didn’t ask for, what they’d start from and how to check the result. Rewrite my request with all of that."},
    busy: "write gear",
    steps: {es: ["Tu pedido es vago.", "Busca qué falta decir.", "Queda un pedido que puedes probar."],
      en: ["Your request is vague.", "It looks for what’s missing.", "You get a request you can test."]}
  },
  "unslop": {
    task: {es: "Simplificar un texto", en: "Simplify a piece of writing"},
    say: {es: "Pule este texto. «En este momento hay un total de dos artículos pendientes de adquisición».",
      en: "Polish this text. “There are currently a total of two items remaining to be purchased.”"},
    ask: {es: "«En este momento hay un total de dos artículos pendientes de adquisición».",
      en: "“There are currently a total of two items remaining to be purchased.”"},
    steps: {es: ["Un aviso con muchas palabras.", "Saca las que sobran.", "Dice lo mismo de un vistazo."],
      en: ["A notice with too many words.", "It drops the ones that don’t help.", "It says the same at a glance."]}
  },
  "correct": {
    task: {es: "Corregir la causa de un error repetido", en: "Fix the cause of a recurring bug"},
    say: {es: "El contador volvió a restar cuando desmarco el pan. Corrígelo de raíz.",
      en: "The count went down again when I unchecked the bread. Fix the root cause."},
    ask: {es: "El contador volvió a restar cuando desmarco el pan.",
      en: "The count went down again when I unchecked the bread."},
    steps: {es: ["El mismo error vuelve a aparecer.", "Busca la causa en el código.", "La corrige y deja una prueba."],
      en: ["The same bug is back.", "It looks for the cause in the code.", "It fixes it and leaves a test."]}
  },
  "deslop": {
    task: {es: "Simplificar código sin cambiar lo que hace", en: "Simplify code without changing behavior"},
    say: {es: "Simplifica este código, que solo revisa si compré el pan. Tiene que seguir haciendo lo mismo.",
      en: "Simplify this code, which only checks if I bought bread. It has to keep doing the same."},
    ask: {es: "El código que revisa si compré el pan, sin cambiar lo que hace.",
      en: "The code that checks if I bought bread, without changing what it does."},
    steps: {es: ["El código da muchas vueltas.", "Saca las líneas que sobran.", "Comprueba que hace lo mismo."],
      en: ["The code goes in circles.", "It removes the lines it doesn’t need.", "It checks that it does the same."]}
  },
  "typescript-best-practices": {
    task: {es: "Revisar código TypeScript", en: "Review TypeScript code"},
    say: {es: "Revisa este TypeScript. El campo «comprado» acepta hasta la palabra «mañana».",
      en: "Review this TypeScript. The “bought” field even accepts the word “tomorrow”."},
    ask: {es: "El campo «comprado» acepta hasta la palabra «mañana».",
      en: "The “bought” field even accepts the word “tomorrow”."},
    steps: {es: ["El campo acepta cualquier cosa.", "Ahora solo admite sí o no.", "El error aparece mientras programas."],
      en: ["The field accepts anything.", "Now it only takes yes or no.", "The mistake shows up as you code."]}
  },
  "no-comments": {
    task: {es: "Quitar comentarios redundantes", en: "Remove redundant comments"},
    say: {es: "Quita los comentarios que repiten lo que ya dice el código. Deja los que explican un porqué.",
      en: "Remove the comments that repeat what the code already says. Keep the ones that explain why."},
    ask: {es: "Los que repiten lo que ya dice el código. Deja los que explican un porqué.",
      en: "The ones that repeat what the code already says. Keep the ones that explain why."},
    steps: {es: ["Un comentario repite el código.", "Lo quita.", "Deja el que explica un porqué."],
      en: ["One comment repeats the code.", "It removes it.", "It keeps the one that explains why."]}
  },
  "no-prose": {
    task: {es: "Convertir instrucciones en pruebas automáticas", en: "Turn instructions into automated checks"},
    say: {es: "Siempre olvidamos que todos los productos llevan nombre. Convierte la regla en una prueba.",
      en: "We always forget that every item needs a name. Turn the rule into a check."},
    ask: {es: "Siempre olvidamos que todos los productos llevan nombre.",
      en: "We always forget that every item needs a name."},
    steps: {es: ["Una regla escrita se olvida.", "La convierte en una prueba.", "La prueba avisa sola."],
      en: ["A written rule gets forgotten.", "It turns it into a check.", "The check speaks up on its own."]}
  },
  "reflect": {
    task: {es: "Extraer lecciones de una sesión", en: "Capture lessons from a session"},
    say: {es: "Casi se nos pasa el error al desmarcar el pan. ¿Qué aprendimos? Propón una regla.",
      en: "We almost missed the bug when unchecking the bread. What did we learn? Suggest a rule."},
    ask: {es: "Casi se nos pasa el error al desmarcar el pan.",
      en: "We almost missed the bug when unchecking the bread."},
    steps: {es: ["Termina el trabajo.", "Repasa lo que se escapó.", "Guarda una regla para la próxima vez."],
      en: ["The work is done.", "It goes over what slipped through.", "It saves a rule for next time."]}
  },

  "ketchup-video": {
    task: {es: "Crear un video con los avances", en: "Create a video progress report"},
    say: {es: "Hazme un resumen en video de lo que ya funciona en la lista de compras.",
      en: "Make me a video recap of what already works in the shopping list."},
    ask: {es: "Lo que ya funciona en la lista de compras.",
      en: "What already works in the shopping list."},
    steps: {es: ["Pides un video con los avances.", "Graba la aplicación de verdad.", "Recibes el video narrado."],
      en: ["You ask for a progress video.", "It records the real app.", "You get the video, narrated."]},
    hint: {es: "Este es el video. Puedes verlo con sonido o en pantalla completa.", en: "This is the video. You can watch it with sound or full screen."}
  },
  "narrate-qa": {
    task: {es: "Probar tres diseños del mismo control", en: "Try three designs for the same control"},
    say: {es: "Muéstrame variantes del botón para marcar lo comprado. Con tres me basta.",
      en: "Show me variants of the button that marks what I bought. Three are enough."},
    ask: {es: "Tres variantes del botón para marcar lo comprado.",
      en: "Three variants of the button that marks what I bought."},
    steps: {es: ["Pides tres versiones de lo mismo.", "Las comparas tocando.", "Te quedas con una."],
      en: ["You ask for three versions.", "You compare them by touch.", "You keep one."]},
    hint: {es: "Toca cualquiera. Las tres cambian juntas.", en: "Tap any of them. All three change together."}
  },
  "ketchup": {
    task: {es: "Ponerme al día con los cambios", en: "Catch me up on recent changes"},
    say: {es: "Ponme al día con la lista de compras. ¿Qué puedo usar y qué falta?",
      en: "Catch me up on the shopping list. What can I use and what’s missing?"},
    ask: {es: "¿Qué puedo usar de la lista de compras y qué falta?",
      en: "What can I use in the shopping list and what’s missing?"},
    chat: {es: "ya volví, ¿qué falta?", en: "i’m back, what is left?"},
    brief: {es: "Cuéntame qué cambió desde mi último mensaje y qué decisiones me esperan. Palabras simples y frases cortas. Solo mira, no cambies nada.",
      en: "Tell me what changed since my last message and which decisions are waiting for me. Plain words, short sentences. Only look, don’t change anything."},
    busy: "cheer ok",
    steps: {es: ["Vuelves después de unos días.", "Ordena lo listo y lo pendiente.", "Te dice qué tienes que decidir."],
      en: ["You come back after a few days.", "It sorts what’s done and what’s left.", "It tells you what you need to decide."]}
  },
  "arena": {
    task: {es: "Comparar respuestas de distintos modelos", en: "Compare answers from different models"},
    say: {es: "Que compitan modelos distintos por el mejor diseño de la lista. Quédate con el que gane.",
      en: "Have different models compete for the best design of the list. Keep the winner."},
    ask: {es: "El mejor diseño de la lista. Quédate con el que gane.",
      en: "The best design of the list. Keep the winner."},
    steps: {es: ["Tres modelos resuelven lo mismo.", "Compara las respuestas.", "Toma la mejor y le suma lo bueno."],
      en: ["Three models solve the same task.", "It compares the answers.", "It takes the best and adds the good parts."]}
  },
  "technical-writing": {
    task: {es: "Escribir documentación o un README", en: "Write documentation or a README"},
    say: {es: "Escribe la documentación para alguien que abre la lista por primera vez. Bastan tres pasos.",
      en: "Write the documentation for someone opening the list for the first time. Three steps are enough."},
    ask: {es: "Una guía de tres pasos para alguien que abre la lista por primera vez.",
      en: "A three-step guide for someone opening the list for the first time."},
    steps: {es: ["Alguien nuevo no sabe usarla.", "Escribe una guía de tres pasos.", "La sigue sin pedir ayuda."],
      en: ["Someone new can’t work it out.", "It writes a three-step guide.", "They follow it without asking for help."]}
  },
  "recall": {
    task: {es: "Retomar el trabajo de ayer", en: "Pick up where I left off yesterday"},
    say: {es: "¿En qué quedamos con la lista de compras? Quiero seguir desde ahí.",
      en: "Where did we leave off with the shopping list? I want to pick up from there."},
    ask: {es: "Quiero seguir con la lista de compras.",
      en: "I want to pick up the shopping list."},
    chat: {es: "¿en qué quedamos ayer?", en: "where did we leave off yesterday?"},
    brief: {es: "Busca en los chats y en los cambios de los últimos siete días. Resume cómo quedó, qué se decidió y qué sigue. Di de dónde lo sacaste.",
      en: "Look through the chats and changes of the last seven days. Sum up where things stand, what was decided and what comes next. Say where you found it."},
    busy: "carry books",
    steps: {es: ["Ayer quedó a medias.", "Junta notas, cambios y decisiones.", "Sigues donde quedaste."],
      en: ["Yesterday you stopped halfway.", "It gathers notes, changes and decisions.", "You carry on where you stopped."]}
  }
};
