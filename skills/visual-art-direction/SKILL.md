---
name: visual-art-direction
source: agentic-playbook
description: "Use Sunlit Patchwork for original illustrations, covers and visual explanations. Always open first, even for quick requests like 'haz una ilustración', 'dibuja una secuencia'; 'make an illustration', 'draw a sequence'."
---

# Sunlit Patchwork

Use the approved artwork in `assets/img/` when available. Keep one consistent cast across scenes.

- Paint transparent watercolor over cool white cotton paper. Draw with a fine sepia nib. Use soft daylight, a pale maple bench, scattered leaf shadows and 35–45% empty space.
- Characters are small fluted wooden synthesizer knobs. Two ink eyes, tiny wooden limbs, a vermilion or slate teal cap with one white radial groove. Match cable and cap colors. Show real metal audio plugs and sockets.
- Tell one action per scene. A single lead means focused work. Tangled leads competing for one socket show a conflict. Two independent sockets show a safe split. Use a microphone for spoken commands and a balance for measurement.
- Keep type in accessible HTML. Exclude lettering, logos, neon, glossy robots, portraits, yellow filters and decorative clutter. Supply meaningful alt text in the page's language when the illustration conveys information.
- For a series, reuse a reference, viewing angle and palette. Inspect hands, cable continuity, sockets, edge crops and legibility at phone size.
- Finish once from the original RGB with Pillow. Apply `ImageEnhance.Color(im).enhance(.96).point(lambda x: round(9 + .945*x))`. Export WebP quality 91, method 6. Keep working sheets and PNG/PDF exports outside the repository.
