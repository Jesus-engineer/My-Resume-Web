# E8-07 · Auditoría integral y cierre de Épica E8 (Tri-OS Pro)

Auditoría realizada el **1 de diciembre de 2026** sobre la rama `desarrollador`
(HEAD `c0b3fbc`) para verificar la paridad ES/EN, impresión A4, accesibilidad,
validación HTML y calidad visual tras completar la épica **Tri-OS Pro** (`#77` a
`#83`). [Tarea #83](https://github.com/Jesus-engineer/My-Resume-Web/issues/83)

## Resumen de entregas de E8

- **E8-01 (#77):** Sistema visual Tri-OS Pro sobre lienzo continuo (`#070b14`),
  tipografía display autohospedada `Plus Jakarta Sans` (OFL-1.1), transiciones
  atmosféricas entre secciones y disciplina de movimiento sobrio.
- **E8-02 (#78):** Cabecera refinada con monograma `JV` en marco de cristal,
  indicador activo por acento de sección, selector `ES / EN` en píldora y Hero
  editorial con tarjeta Fluent Mica para el retrato.
- **E8-03 (#79):** Reestructuración de `#proyectos` con estética Fluent Mica en
  dos niveles (Savio AI y SIPIIT a ancho completo + Plataforma de reservas para una barbería y Próximo
  proyecto en par 50/50) y marcos de ventana Fluent limpios.
- **E8-04 (#80):** `#sobre-mi` estilo Ubuntu / Yaru Dark con 4 hitos reales
  (`Ingeniería · UTB + IEEE`, `Investigación · Savio AI`, `Liderazgo · TEPAYA`,
  `Idiomas · ES nativo / EN B1`), pingüino dorado reescalado y mapa de las 12
  habilidades reales sin barras falsas.
- **E8-05 (#81):** `#certificaciones` estilo macOS Golden Gate Dusk con arte
  recortado optimizado (`assets/fondos/certificaciones-puente.webp`, 15.3 KB),
  efecto animado de olas en la bahía (`feTurbulence` + 3 capas SVG en bucle
  continuo respetando `prefers-reduced-motion`), ventana Finder ahumada, filtros
  segmentados y visor `<dialog>` armonizado.
- **E8-06 (#82):** `#contacto` con ondas vectoriales SVG Tri-OS, tarjetas en
  cristal oscuro, correo visible (`jvelasquez.dev@gmail.com`) con botón
  **Copiar** / **Copy** (`aria-live="polite"` y respaldo clásico), píldora
  **Descargar CV (PDF)** y pie editorial.
- **Posicionamiento profesional (`c0b3fbc`):** Redacción activa de ingeniería en
  ES y EN sin etiquetas de nivel inicial y 100 % fiel al stack y proyectos
  reales.

## Matriz visual ES y EN (`scripts/audit_ui.py`)

Se ejecutaron **16 corridas** (8 viewports en español y 8 en inglés, **152
capturas** guardadas localmente en `artifacts/ui/e8-es/` y
`artifacts/ui/e8-en/`, ignoradas por Git). En las 16 corridas se obtuvo:
`consoleErrors = 0`, `failedRequests = 0`, `horizontalOverflow = False`,
`targetsBelow44 = 0`, `textBelow12 = 0` y `minimumFontSize = 12 px`.

| Viewport | Alto ES | Alto EN | Hero en 1.ª pantalla (ES / EN) | Contraste mín. `#contacto` (ES / EN) | Overflow |
| --- | ---: | ---: | :---: | :---: | :---: |
| `1024 × 768` | `5109 px` | `5094 px` | `Sí / Sí` | `12.85:1 / 12.72:1` | `False` |
| `1280 × 720` | `4979 px` | `4975 px` | `Sí / Sí` | `12.83:1 / 12.82:1` | `False` |
| `1440 × 900` | `5226 px` | `5226 px` | `Sí / Sí` | `12.88:1 / 12.87:1` | `False` |
| `1920 × 1080` | `5678 px` | `5678 px` | `Sí / Sí` | `13.13:1 / 13.13:1` | `False` |
| `320 × 568` | `7255 px` | `7130 px` | `No / No` | `13.34:1 / 13.45:1` | `False` |
| `360 × 800` | `6723 px` | `6520 px` | `No / No` | `13.34:1 / 13.39:1` | `False` |
| `390 × 844` | `6361 px` | `6215 px` | `Sí / No` | `13.37:1 / 13.37:1` | `False` |
| `430 × 932` | `6119 px` | `5997 px` | `Sí / Sí` | `13.37:1 / 13.37:1` | `False` |

> **Nota para siguiente épica:** las alturas móviles actuales (`6000–7255 px`)
> confirman la oportunidad de optimización mobile-first registrada en el
> [Milestone #10 · Épica E9](https://github.com/Jesus-engineer/My-Resume-Web/milestone/10).

## Paridad ES / EN, interacciones y accesibilidad

- **Paridad estructural:** `112 / 112` identificadores (`id`) idénticos y en el
  mismo orden entre `index.html` y `en/index.html`; `0` recursos faltantes en
  ambas rutas; `canonical`, `hreflang`, Open Graph y JSON-LD coherentes; enlaces
  al CV ATS propios por idioma (`assets/cv-jesus-velasquez.pdf` y
  `../assets/cv-jesus-velasquez-en.pdf`).
- **Selector de idioma:** conserva el ancla activa en navegación cruzada
  (`#contacto` → `en/index.html#contacto` y `../index.html#contacto`).
- **Botón Copiar correo:** probado con Playwright en ES (`Copiar` → `Copiado`,
  anuncio `aria-live`: *"Correo copiado al portapapeles:
  jvelasquez.dev@gmail.com"*) y EN (`Copy` → `Copied`, *"Email copied to
  clipboard: jvelasquez.dev@gmail.com"*), sin errores de consola.
- **Finder y visor `<dialog>`:** filtros (`5 / 2 / 3`), paginación móvil (`3 +
  2`), foco inicial, trampa `Tab` / `Shift+Tab`, navegación con flechas, cierre
  con `Escape` / backdrop y retorno de foco al enlace origen aprobados en ES y
  EN.
- **Respaldo sin JavaScript (`html.no-js`):** `0` bloques `.revelar` ocultos,
  `.contacto__copiar` y `.finder__filtros` ocultos automáticamente, y enlace
  `mailto:` visible y funcional en ambos idiomas.
- **Validación HTML (`html-validate`):** `0` errores en `index.html`,
  `en/index.html` y `deck/index.html`.

## Impresión A4 (`@media print`)

Verificada mediante exportación real a PDF A4 en Chromium (ES y EN) incluso con
el filtro del Finder activo en `Programación`:

- **Resultado ES y EN:** **3 páginas A4** por idioma, fondo blanco
  (`rgb(255, 255, 255)`), sin barra de navegación, sin botón Copiar, sin enlaces
  de descarga redundantes, sin maquetas ni pingüino decorativo, y con las **5
  certificaciones completas** visibles en la salida impresa.
