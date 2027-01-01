<p align="center">
  <img src="assets/readme-banner.webp" alt="Banner de My-Resume-Web — Portafolio y CV web Tri-OS en HTML, CSS y JavaScript puro" width="100%">
</p>

# My-Resume-Web

Esta es mi hoja de vida web. Me llamo **Jesús David Velásquez Mercado**, soy
desarrollador de software enfocado en arquitectura backend con Python, SQL y
APIs, además de construir interfaces modernas con React y Flutter.

En este sitio presento mi perfil de ingeniería, los sistemas y aplicaciones que
diseño y construyo, mis credenciales técnicas y mis canales de
contacto directo.

## Stack

- HTML, CSS y JavaScript puro.
- Sin framework, sin paso de build y sin imports de Node.
- Fuentes autohospedadas: Plus Jakarta Sans, Inter y JetBrains Mono (OFL-1.1).
- Gestor de paquetes: **pnpm**.
- Publicado en GitHub Pages desde la raíz de `main`:
  https://jesus-engineer.github.io/My-Resume-Web/

## Cómo abrirlo

Levanta un servidor local desde la raíz del repositorio (requiere Python 3.7 o
posterior):

```bash
python scripts/serve.py
```

Al arrancar, el script muestra un aviso con el puerto que ha elegido y las
direcciones de cada idioma, por ejemplo:

```text
====================================================
  Worktree: orca-config
  Puerto:   8810
  Español:  http://127.0.0.1:8810/
  Inglés:   http://127.0.0.1:8810/en/
  Ctrl+C para detenerlo.
====================================================
```

Abre la dirección en español (`/`) o en inglés (`/en/`). Para detener el
servidor, pulsa `Ctrl+C`.

### Cómo se elige el puerto

El script calcula el puerto a partir de la ruta de la carpeta, entre 8800
y 8999. Así, cada copia del repositorio (cada worktree) suele usar siempre el
mismo puerto, y varias copias pueden tener su servidor abierto a la vez sin
chocar. Si ese puerto está ocupado, el script prueba los siguientes hasta
encontrar uno libre. El puerto elegido aparece siempre en el aviso de arranque.

Para usar un puerto concreto, pásalo como argumento o en la variable `PORT`:

```bash
python scripts/serve.py 8080
PORT=8080 python scripts/serve.py      # bash
$env:PORT = 8080; python scripts/serve.py   # PowerShell
```

Si eliges el puerto a mano y está ocupado, el script se detiene con un aviso en
lugar de buscar otro.

En Orca, `orca.yaml` abre este servidor en la pestaña **Servidor** de cada
worktree nuevo.

También puedes abrir `index.html` directamente en el navegador, sin instalar
nada. `pnpm dev` no inicia un servidor: solo muestra un recordatorio.
`pnpm install` solo hace falta para validar el HTML y para el control de
rendimiento.

Nota: los enlaces de idioma apuntan a carpetas (`./`, `en/`), por lo que al
abrir el HTML directamente con `file://` el cambio de idioma muestra el listado
de la carpeta. Para revisar el sitio, usar `python scripts/serve.py`.

### Español e inglés

El selector **ES / EN** está siempre visible en la barra superior (escritorio y
móvil). Cada idioma tiene su propio HTML: `index.html` y
[`en/index.html`](en/index.html). También puedes abrir cualquiera directamente
desde archivo. Ambas versiones comparten los fondos oscuros, los estilos y las
interacciones; los enlaces de idioma conservan el ancla de la sección actual.

Cada página declara su idioma, metadatos sociales, URL canónica y enlaces
`hreflang`. Los textos, las etiquetas accesibles y los estados de las
interacciones están traducidos. Los certificados conservan sus imágenes
originales y cada idioma descarga su propio CV ATS de una página.

Para regenerar y auditar el PDF en inglés:

```bash
python .agents/skills/ats-resume-engineer/scripts/build_ats_cv.py --lang en
python .agents/skills/ats-resume-engineer/scripts/audit_ats_pdf.py assets/cv-jesus-velasquez-en.pdf --lang en
```

El generador conserva `--lang es` como opción por defecto. Los dos PDF se
guardan en rutas independientes. La validación HTML revisa las versiones
española e inglesa, el deck y la página 404 con el mismo comando
`pnpm run validate:html`.

### Deck de presentación (independiente)

El repositorio también incluye una presentación independiente construida con
**Reveal.js** (MIT, vendorizado en `vendor/reveal/`) sin enlace desde
`index.html`:

- Abrir directamente: `deck/index.html` (o `/deck/` en GitHub Pages).
- Exportar a PDF: añadir `?print-pdf` (`deck/index.html?print-pdf`) y usar la
  opción de imprimir/guardar como PDF del navegador.

## Estructura

```text
index.html                 Página única con las cinco secciones
en/index.html              Versión en inglés con sus metadatos y enlaces de idioma
404.html                   Página de error bilingüe que GitHub Pages sirve en rutas inexistentes
critico.css                CSS crítico de primera pantalla (tokens :root, fuentes, base, cabecera, dock móvil y portada inicial Tri-OS)
styles.css                 Resto del sistema visual oscuro, secciones bajo el pliegue e impresión A4 (carga sin bloquear)
app.js                     Navegación, galería de proyectos, revelado, visor de certificados y botón de copiar el correo
inicio.css                 Modos interactivos, escenas alternativas, onda e impresión de la portada Tri-OS (carga sin bloquear)
inicio.js                  Interacciones y animaciones de la portada y de las ondas de Contacto
deck/                      Presentación independiente con Reveal.js (?print-pdf)
vendor/reveal/             Reveal.js 6.0.2 vendorizado localmente (licencia MIT)
assets/fonts/              Plus Jakarta Sans, Inter y JetBrains Mono en WOFF2 + licencias OFL
assets/certificados/       Cinco certificados reales en WebP
assets/proyectos/          Portadas WebP de los cinco proyectos (SIPIIT en tres tamaños)
assets/fondos/             Fondos WebP derivados de mis guías HTML
assets/readme-banner.webp  Banner superior del README (identidad Tri-OS Pro)
assets/cv-jesus-velasquez.pdf  Hoja de vida ATS de 1 página en PDF para descarga directa
assets/cv-jesus-velasquez-en.pdf  CV ATS en inglés de 1 página
docs/diseno.md             Brief y guía de diseño: textos, paleta, tipografía, componentes, movimiento y decisiones
docs/auditorias/           Evidencia y métricas de revisiones visuales
scripts/serve.py           Servidor local con un puerto estable por carpeta
scripts/audit_ui.py        Auditoría visual opcional con capturas de escritorio y móvil
scripts/comprobar_enlaces.py  Comprobación de enlaces y anclas, en el repositorio o en la web publicada
scripts/comprobar_paridad.py  Control automático de paridad estructural ES/EN entre index.html y en/index.html
scripts/medir_rendimiento.py  Medición de la carga móvil de las páginas en español e inglés
scripts/control_rendimiento.mjs  Control de rendimiento con Lighthouse: límites fijos y comparación con main
scripts/presupuestos-rendimiento.json  Límites del control de rendimiento
.github/workflows/         Comprobaciones de cada PR (HTML, enlaces, paridad y rendimiento) y revisión semanal de enlaces
orca.yaml                  Pestañas que abre Orca en cada worktree nuevo
sitemap.xml                Mapa del sitio con las páginas en español e inglés
docs/referencias/          Mis imágenes de referencia (locales, ignoradas por Git)
docs/codigoshtml/          Código de apoyo local (ignorado por Git)
```

Las rutas son relativas y los nombres de archivo van en minúsculas, con la grafía
exacta en el HTML, para que funcionen igual en Windows, Linux y GitHub Pages.
La excepción es `404.html`: GitHub Pages la sirve en cualquier ruta inexistente,
así que usa rutas absolutas a `/My-Resume-Web/`.

**Carga de CSS:** `index.html` y `en/index.html` cargan `critico.css` de forma
bloqueante para pintar la primera pantalla sin saltos ni destellos, mientras que
`styles.css` e `inicio.css` se cargan sin bloquear con
`media="print" onload="this.media='all'"` y respaldo en `<noscript>` para
navegadores sin JavaScript. `404.html` carga `/My-Resume-Web/critico.css` antes
de `/My-Resume-Web/styles.css` para conservar los tokens `:root`, `@font-face` y
`.boton*`.

## Accesibilidad y verificación

- Un solo `h1`; jerarquía `h2`/`h3`/`h4` consistente.
- Skip link, foco visible, navegación por teclado, menú desplegable (768–1023 px)
  que se cierra con `Escape` y visor de certificados con retorno de foco.
- `prefers-reduced-motion` respetado; fallback sin JavaScript.
- Diseño oscuro con contraste de texto y foco visible sobre los fondos de color.
- Impresión A4 sin ondas, navegación, maquetas ni botones.
- Verificación manual: abrir el sitio con `python scripts/serve.py`, revisar la
  consola y recorrer las cinco anclas. Con `file://`, Chromium muestra en la
  consola errores de CORS por la precarga de las fuentes.
- Validación HTML en local (y en CI vía `.github/workflows/validate.yml` en
  `push` a `main` y `pull_request`, usando reglas de `.htmlvalidate.json` para
  detectar errores reales de HTML sin paso de build):

```bash
pnpm install
pnpm run validate:html
```

- Comprobación de enlaces (solo biblioteca estándar de Python, sin dependencias):

```bash
python scripts/comprobar_enlaces.py --local
python scripts/comprobar_enlaces.py --web
```

  Workflows de GitHub Actions:
  - `.github/workflows/enlaces.yml`: ejecuta `--local` en cada `pull_request` (sin red, verifica archivos en `git ls-files` respetando mayúsculas y anclas internas) y falla si detecta enlaces rotos.
  - `.github/workflows/enlaces-semanal.yml`: ejecuta `--web` todos los lunes a las 8:17 a. m. (`America/Bogota`) y mediante `workflow_dispatch`; si detecta enlaces rotos en `main`, abre o actualiza un único issue marcado con `<!-- enlaces-semanal -->` (y lo actualiza sin cerrarlo cuando vuelven a estar bien).

  Excepciones documentadas en `--web`:
  - **LinkedIn** (`linkedin.com` y subdominios): no se solicita porque bloquea clientes automatizados con HTTP `999`; aparece en el resumen como no comprobable y no abre issue.
  - **npm** (`www.npmjs.com/package/<paquete>`): se comprueba contra `https://registry.npmjs.org/<paquete>` porque `www.npmjs.com` devuelve HTTP `403` a bots.
  - Respuestas `401`, `403`, `429` y `999`: en webs ajenas se listan como no comprobables y no abren issue (`401`, `403` y `999` sin reintento; `429` tras hasta 3 intentos). En el sitio propio (mismo esquema, host y ruta bajo `/My-Resume-Web/`, clasificado por la URL pedida), `403` y `429` se reintentan hasta 3 veces y, si persisten, cuentan como enlaces rotos (código de salida `1` y apertura o actualización del issue); `401` y `999` siguen siendo no comprobables.

- Comprobación de paridad ES/EN (solo biblioteca estándar de Python, sin dependencias):

```bash
python scripts/comprobar_paridad.py
```

  Compara `index.html` y `en/index.html` en orden y con repetidos (normalizando `../`, también dentro de `srcset`): atributos `id`, secciones (`<section>`: número e `id`), imágenes (`src`, `srcset`, `width`, `height` y `loading`), enlaces externos (`http` y `https`) de los `<a>`, y enlaces internos y anclas de los `<a>`. Admite `--es RUTA` y `--en RUTA` para probar otros archivos. No compara textos, `alt`, `title` ni `aria-label`.

  Diferencias permitidas:
  - El PDF del CV de cada idioma (`assets/cv-jesus-velasquez.pdf` en español y `../assets/cv-jesus-velasquez-en.pdf` en inglés).
  - Los enlaces del selector de idioma (`./` ↔ `../` para español y `en/` ↔ `./` para inglés).

  El workflow `.github/workflows/paridad.yml` ejecuta esta comprobación en cada `pull_request` sin instalar dependencias y falla con código `1` si detecta diferencias (código `2` si no puede leer un archivo).

Evidencia histórica de la revisión del 2026-11-12, anterior a las auditorías de
E7, E8 y E9:

- Paridad visual validada en las cinco secciones (incluidos los fondos WebP de Certificaciones y Contacto en `assets/fondos/`).
- Sin errores de consola ni respuestas HTTP `>= 400` en `index.html` y `deck/index.html`.
- Sin desborde horizontal en `360`, `390`, `768`, `1023`, `1024`, `1440` y `1920` px.
- Filtros de certificaciones (`Todos`: 6, `Programación`: 2, `Datos e IA`: 4 en esa fecha; el 2026-11-23 se retiró un certificado y la lista actual no tiene filtros) y enlaces externos verificados.
- Deck Reveal.js (7 diapositivas) verificado en HTTP, `file://` y exportación `?print-pdf`.
- Revisión previa (2026-11-11): Lighthouse 98/100/100/100, axe 0 violaciones e impresión A4 en 3 páginas.

Las decisiones de diseño están en [`docs/diseno.md`](docs/diseno.md). Las medidas y
descripciones de las auditorías siguientes corresponden a la fecha de cada una.

### Auditoría visual de E7

La [línea base de E7-01 (#61)](docs/auditorias/e7-01/README.md), realizada el
2026-11-21, registra ocho tamaños de pantalla en los dos temas, 152 capturas,
métricas de las cinco secciones y el orden de ajustes para #63 a #67.

El sitio conserva únicamente el diseño oscuro por decisión del dueño. La línea
base anterior se mantiene como evidencia histórica. Para auditar el estado
actual, instala una vez las dependencias opcionales de Python y Chromium:

```bash
python -m pip install -r scripts/requirements-ui.txt
python -m playwright install chromium
python scripts/audit_ui.py
```

El script inicia y cierra su servidor local y guarda la galería en
`artifacts/ui/actual/index.html`, con ocho pantallas del diseño oscuro. Las
capturas están ignoradas por Git. Estas
herramientas son opcionales para revisar el sitio; abrir `index.html` sigue sin
requerir instalación ni build. En PowerShell, si la política bloquea
`pnpm.ps1`, la validación HTML se puede ejecutar con `pnpm.cmd run validate:html`.

La [verificación de E7-02 (#62)](docs/auditorias/e7-02/README.md) documenta la
versión inglesa, las pruebas de navegación ES/EN y el CV ATS. Para generar sus
capturas con las dependencias anteriores:

```bash
python scripts/audit_ui.py --lang en --output artifacts/ui/e7-02-en
```

La [revisión de E7-03 (#63)](docs/auditorias/e7-03/README.md) recoge los ajustes
de hero y cabecera en ES/EN, las medidas frente a la línea base y las pruebas
de menú, teclado y navegación. Cabecera y hero comparten un ancho máximo de
1280 px; el hero completo cabe en las pantallas de escritorio revisadas y en
360 × 800 ocupa un 34.56 % menos de alto en español.

La [revisión de E7-04 (#64)](docs/auditorias/e7-04/README.md) documenta la
alineación de `#proyectos` al ancho común de 1280 px, la grilla de tres columnas
sin huecos huérfanos desde 1024 px (y composición horizontal de SIPIIT en
768–1023 px), la ficha técnica real de `Savio AI`, la eliminación de textos
`< 12 px` en `#proyectos` y la reducción del 20.71 % de altura en 360 × 800.

La [revisión de E7-05 (#65)](docs/auditorias/e7-05/README.md) registra la
alineación de `#sobre-mi`, `#contacto` y `.pie` al contenedor compartido de
1280 px, el reordenamiento de `Sobre mí` en móvil (historia antes del pingüino
y chips compactos, -29.02 % en 360 × 800), el encuadre y compactación de
`#contacto` (-29.71 % en 360 × 800, contraste mínimo ≥ 8.85:1) y la alineación
izquierda de la marca `JV` en el pie móvil.

La [revisión de E7-06 (#66)](docs/auditorias/e7-06/README.md) registra la
paginación móvil de tres certificados, la alineación del Finder al ancho común
y el recorrido del visor dentro del filtro activo en español e inglés.

La [auditoría de E7-07 (#67)](docs/auditorias/e7-07/README.md) documenta las
mediciones de Lighthouse, la entrega de imágenes responsivas y el costo de la
navegación al desplazar la página en escritorio y móvil.

La [auditoría de E7-08 (#68)](docs/auditorias/e7-08/README.md) reúne la QA
en español e inglés, Lighthouse y axe en producción, la impresión A4, la
exportación del deck y la verificación de GitHub Actions.

### Auditoría integral de E8 (Tri-OS Pro)

La [auditoría de E8-07 (#83)](docs/auditorias/e8/README.md), del 2026-12-01, documenta la
verificación completa tras el rediseño **Tri-OS Pro** (`#77` a `#83`): paridad
100 % entre `index.html` y `en/index.html` (112 IDs sincronizados), 16 corridas
visuales ES/EN (`320–1920 px`, 0 errores de consola, 0 desbordes, contraste
mínimo `>= 12.72:1` en `#contacto`), pruebas del botón **Copiar correo**,
respaldo `html.no-js`, validación HTML sin errores e impresión A4 en 3 páginas
con las 5 certificaciones visibles.

### Auditoría móvil integral de E9 (Mobile-First)

La [auditoría de E9-06 (#95)](docs/auditorias/e9/README.md), del 2026-12-03, documenta el cierre
del rediseño **Mobile-First** (`#90` a `#95`): barra superior minimalista con
dock táctil inferior, Hero móvil compacto, carrusel horizontal con `scroll-snap`
en `#proyectos`, pestañas segmentadas en `#sobre-mi`, Finder y `#contacto`
unificado en móvil, reduciendo la altura móvil entre **-39.9 % y -43.1 %** en
`320–430 px` (paridad de 120 IDs ES/EN, 16 corridas visuales con `0` errores de
consola, `0` desbordes, `0` objetivos `< 44 px`, respaldo `html.no-js`,
`prefers-reduced-motion`, impresión A4 y cero regresiones en escritorio).

### Medición de rendimiento móvil

Para medir el impacto en carga móvil de `/` y `/en/` con las mismas dependencias
de `scripts/requirements-ui.txt` (solo biblioteca estándar y Playwright):

```bash
python scripts/medir_rendimiento.py
python scripts/medir_rendimiento.py --runs 5 --json ruta/medida.json
python scripts/medir_rendimiento.py --url https://jesus-engineer.github.io/My-Resume-Web/
```

Sin `--url`, el script sirve la raíz del repositorio en un puerto libre con
`http.server` y lo detiene al terminar. El servidor local comprime con `gzip`
los archivos de texto (`.html`, `.css`, `.js`, `.svg`, `.json` y `.xml`),
como GitHub Pages, para reflejar la transferencia real; las medidas anteriores
tomadas sin `gzip` no son comparables con las actuales. Ejecuta cada corrida en
un contexto limpio de Chromium móvil (`390×844`, DPR 3, `CPU ×4`, red 4G lenta
`1,6 Mbps` / `750 kbps` / `150 ms` de latencia), espera `load` + `500 ms` e
imprime la mediana y el detalle de cada corrida para **FCP**, **LCP**, **CLS de
carga** y **KB bloqueantes** (`renderBlockingStatus === 'blocking'`).

### Control de rendimiento en cada PR

`.github/workflows/rendimiento.yml` mide con Lighthouse, en perfil móvil, las
páginas en español e inglés del PR y de su base, en la misma máquina:

- **Límites fijos:** accesibilidad, buenas prácticas, SEO, CLS, LCP y peso. Si la
  mediana de cinco cargas supera un límite, el job falla.
- **Nota de rendimiento:** varía mucho entre cargas, así que se compara con la base.
  Falla si el PR saca 15 puntos menos o más en dos tandas de cinco cargas; desde 10
  puntos deja un aviso.
- **Bloqueo de JavaScript (TBT):** también se compara con la base. Falla si en las dos
  tandas sube 3000 ms o más y llega al menos al doble.
- **Ejecución de scripts:** falla si en las dos tandas sube 1000 ms o más. Como el TBT,
  son milisegundos del móvil que simula Lighthouse.
- Si no se puede medir, el job también sale en rojo, con el mensaje «No se pudo
  medir».

De momento es **informativo**, hasta ver varias ejecuciones reales en GitHub: un
resultado en rojo no impide fusionar. El resumen del job explica la causa y enlaza
los informes completos, que se guardan 14 días.

En local necesita Google Chrome y `pnpm install`. Cierra otros programas mientras
mide (unos cuatro minutos con dos carpetas, hasta ocho si repite la tanda):

```bash
pnpm run control:rendimiento                                  # solo los límites fijos
git worktree add --detach ../base origin/main                 # copia de main para comparar
pnpm run control:rendimiento --base ../base --informes ../informes
```

Para cambiar un límite, edita `scripts/presupuestos-rendimiento.json` y explica el
motivo en el PR.

## Contenido y privacidad

`content.md` es mi fuente local de datos reales y no se publica. Las imágenes de
`docs/referencias/`, el código de `docs/codigoshtml/`, `AGENTS.md`, `content.md`,
`foto_950kb.jpg` y `Profile*.pdf` están ignorados por Git. No incluyo enlaces,
certificados, capturas ni métricas inventadas.

## Flujo de trabajo

Cada tarea va en su propia rama y, si se usa Orca, en su propio worktree. Los
cambios llegan a `main` mediante un PR con las comprobaciones de GitHub Actions en
verde. El push y el merge a `main` los gestiono directamente como dueño del
repositorio.

## Enlaces y backlog

- Web publicada: https://jesus-engineer.github.io/My-Resume-Web/
- Backlog (issues y milestones): https://github.com/Jesus-engineer/My-Resume-Web/issues y https://github.com/Jesus-engineer/My-Resume-Web/milestones
- GitHub: https://github.com/Jesus-engineer
- LinkedIn: https://www.linkedin.com/in/jesus-david-velasquez-mercado-dev
