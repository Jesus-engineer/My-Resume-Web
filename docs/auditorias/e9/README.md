# E9-06 · Auditoría móvil integral y cierre de Épica E9 (Mobile-First)

Auditoría realizada el **3 de diciembre de 2026** sobre la rama `desarrollador`
para verificar la paridad ES/EN, la reducción de densidad y altura en móvil
(`320–767 px`), la accesibilidad táctil y de teclado, el respaldo sin JavaScript
(`html.no-js`), `prefers-reduced-motion`, la impresión A4 y la preservación
íntegra de escritorio (`1024–1920 px`) tras completar la épica **Rediseño
Mobile-First y experiencia táctil nativa** (`#90` a `#95`).
[Tarea #95](https://github.com/Jesus-engineer/My-Resume-Web/issues/95)

## Resumen de entregas de E9

- **E9-01 (#90 · `1272d3a`):** Barra superior móvil minimalista (`JV` +
  selector `ES / EN`, sin botón hamburguesa en `<= 767 px`) y dock táctil
  flotante inferior (`.dock-movil`) en zona de pulgar con 5 destinos,
  objetivos `>= 44×48 px` y estado activo `aria-current="location"` sincronizado
  por sección en `app.js` con acentos Tri-OS. Oculto en escritorio/tablet,
  modal abierto, `html.no-js` e impresión A4.
- **E9-02 (#91 · `1272d3a`):** Hero móvil rediseñado como tarjeta limpia de
  identidad (avatar squircle de `78 px` junto al rol y nombre, subtítulo a ancho
  completo y micro-pills de herramientas), logrando encuadre en primera pantalla
  en `360×800`, `390×844` y `430×932` en ES y EN.
- **E9-03 (#92 · `990e471`, `3c81883`):** Carrusel táctil horizontal con
  `scroll-snap` en `#proyectos` para móvil, con barra fija superior de controles
  (`← • ━ • • • 1 / 5 →`), anuncios `aria-live` y tarjetas alineadas sin huecos
  muertos.
- **E9-04 (#93 · `990e471`):** Pestañas segmentadas estilo Ubuntu / Yaru Dark
  en `#sobre-mi` móvil (`Perfil` | `Trayectoria` | `Habilidades` / `Profile` |
  `Background` | `Skills`) con navegación por teclado (`ArrowLeft` /
  `ArrowRight` / `Home` / `End`) y respaldo completo en `html.no-js` y print.
- **E9-05 (#94 · `01286ee`):** Pulido móvil de `#certificaciones` (barra
  Finder compacta, filtros proporcionales en una fila desde `320 px` y visor
  `<dialog>` en zona de pulgar), `#contacto` unificado (tarjeta glass única para
  correo + acción **Copiar** / **Copy** en una línea desde `320 px`) y `.pie`
  con despeje `safe-area-inset-bottom` sobre el dock inferior.
- **E9-06 (#95):** Ajuste de `min-width: 44px` en `.proyecto__enlace` para
  garantizar `targetsBelow44 = 0` en enlaces cortos (`npm` en PocketRepro) y
  auditoría integral ES/EN.

## Reducción móvil antes (E8) vs. después (E9)

Aun incorporando el quinto proyecto (`RECAP` y actualización de `PocketRepro`
entre E8 y E9), la altura total móvil se redujo entre **-39.9 % y -43.1 %** en
los cuatro tamaños móviles auditados:

| Viewport móvil | E8 ES | E9 ES | Reducción ES | E8 EN | E9 EN | Reducción EN |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `320 × 568` | `7255 px` | `4277 px` | **-41.0 %** | `7130 px` | `4066 px` | **-43.0 %** |
| `360 × 800` | `6723 px` | `3825 px` | **-43.1 %** | `6520 px` | `3736 px` | **-42.7 %** |
| `390 × 844` | `6361 px` | `3710 px` | **-41.7 %** | `6215 px` | `3676 px` | **-40.9 %** |
| `430 × 932` | `6119 px` | `3650 px` | **-40.3 %** | `5997 px` | `3605 px` | **-39.9 %** |

## Matriz visual ES y EN (`scripts/audit_ui.py`)

Se ejecutaron **16 corridas** (8 viewports en español y 8 en inglés, **144
capturas** guardadas localmente en `artifacts/ui/e9-es/` y
`artifacts/ui/e9-en/`, ignoradas por Git). En las 16 corridas se obtuvo:
`consoleErrors = 0`, `failedRequests = 0`, `horizontalOverflow = False`,
`targetsBelow44 = 0`, `textBelow12 = 0` y `minimumFontSize = 12 px`.

| Viewport | Alto ES | Alto EN | Hero en 1.ª pantalla (ES / EN) | Contraste mín. `#contacto` (ES / EN) | `<44 px` / `<12 px` | Overflow |
| --- | ---: | ---: | :---: | :---: | :---: | :---: |
| `1024 × 768` | `5802 px` | `5680 px` | `Sí / Sí` | `12.72:1 / 12.72:1` | `0 / 0` | `False` |
| `1280 × 720` | `5755 px` | `5697 px` | `Sí / Sí` | `12.83:1 / 12.82:1` | `0 / 0` | `False` |
| `1440 × 900` | `6002 px` | `5952 px` | `Sí / Sí` | `12.88:1 / 12.87:1` | `0 / 0` | `False` |
| `1920 × 1080` | `6452 px` | `6403 px` | `Sí / Sí` | `13.10:1 / 13.11:1` | `0 / 0` | `False` |
| `320 × 568` | `4277 px` | `4066 px` | `No / No` | `13.34:1 / 13.45:1` | `0 / 0` | `False` |
| `360 × 800` | `3825 px` | `3736 px` | `Sí / Sí` | `13.36:1 / 13.37:1` | `0 / 0` | `False` |
| `390 × 844` | `3710 px` | `3676 px` | `Sí / Sí` | `13.41:1 / 13.37:1` | `0 / 0` | `False` |
| `430 × 932` | `3650 px` | `3605 px` | `Sí / Sí` | `13.37:1 / 13.37:1` | `0 / 0` | `False` |

> Todas las reglas de E9 viven aisladas dentro de `@media (max-width: 767px)`,
> `@media (max-width: 460px)` y `@media (max-width: 350px)`, preservando cero
> regresiones visuales en escritorio (`1024–1920 px`).

## Paridad ES / EN, interacciones móviles y accesibilidad

- **Paridad estructural:** `120 / 120` identificadores (`id`) idénticos y en el
  mismo orden entre `index.html` y `en/index.html`; 5 proyectos sincronizados
  (`Savio AI`, `SIPIIT`, `Plataforma de reservas para una barbería`, `PocketRepro`, `RECAP`), 5 destinos en
  `.dock-movil`, 3 pestañas en `#sobre-mi` y 5 certificaciones en Finder.
- **Interacciones móviles verificadas con Playwright (`390 × 844`, ES y EN):**
  - **Dock inferior:** visible con 5 enlaces y sincronización de sección activa.
  - **Carrusel `#proyectos`:** avanza `1 / 5 → 2 / 5` con anuncio `aria-live`
    traducido (*"Proyecto 2 de 5: …"* / *"Project 2 of 5: …"*).
  - **Pestañas `#sobre-mi`:** cambio por toque y teclado (`ArrowRight`) entre
    `perfil → trayectoria → habilidades`.
  - **Finder y visor `<dialog>`:** paginación móvil (`1–3 de 5 → 4–5 de 5` /
    `1–3 of 5 → 4–5 of 5`), filtros (`2` y `3`), apertura modal con ocultación
    del dock inferior, cierre con `Escape` y retorno de foco al enlace origen.
  - **Botón Copiar correo:** `Copiar → Copiado` / `Copy → Copied` con anuncio
    `aria-live` y `0` errores de consola.
- **Respaldo sin JavaScript (`html.no-js`):** probado en `390 × 844` (ES y EN):
  `0` bloques `.revelar` ocultos, `.dock-movil`, `.sobre-mi__tabs` y
  `.contacto__copiar` ocultos automáticamente; bio, trayectoria, habilidades,
  las 5 certificaciones y `mailto:` visibles con `overflow = False`.
- **`prefers-reduced-motion: reduce`:** `scroll-behavior: auto` confirmado en ES
  y EN.
- **Validación HTML (`html-validate`):** `0` errores en `index.html`,
  `en/index.html` y `deck/index.html`.

## Impresión A4 (`@media print`)

Verificada mediante exportación real a PDF A4 en Chromium (ES y EN) con el
filtro del Finder activo en `Programación`:

- **Resultado ES y EN:** **4 páginas A4** por idioma (con los 5 proyectos y las
  5 certificaciones), fondo blanco (`rgb(255, 255, 255)`), sin barra superior,
  sin dock móvil, sin pestañas ni botón Copiar, y con todos los proyectos y las
  **5 certificaciones completas** visibles.
