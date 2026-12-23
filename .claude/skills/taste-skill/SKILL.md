---
name: taste-skill
description: Criterios visuales de este sitio (tipografía, espaciado, color, jerarquía). Úsala al crear o cambiar el aspecto de una sección o al revisar si un diseño resulta genérico.
---

# taste-skill / design-taste-frontend

> Adaptación del repositorio oficial: https://github.com/Leonxlnx/taste-skill (MIT)

## Propósito
Evitar que el agente genere frontends genéricos ("AI slop"). Para una hoja de vida personal, se busca un diseño limpio, profesional y con buena jerarquía visual.

## Reglas de diseño
Si una skill contradice `docs/diseno.md`, manda `docs/diseno.md`.

1. **Tipografía:** usa solo las tres familias del sitio, cada una en su papel: `--fuente-display` para titulares, `--fuente-principal` para texto y controles, y `--fuente-mono` para metadatos técnicos.
2. **Espaciado:** aplica un sistema de espaciado consistente (múltiplos de 0.5rem o 1rem). No dejes espacios al azar.
3. **Color:** usa los colores de `docs/diseno.md`. Cada sección tiene su propio acento; no añadas otro.
4. **Layout:** usa CSS Grid o Flexbox. Contenedor central con `max-width: var(--ancho-contenido)` (80rem) y padding móvil.
5. **Jerarquía visual:** títulos más grandes y con color de acento; texto de cuerpo legible (mínimo 1rem); contraste suficiente.
6. **Sin efectos innecesarios:** degradados, sombras y transparencias, solo los que define `docs/diseno.md` (sección 5b). Sin sombras pesadas, y ninguna animación automática de más de 5 s.

## Checklist antes de finalizar
- [ ] La página se lee bien en móvil (ancho ≤ 640px).
- [ ] Hay suficiente contraste entre texto y fondo.
- [ ] Los enlaces de contacto son claros y funcionales.
- [ ] No hay dependencias de framework; solo HTML/CSS/JS puro.
