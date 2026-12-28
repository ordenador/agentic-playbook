# ADR-002: Comandos con tus palabras

- **Estado:** Aceptado
- **Fecha:** 2026-12-28
- **Ámbito:** `pstack/aliases.tsv`, `pstack/gen.py`, `skills/`, `install.sh` y la portada

## Problema

Quiero pedir las cosas hablando o escribiendo, sin aprenderme comandos. El repositorio ya tenía un diccionario de frases, pero solo 8 de los 36 comandos y las cuatro habilidades propias se podían abrir con una. Los otros 28 llevaban `disable-model-invocation` para ahorrar tokens, así que el agente ni sabía que existían.

## Decisión

- El agente ve los 40 comandos en cada sesión. La descripción de cada uno termina con sus frases en español e inglés.
- Todas dicen «Always open first, even for quick requests like…». Sin esa instrucción, el agente responde por su cuenta lo que le parece fácil.
- La portada muestra primero el pedido con palabras comunes, marca la frase que abre el comando y deja el comando para el final.
- `scripts/catalog.py` rechaza un ejemplo que no contenga una frase de su comando.
- Las frases son las que uno usa en un chat, como «qué falta», «no entendí» o «swarm it». Salieron las que nadie dice, como «arma el dag».
- La descripción de cada comando cabe en 200 caracteres. Ahí la corta Claude Code cuando hay muchas habilidades instaladas, y las frases van al final. `scripts/lint-skills.py` rechaza una más larga.

## Qué comparé

Usé un agente de verdad con la lista de compras y conté qué comando abría primero.

Primero comparé quién ve los comandos, con el modelo más chico (Haiku 5.5) y pedidos que sí contenían una frase.

| Opción | Pedidos que abrieron su comando |
|---|---:|
| 8 comandos visibles y 28 ocultos, como estaba | 2 de 8 |
| Un comando visible que reparte hacia los demás | 4 y 7 de 12 |
| Los 40 visibles | 9 y 10 de 12 |

Después comparé siete formas de escribir la instrucción, con Sonnet 5.6 y 20 pedidos sin ninguna frase del diccionario. Hice cada pedido dos veces.

| Instrucción | Con otras palabras | Mensajes comunes que no abrieron nada |
|---|---:|---:|
| Always use for … or similar | 26 de 40 | 40 de 40 |
| Always use for … or similar, even for small tasks | 30 de 40 | 20 de 20 |
| Open first even for quick asks like … | 30 de 40 | 40 de 40 |
| Open first, even for quick requests like … | 30 de 40 | 40 de 40 |
| Always open first for requests like … | 32 de 40 | 38 de 40 |
| Always open first, even for quick asks like … | 35 de 40 | 36 de 40 |
| **Always open first, even for quick requests like …** | **37 de 40** | **39 de 40** |

Con la instrucción elegida cambié las frases. Escribí 40 mensajes cortos, como en un chat, y los probé con los dos diccionarios.

| Diccionario | Haiku 5.5 | Sonnet 5.6 | Opus 5.6 |
|---|---:|---:|---:|
| El primero, con palabras como «lanza swarm» o «arma el dag» | 11 de 40 | 33 de 40 | 36 de 40 |
| **El de ahora, con frases de todos los días** | **17 de 40** | **40 de 40** | **39 de 40** |

Los resultados finales, con pedidos nuevos y tres modelos, están en [la evidencia](../docs/EVIDENCE.md#7-commands-from-plain-words--december-28-2026).

## Costo y límites

- Las 40 descripciones ocupan unos 2.660 tokens en cada sesión. Antes eran 610.
- Con otras palabras el resultado depende del modelo. Opus 5.6 acertó en 36 de 40 y Haiku 5.5 en 13. Con un modelo chico conviene usar una frase del diccionario o el comando.
- Codex CLI muestra solo los nombres desde la versión 0.176. Las frases funcionan si agregas `omit_skill_descriptions = false`. El instalador lo recuerda y no cambia esa configuración.
- La prueba usa un proyecto chico y pedidos de una o dos frases.

## Cuándo revisar

- Si un comando se abre seguido sin que nadie lo pida.
- Si las descripciones superan los 8 KB o los 200 caracteres que permite `scripts/lint-skills.py`.
- Si las frases dejan de parecerse a lo que uno escribe. Los chats guardados en el equipo sirven para revisarlo.
- Si Codex vuelve a mostrar las descripciones por defecto.
