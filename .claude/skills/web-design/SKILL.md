---
name: web-design
description: Estructura y checklist de calidad del HTML y CSS de este sitio estático. Úsala al añadir o reorganizar secciones, o al revisar que el HTML sea semántico, responsivo y funcione sin build.
---

# web-design

> Adaptación de https://github.com/KAOPU-XiaoPu/web-design (MIT)

## Contenido y estructura
- Los datos salen de `content.md`, un archivo local ignorado por Git: no está en los worktrees. Si falta, pídelo; no inventes datos.
- La estructura y el estilo salen de `docs/diseno.md`.
- Es una sola página, en español e inglés, con cinco secciones: Inicio, Proyectos, Sobre mí, Certificaciones y Contacto.
- El trabajo está terminado cuando cumple el checklist de calidad.

## Checklist de calidad (100 puntos simplificado)
- [ ] HTML semántico y válido.
- [ ] CSS sin `!important` abusivo.
- [ ] Diseño responsivo en móvil y escritorio.
- [ ] Colores con suficiente contraste.
- [ ] Imágenes (si las hay) con `alt`.
- [ ] Página abre directamente en el navegador sin pasos de build.

## Nota
Este sitio es estático: no hay framework, bundler ni paso de compilación. Abre `index.html` directamente.
