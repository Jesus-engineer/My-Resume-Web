# Brief de diseño: Portfolio nocturno con ondas de luz

Estado: **aprobado por el dueño el 2026-11-10** (issues D1 #42 y D3 #44).
Actualizado el 2026-11-11 para alinear el documento con las cinco imágenes de
referencia y con la implementación de D11.
Actualizado el 2026-11-21: el dueño decidió conservar únicamente el diseño
oscuro original y retirar el modo claro y los paneles blancos.
Actualizado el 2026-11-28 (**Épica E8 — Elevación visual Tri-OS Pro**): se
conserva la identidad oscura de alto contraste inspirada en los tres sistemas
operativos (Windows, Ubuntu, macOS) elevando tipografía, materiales por sistema,
transiciones entre secciones y disciplina de movimiento.
Actualizado el 2026-12-03 (**Épica E9 — Rediseño Mobile-First y experiencia
táctil nativa**): se optimiza la experiencia móvil (`<= 767 px`) con dock táctil
inferior, portada compacta y `#contacto` unificado.
Actualizado el 2027-01-01 (**E13-08**, `#159`): el documento describe la portada
interactiva, la galería de proyectos, Sobre mí y Contacto actuales. El dueño
decidió ese día las reglas que la web y la guía contaban de forma distinta. Las
correcciones pendientes de la web están en la sección 12 y lo sustituido, en la 13.

**Este documento manda en lo visual y estructural.** `content.md` manda en los
datos reales, enlaces y privacidad.

Origen del concepto: las **cinco imágenes de referencia del dueño**, guardadas en
`docs/referencias/` como material local (ignoradas por Git, no se publican). Son
material histórico y no sirven para deshacer el diseño actual:

1. `01-hero-ondas.png` — hero con nombre, ondas de luz y tarjeta de perfil.
2. `02-proyectos.png` — sección 01 / Proyectos.
3. `03-sobre-mi.png` — sección 02 / Sobre mí, con pingüino Ubuntu.
4. `04-certificaciones-contacto.png` — sección 03 / Formación y certificaciones y avance de contacto.
5. `05-ultimapagina.png` — sección 04 / Contacto en dos columnas y pie.

El código de `docs/codigoshtml/` también es material local de la primera versión
(SVG, medidas, composiciones e iconos). No se publica ni se copia literalmente,
porque usa otra tipografía, cinco páginas separadas y algunos textos que no
existen en el CV.

## 1. Sujeto y trabajo del sitio

- **Sujeto:** Jesús David Velásquez Mercado, desarrollador backend y estudiante de Ingeniería de Sistemas y Computación. Diseña APIs, modela bases de datos e integra servicios web con Python y SQL; también desarrolla interfaces con React, JavaScript y Flutter.
- **Audiencia:** reclutadores técnicos y líderes de ingeniería que revisan el perfil en menos de un minuto.
- **Trabajo principal:** que en 30 segundos entiendan qué hace, con qué tecnologías trabaja y cómo contactarlo.
- **Estructura:** una sola página con **scroll vertical hacia abajo**, cabecera fija y cinco anclas: Inicio, Proyectos, Sobre mí, Certificaciones, Contacto. Hasta `767 px`, la navegación pasa a un dock inferior.

## 2. Concepto

Una frase: *un portfolio nocturno atravesado por ondas de luz: azul para actuar, cobre para aprender, champán para respaldar.*

Tres adjetivos: nocturno, luminoso, directo.

El fondo es casi negro azulado y cada sección se distingue por una onda o un
wallpaper de luz con color propio. La página se lee de arriba abajo como una sola
historia: quién soy, qué construyo, qué me respalda y cómo hablar conmigo.

## 3. Estructura y contenido

Los textos definitivos están en `index.html` (español) y `en/index.html`
(inglés), con la misma estructura, clases e identificadores. Este documento
describe la composición y las reglas; no repite las descripciones, aportes ni
tecnologías de los proyectos. Ninguna etiqueta de sección lleva número; el deck
conserva su propia numeración.

### Navegación superior (todas las secciones)

- Marca: `JV` a la izquierda, en blanco, dentro de un marco de cristal.
- Enlaces a la derecha: `Inicio`, `Proyectos`, `Sobre mí`, `Certificaciones`, `Contacto`, seguidos del selector `ES / EN`.
- Estado activo: texto blanco y subrayado corto y centrado en el color de acento de la sección visible (`--acento-nav`).
- Barra fija, transparente al inicio; con el scroll toma un fondo oscuro translúcido y una línea divisoria inferior tenue (`.cabecera--compacta`).
- Cabecera de 72 px (64 px hasta `767 px`) y contenedor compartido con la portada
  de un máximo de 80rem (1280 px). Enlaces de al menos 44 × 44 px. Las anclas
  dejan 16 px bajo la cabecera.
- De `768` a `1023 px`, menú desplegable con fondo oscuro sólido y separación de
  8 px respecto a la cabecera. Admite scroll en pantallas bajas; cierra con
  Escape, al elegir una sección, al salir con Tab o al pulsar fuera. La entrada
  respeta movimiento reducido.
- Hasta `767 px` no hay menú: la barra muestra `JV` y el selector de idioma, y un
  dock inferior (`.dock-movil`) lleva a las cinco secciones. El destino activo
  muestra su texto y el acento de la sección; los objetivos miden al menos 44 px.
  El dock se oculta con el visor de certificados abierto, sin JavaScript y al imprimir.
- Un único diseño oscuro, con fondos de color propios en cada sección.

### Portada (`#inicio`) — acento azul

- Dos columnas desde `768 px`: presentación a la izquierda y «Entornos interactivos» a la derecha. Hasta `767 px`, una sola columna con la presentación primero.
- Presentación, en este orden: retrato con rol y ubicación; nombre; descripción breve; tres tecnologías (`Python`, `SQL`, `Docker`); y acciones.
- Titular: `Jesús David` y `Velásquez Mercado`, en dos líneas. Es el único `h1`; el nombre completo va en un texto para lectores de pantalla y las dos líneas visibles llevan `aria-hidden`.
- Retrato: foto real, sin filtros, en formato cuadrado con esquinas redondeadas (`assets/foto-224.webp`).
- Acciones: `Ver proyectos` (botón primario, ancla a `#proyectos`) y `Descargar CV` (botón secundario, descarga directa del PDF ATS del idioma de la página). Desde `768 px` se suman los iconos de GitHub y LinkedIn.
- Entornos interactivos (`.tri__entornos`): tres ventanas, **Windows**, **Linux** y **macOS**, que son botones con `aria-pressed`. Cada una cambia el fondo de la portada por la escena de su sistema. Pulsar de nuevo, Escape o un clic fuera devuelve el ambiente mixto. La elección se recuerda durante la sesión y se anuncia a los lectores de pantalla.
- La ventana de Linux simula una terminal: al activarla escribe un comando con su resultado (sección 5b).
- Pie de la portada, desde `768 px`: disponibilidad con punto verde (ancla a `#contacto`) a la izquierda y `Explorar proyectos` a la derecha. En móvil, la disponibilidad va junto a la ubicación.
- La portada ocupa la primera pantalla (`min-height: 100svh`). Su contenido cabe entero en 1024 × 768, 1280 × 720, 360 × 800 y 390 × 844, en español y en inglés (medido el 2027-01-01).
- Fondo: capas de luz hechas con CSS, en azul, ciruela y coral para el ambiente mixto, y una escena por sistema. El texto vive sobre una zona oscura para conservar contraste.

### Proyectos (`#proyectos`) — acento azul

- Encabezado: icono de cuadrícula, titular `Proyectos` e introducción de una frase.
- Fondo: pliegues azules en SVG, quietos.
- Contenedor compartido `--ancho-contenido` (`80rem` / `1280 px`), alineado con la cabecera y la portada.
- Cinco proyectos en dos vistas de la misma sección: **galería** y **detalle**.

**Galería.** Dos columnas desde `1024 px`: vista previa a la izquierda (portada
16:9, categoría, título, frase breve y `Ver proyecto`) y lista de cinco filas a
la derecha (título, categoría, miniatura y flecha). Hasta `1023 px`, la lista va
debajo de la vista previa. Con ratón o teclado, la fila activa cambia la vista
previa; al pulsarla o tocarla se abre la ficha del proyecto.

**Detalle.** Cinco pestañas en la parte superior (fila con desplazamiento
horizontal en móvil) y una ficha en dos columnas desde `1024 px`, una hasta
`1023 px`:

- Izquierda: tipo de proyecto y fechas, estado, título, descripción, nota opcional y `Mi aporte`.
- Derecha: portada 16:9, tecnologías y acciones. Un proyecto con repositorio público lleva el botón `Ver repositorio`, y puede sumar un segundo enlace real; uno sin repositorio público muestra una nota que lo dice.
- Pie: `Todos los proyectos` y el siguiente proyecto.

Comportamiento:

- Cada ficha tiene su propia dirección (`#caso-…`), que se puede compartir y funciona con Atrás y Adelante.
- Al abrir una ficha, el foco pasa a su título. Escape o `Todos los proyectos` vuelven a la galería con el foco en la fila de origen.
- Las pestañas admiten flechas, Inicio y Fin.
- Sin JavaScript se muestran las cinco fichas completas, sin galería ni pestañas.

Las portadas son ilustraciones, nunca capturas presentadas como reales.

### Sobre mí (`#sobre-mi`) — acento cobrizo, con oro en la navegación

- Etiqueta: `Sobre mí` con icono monocromo de pingüino Tux (`#icono-tux-marca`).
- Titular: `Desarrollo backend`, con la segunda palabra en degradado.
- Presentación a la izquierda: biografía de dos párrafos y atajos a `Trayectoria` y `Habilidades`.
- Ilustración a la derecha: pingüino Tux vectorial, decorativo (`aria-hidden`), con ondas circulares (ancho máximo `21rem` en escritorio). De `768` a `1023 px` va debajo de la presentación, con `14.5rem`; hasta `767 px` queda detrás del texto, atenuado.
- **Trayectoria** (`#trayectoria`): tres hitos (Ingeniería, Investigación y Liderazgo) en una línea de tiempo, horizontal desde `1024 px` y vertical hasta `1023 px`. El hito de investigación abre la ficha de Savio AI.
- **Habilidades técnicas** (`#habilidades`): doce habilidades en dos grupos, `Backend y datos` y `Frontend, móvil y flujo`, sin barras ni porcentajes. Debajo, una línea con los idiomas.
- Contenedor compartido `--ancho-contenido` (`80rem` / `1280 px`).
- Fondo: facetas vino, coral y violeta en SVG, inspiradas en el wallpaper de Ubuntu.

### Formación y certificaciones (`#certificaciones`) — acento champán

- Etiqueta: `CREDENCIALES` (EN: `CREDENTIALS`) con icono monocromo de Apple (`#icono-apple`) y barra horizontal en el acento de la sección (`#e9b8a8`).
- Titular: `Formación y certificaciones` (EN: `Training and certifications`).
- Subtítulo: `Certificaciones técnicas en inteligencia artificial, ciencia de datos y desarrollo backend.` (EN: `Technical certifications in artificial intelligence, data science, and backend development.`).
- Ventana tipo Finder con título `Certificados` (EN: `Certificates`), alineada al contenedor compartido de `80rem`, sin filtros ni paginación: siempre muestra las cinco certificaciones en vista de lista.
- Jerarquía y orden de las cinco en ambos idiomas (tres destacadas y dos secundarias separadas por una línea más visible):
  1. `Programación Nivel Intermedio` / `Intermediate Programming` (destacada).
  2. `Análisis de Datos Nivel Intermedio` / `Intermediate Data Analysis` (destacada).
  3. `GCI World April 2026` (destacada), con «Fundamental Theories and Implementations of Data Science» como descripción debajo y emisor sin repetir «GCI World».
  4. `Curso de Supabase. Backend as a Service (BaaS) desde cero` / `Supabase: Backend as a Service (BaaS) from Scratch` (secundaria).
  5. `AI Literacy` (secundaria).
- Datos separados en un `<dl>` (fecha y duración; si la duración no consta, no se muestra). Desde `1024 px`, los encabezados «Nombre», «Fecha» y «Duración» (`aria-hidden="true"`) aparecen una sola vez en una barra superior, y cada fila alinea «Verificar» (cuando aplica) a la izquierda de «Ver imagen» a la derecha. De `768` a `1023 px`, la disposición sigue el esquema móvil con «Ver imagen» visible y «Verificar» debajo. Hasta `767 px`, «Ver imagen» muestra solo el icono de imagen en un botón de `44 × 44 px` con etiqueta accesible.
- El visor recorre las cinco certificaciones con `Anterior`, `Siguiente` y las flechas del teclado. Muestra la posición, enlaza al original y devuelve el foco al control de origen al cerrar; «Verificar» abre el enlace externo en una pestaña nueva sin abrir el visor.
- Al abrir el sitio sin JavaScript se muestran las cinco filas con sus enlaces directos a las imágenes y los enlaces de verificación. La versión impresa también muestra las cinco y las URL de verificación.
- Fondo: escena del Golden Gate al atardecer en `assets/fondos/certificaciones-puente.webp` con tres olas SVG en la bahía (`assets/fondos/certificaciones.webp` queda solo para el deck). Opacidad de `.certificaciones__escena` por ancho: `0,34` hasta `767 px`, `0,5` en `768–1023 px` (con subtítulo limitado a `max-width: 42vw` de `768` a `1439 px`) y `0,94` desde `1024 px`.

La imagen 04 incluía un certificado de "Habilidades de Investigación" que no
existe en `content.md`. No se inventa: se mantienen los cinco documentos del sitio.

### Contacto (`#contacto`) — acento azul, dos columnas

- Etiqueta: `CONTACTO` (EN: `CONTACT`) con icono de correo y barra horizontal.
- Titular: `¿Hablamos?`, con una introducción breve.
- Acciones: `Descargar CV (PDF)` y disponibilidad con punto verde. Debajo, una frase de cierre.
- Columna derecha, tres canales con icono:
  1. `Correo` — dirección visible, enlace `mailto:` real y botón **Copiar** con confirmación visual y anuncio accesible. Sin JavaScript, el botón no aparece y el enlace sigue funcionando.
  2. `LinkedIn` — URL real.
  3. `GitHub` — URL real.
- Dos columnas desde `1024 px` y una hasta `1023 px`.
- Fondo: tres capas de luz hechas con CSS, en azul, ciruela y coral, con fundido hacia `--color-lienzo` para enlazar con el pie.
- Contenedor compartido `--ancho-contenido` (`80rem` / `1280 px`) en `#contacto` y `.pie`; altura mínima proporcionada en escritorio (`clamp(34rem, 66dvh, 42rem)`).

### Pie de página

- Línea divisoria superior tenue.
- `JV` en marco de cristal a la izquierda, también en móvil (`44 × 44 px`).
- `Jesús David Velásquez Mercado` y `Desarrollo de software`, separados por líneas verticales en escritorio.
- `Volver al inicio ↑` a la derecha (ancla a `#inicio`).
- En móvil, el pie deja espacio libre para el dock inferior.

## 4. Paleta

### Oscuro (tema canónico y por defecto)

| Token | Valor | Uso |
|---|---|---|
| noche | `#070b14` | fondo |
| superficie-2 | `rgb(12 20 38 / 88%)` | cabecera sin JavaScript |
| mica | `rgb(14 23 42 / 76%)` | botón de menú y botón secundario |
| mica fuerte | `rgb(12 20 38 / 90%)` | cabecera compacta |
| blanco | `#f5f6f8` | texto principal |
| plata | `#c8ccd4` | párrafos |
| gris | `#94a3b8` | subtítulos y metadatos |
| azul | `#2b72fb` | enlace de salto al contenido y texto seleccionado |
| azul-claro | `#60a5fa` | foco e indicador de navegación de Proyectos, Contacto e Inicio (este cambia con la escena de la portada) |
| oro | `#f2c94c` | indicador de navegación de Sobre mí |
| cobrizos | `#e9a876`, `#e8a06f`, `#f0a46e` | etiqueta, textos destacados y enlaces de Sobre mí |
| champán | `#e9b8a8` | acento de Certificaciones |
| coral | `#f06464` | mensaje de error de `404.html` |
| verde | `#99e1ba` | punto de disponibilidad |
| borde | `#26314a` | bordes neutros |

### Decisión de tema (2026-11-21)

Se conserva únicamente el tema oscuro. El control de cambio de tema, la
preferencia guardada y las reglas del modo claro se retiran. Esa decisión no
cambió los fondos, colores, ilustraciones ni composición de entonces.

### Contraste medido (WCAG)

La regla: ningún par texto/fondo o texto/superficie por debajo de 4.5:1, incluido
el texto que cruza las ondas. `scripts/audit_ui.py` mide por muestreo el titular y
la introducción de Contacto; los demás pares se verifican en la implementación.
Las ondas se mantienen detrás del texto con un velo de contraste y los
resplandores evitan las crestas más luminosas.

### Ondas y wallpapers

- Portada: capas CSS en azul, ciruela y coral para el ambiente mixto, y una escena propia para Windows, Linux y macOS.
- Proyectos: SVG de 1536 × 1024 con pliegues azules.
- Sobre mí: SVG de 1536 × 1024 con facetas vino, coral y violeta; el pingüino Tux va aparte, como ilustración.
- Formación y certificaciones: puente Golden Gate al atardecer en `assets/fondos/certificaciones-puente.webp` con tres olas SVG en la bahía (opacidades por ancho en la sección 3).
- Contacto: tres capas CSS en azul, ciruela y coral.
- `assets/fondos/certificaciones.webp` y `assets/fondos/contacto.webp` solo se usan en el deck. Ninguna imagen privada de `docs/referencias/` se publica.

## 5. Tipografía

Tres roles tipográficos claros (actualizado en **E8-01**):

- **Plus Jakarta Sans** (`--fuente-display`): todos los títulos (`h1` a `h4`), con tracking negativo para armonizar con las curvas orgánicas de las ondas: de `-0.04em` a `-0.01em` según el tamaño (`h4`, sin tracking). Los titulares más grandes van más cerrados: en la portada, `-0.068em` el nombre (`-0.055em` en móvil) y `-0.05em` el apellido; en Contacto, `-0.055em`.
- **Inter** (`--fuente-principal`): párrafos, navegación, descripciones, fechas y controles de interfaz.
- **JetBrains Mono** (`--fuente-mono`): metadatos técnicos reales (etiquetas de sección, chips de stack y datos).

Las tres familias están autohospedadas en `assets/fonts/` en formato WOFF2 con `font-display: swap`, `unicode-range` latin y licencias **OFL-1.1** verificadas (`OFL-PlusJakartaSans.txt`, `OFL-Inter.txt`, `OFL-JetBrainsMono.txt`), sin fuentes base64 ni peticiones a terceros.

## 5b. Sistema visual Tri-OS Pro (Épica E8)

Aprobado por el dueño el 2026-11-28: se conserva la identidad oscura de alto contraste inspirada en los tres sistemas operativos (**Windows**, **Ubuntu**, **macOS**), elevando su acabado mediante materiales consistentes, transiciones continuas y movimiento sobrio:

- **Lienzo único continuo (`--color-lienzo: #070b14`):** las cinco secciones y el pie de página comparten la misma base nocturna y se enlazan mediante degradados atmosféricos superior e inferior (`--fundido-superior` y `--fundido-inferior` en `z-index: 1`, sobre el fondo en `0` y debajo del contenido en `2`), eliminando cortes horizontales secos sin restar contraste al texto.
- **Arquitectura de materiales por sistema operativo:**
  - **Cabecera, portada y Proyectos — Fluent / Windows 11 Mica:** superficies translúcidas frías (`--superficie-mica`, `--superficie-mica-fuerte`), borde reactivo azul (`--borde-mica-hover`) y luz superior de `1 px` (`--luz-especular-suave`). Las ventanas de la portada adoptan el material de su propio sistema.
  - **Sobre mí — Ubuntu / Yaru Dark refinado:** fondo facetado vino con texto, líneas y nodos cálidos, sin tarjetas. La terminal de `404.html` usa la misma familia (`--superficie-ubuntu-fuerte`, `--borde-ubuntu`).
  - **Certificaciones — macOS Golden Gate Dusk (E8-05, actualizado en E14-02):** paleta cálida ciruela-bronce-champán (`#14111b` → `#2f202a`, acento `#e9b8a8` unificado con la cabecera) con arte optimizado del Golden Gate en la esquina superior derecha (`assets/fondos/certificaciones-puente.webp`, 15.3 KB, fundido por máscara y opacidad por ancho de `0,34` / `0,5` / `0,94`) y capa SVG de tres olas en el agua de la bahía animadas una sola vez (`4,8 s`, `prefers-reduced-motion` respetado), ventana Finder ahumada (`rgb(34 26 36 / 88%)`), controles macOS con separador vertical, vista de lista sin filtros ni paginación (tres filas destacadas y dos secundarias con acciones «Ver imagen» y «Verificar») y visor `<dialog>` armonizado. Sin enlace redundante inferior.
  - **Contacto y Pie — Síntesis Tri-OS:** capas de luz azul, ciruela y coral con fundido limpio hacia `--color-lienzo`; tarjetas de canal en cristal oscuro con correo visible (`jvelasquez.dev@gmail.com`) y botón dedicado **Copiar** en `app.js`, con confirmación visual y anuncio accesible vía `aria-live="polite"`; **Descargar CV (PDF)** al cierre del recorrido y pie editorial con monograma `JV` en marco de cristal y botón `Volver al inicio ↑` con micro-desplazamiento solo en hover/focus.
- **Cabecera (E8-02):** monograma `JV` en marco de cristal, indicador activo luminoso centrado por acento de sección y selector `ES / EN` en píldora translúcida sobria (`>= 44 × 44 px`).
- **Portada Tri-OS (2026-12-04, ampliada el 2026-12-06):** los tres sistemas son ventanas que cambian la escena completa. El acento de la portada acompaña a la escena: `#cee2ff` en el ambiente mixto, `#c2e4ff` en Windows, `#ffd8ac` en Linux y `#ffd5e1` en macOS.
- **Proyectos (2026-12-08):** galería con vista previa y ficha por proyecto, las dos con portadas ilustradas 16:9. Los controles macOS quedan reservados a la ventana de macOS de la portada y a `#certificaciones`.
- **Sobre mí (2026-12-08):** biografía concisa, línea de tiempo de tres hitos y las doce habilidades reales de `content.md` agrupadas, sin barras ni porcentajes. En móvil, la lectura va por delante del arte decorativo.
- **Disciplina de movimiento (E8-01, actualizado en E4-09 / #141 para WCAG 2.2.2):**
  - Se retiran los rebotes infinitos en flechas de continuar/volver y se reemplazan por micro-desplazamientos táctiles en `:hover` y `:focus-visible` (`--transicion-rapida: 180ms cubic-bezier(0.22, 1, 0.36, 1)`).
  - Ninguna animación automática supera `5 s` ni se repite sin fin: los fondos lentos de Proyectos, Sobre mí, Certificaciones y Contacto quedan quietos (como en movimiento reducido); Tux y sus ondas ejecutan un único ciclo de `4,8 s` al 75 % de amplitud con pausa fuera de vista y fin en reposo; las tres olas de Certificaciones recorren un tramo acortado de `4,8 s` con frenado (`ease-out`, `forwards`) sin superar la velocidad original y pueden repetirse al reentrar en la sección.
  - La terminal de la portada permanece fija al cargar con el comando inicial del HTML y escribe un único comando con su resultado (`<= 5 s`) cada vez que el usuario activa la ventana de Linux; si sale de vista a mitad se completa sin animar, con `prefers-reduced-motion: reduce` actualiza sin escritura letra a letra y restaurar Linux desde sesión no la dispara.
  - `prefers-reduced-motion: reduce` y `.no-js` permanecen intactos.

## 6. Componentes

- **Layout full-bleed:** los fondos llegan a los bordes. El contenido se alinea con `--ancho-contenido` (`80rem`) y un padding lateral de `clamp(1.25rem, 4.5vw, 4.5rem)`.
- **Portada:** dos columnas desde `768 px` (`.97fr` / `1.03fr`) y una hasta `767 px`.
- **Grillas:** desde `1024 px`, galería de proyectos `1.24fr` / `1fr`, ficha `1.06fr` / `1fr`, Sobre mí `1.08fr` / `0.92fr` y Contacto `1.12fr` / `1fr`; una columna hasta `1023 px`. Certificaciones usa una vista de lista en filas (columnas desde `1024 px` y disposición móvil hasta `1023 px`). Los párrafos conservan su ancho de lectura.
- **Botón primario:** fondo claro y texto oscuro. En la portada, el fondo es el acento de la escena (`--tri-accent`, `#cee2ff` en el ambiente mixto) con texto `#122039`; en las fichas, `rgb(242 247 255 / 94%)` con texto `#0b1630`; en Contacto, `#cee2ff` con texto `#122039`. Radio de 8 a 14 px. `404.html` todavía usa un degradado azul con texto blanco.
- **Botón secundario:** contorno fino claro, fondo oscuro, texto claro.
- **Chip de tecnología:** radio de 6 px, fondo oscuro, borde fino y texto mono, sin icono.
- **Tarjeta:** radio ~14-18 px, fondo translúcido, borde fino, sin sombras pesadas.
- **Estado del proyecto:** píldora con punto. Azul para lo que está en marcha (`data-tono="azul"`) y verde para lo terminado o publicado (`data-tono="verde"`).
- **Ventana de formación y certificaciones:** contenedor tipo Finder con barra de puntos, título y lista jerarquizada de certificados (sin filtros ni paginación).
- **Galería de proyectos:** vista previa 16:9 y cinco filas con miniatura; la fila activa se marca con una línea lateral azul.
- **Ficha de proyecto:** pestañas (la activa, con fondo azul), estado, aporte, portada, tecnologías y acciones. Las portadas son decorativas y se ocultan en impresión.
- **Ventanas de la portada:** botones con cabecera, ilustración en CSS y leyenda; las ilustraciones llevan `aria-hidden`.
- **Línea de tiempo:** nodos circulares con icono unidos por una línea.
- **Dock móvil:** barra flotante inferior con cinco destinos, solo hasta `767 px`.
- **Foco:** contorno de 2 px, nunca se elimina.

## 7. Movimiento

- Sin parallax ligado al scroll ni scroll-jacking. El scroll sigue siendo vertical y predecible.
- El nombre de la portada entra letra a letra al cargar (0,6 s por letra, con 32 ms entre letras, en menos de 2 s). Sin JavaScript o con movimiento reducido se ve desde el principio. Los demás bloques entran con desplazamiento corto y opacidad (máximo 0.7 s).
- Ningún movimiento automático se repite sin fin. En la portada, las ondas de luz derivan una vez durante 4,8 s cuando se muestra su escena y quedan quietas; en las demás secciones no se mueven solas. Hacen un único gesto de 4,8 s Tux y sus ondas circulares, mientras Sobre mí está a la vista, y las tres olas de Certificaciones, que se repiten al volver a la sección (con JavaScript, empiezan a menos de 128 px del viewport). Las ondas de la portada y de Contacto también siguen ligeramente al ratón; las de la portada, además, al giroscopio del móvil.
- Punto de disponibilidad de la portada con un pulso suave de 3,6 s que termina solo. Las flechas no rebotan: se desplazan unos píxeles en hover y foco.
- Cambiar de escena en la portada o de vista en Proyectos usa transiciones breves, siempre por una acción de la persona.
- Elevación al pasar el puntero, con borde o fondo más claro:
  - Botones e iconos de la portada y de las fichas: 1 px.
  - `Descargar CV (PDF)`, tarjetas de Contacto y nodos de la línea de tiempo: 2 px.
  - Ventanas de la portada: 3 px. La seleccionada queda a 4 px, o a 2 px en móvil, donde pasar por encima no la mueve.
- Revelado por scroll con `IntersectionObserver`, una sola vez, solo en cabeceras y bloques, y sin cambiar dimensiones.
- Fallback sin JavaScript: todo visible.
- `prefers-reduced-motion`: sin animaciones, transiciones ni scroll suave.
- El scroll es suave con `scroll-behavior: smooth` y `scroll-padding-top` para la barra fija.

## 8. Decisiones de integridad

- **Repositorio solo si es público:** la ficha de un proyecto muestra `Ver repositorio` únicamente cuando existe un repositorio público. Si no lo hay, lo dice con una nota y no lleva botón.
- **Portadas ilustradas:** las imágenes de los proyectos son ilustraciones, no capturas de pantalla.
- **Estado y aporte reales:** cada ficha indica el estado del proyecto y reserva un apartado para el aporte propio.
- **`Descargar CV` descarga el PDF del idioma de la página:** `assets/cv-jesus-velasquez.pdf` o `assets/cv-jesus-velasquez-en.pdf`, en formato ATS de 1 página y solo con los datos públicos aprobados.
- **Entornos como ambientes:** Linux, macOS y Windows se muestran como ambientes visuales, no como experiencia verificada.
- **Certificaciones con nombres completos reales** de `content.md`, sin abreviar; en GCI World se admite el nombre corto («GCI World April 2026») con el resto del título oficial como descripción debajo. Los bootcamps no llevan enlace de verificación.
- **h1 = nombre completo en la portada**; el `title`, el JSON-LD y el pie conservan el nombre.
- **Foto real:** el sitio usa la foto aprobada en `content.md` (`assets/foto.webp`), servida en la portada como `assets/foto-224.webp` y sin filtros.
- **Emblema decorativo:** la silueta de Apple junto a la etiqueta de Certificaciones es un adorno; los certificados y sus enlaces son reales.
- **Sin enlaces inventados:** los botones y filas de contacto usan las URLs reales de `content.md`.

## 9. Verificación de la dirección

- [x] Scroll vertical único con cabecera fija y dock inferior en móvil.
- [x] Cinco anclas: inicio, proyectos, sobre-mi, certificaciones, contacto.
- [x] Ondas de luz por sección, detrás del texto.
- [x] Un solo `h1`; jerarquía h2/h3 correcta.
- [x] Contraste AA en el diseño oscuro, incluido el texto sobre ondas.
- [x] Teclado completo: menú, entornos de la portada, galería y fichas de proyectos, lista y visor de certificados, volver arriba.
- [x] Impresión A4 sin ondas, navegación, portadas ni controles; los enlaces a repositorios se conservan como texto.
- [x] Sin contenido inventado: los datos salen de `content.md`.
- [x] Diseño oscuro único, por decisión del dueño el 2026-11-21.
- [x] Aprobación visual de la primera versión por el dueño (validada en D11 `#53` y revalidada en D9 `#50`), antes de los rediseños de diciembre de 2026.

## 10. Referencias

- Cinco imágenes del dueño (2026-11-10): origen histórico del concepto; solo locales en `docs/referencias/`, ignoradas por Git y no publicadas.
- `docs/codigoshtml/` (2026-11-11): material local de la primera versión; no se publica ni se commitea.
- `bchiang7/v4` (MIT): superada por el diseño propio; su crédito se retira del pie y queda en el historial del repositorio.
- Plus Jakarta Sans: OFL-1.1 (`github.com/tokotype/PlusJakartaSans`).
- Inter: OFL-1.1 (`github.com/rsms/inter`).
- JetBrains Mono: OFL-1.1 (`github.com/JetBrains/JetBrainsMono`).
- Reveal.js 6.0.2 (MIT): vendorizado localmente en `vendor/reveal/` para el deck independiente en `deck/` (`D10 #52`).
- Skills: `frontend-design` (Apache 2.0), `ui-ux-pro-max` (MIT), `taste-skill`, `web-design`, `web-interface-guidelines` en `.claude/skills/`.

## 11. Alternativas descartadas

- **Portfolio técnico nocturno (Brittany Chiang)**: implementada en `bcc373a`; el dueño definió una dirección propia a partir de sus imágenes. El crédito visible se retira.
- **Cianotipo**: revertida en `2847675`.
- **Signal dossier** y **Editorial cobalto**: descartadas antes de implementarse.
- **Copiar literalmente `docs/codigoshtml/`:** descartado por usar Lato, cinco páginas, fuentes base64 y textos que no existen en el CV.

## 12. Estado

- El sitio está publicado en GitHub Pages desde la rama `main` (`#32`, cerrado el 2026-11-14).
- El deck independiente vive en `deck/`, con Reveal.js vendorizado en `vendor/reveal/` y exportación con `?print-pdf`.
- Las épicas de diseño D0–D11, E7, E8 y E9 están cerradas. Sus medidas y capturas corresponden a la fecha de cada auditoría, en `docs/auditorias/`.
- `docs/referencias/` (las imágenes) y `docs/codigoshtml/` están ignorados por Git y no se publican.

Correcciones pendientes de la web ([#161](https://github.com/Jesus-engineer/My-Resume-Web/issues/161)), que aún no sigue este documento en tres puntos:

- Los títulos de Proyectos y Sobre mí deben salir en Plus Jakarta Sans.
- Las etiquetas de Certificaciones y Contacto deben perder el número.
- El retrato de la portada debe mostrarse sin filtros.

## 13. Historial

Composiciones sustituidas. Ya no están en la web y no sirven como guía.

- **2026-11-10 a 2026-11-28, primera versión (D11, E7):** portada con tarjeta de perfil, fondo SVG de ondas y bloque «Herramientas y entornos»; proyectos en grilla con maquetas en CSS; bloque de entornos en Sobre mí; y Contacto con fondo WebP. La auditoría E7-03 (2026-11-21) midió 850.08 px de alto en la portada española en 360 × 800.
- **2026-11-28, E8:** dos proyectos a ancho completo y dos en un par 50/50, tarjetas cálidas y cuatro hitos en Sobre mí, y ondas SVG en Contacto.
- **2026-12-03, E9:** carrusel táctil de proyectos y pestañas `Perfil`, `Trayectoria` y `Habilidades` en móvil. La altura móvil bajó entre 39.9 % y 43.1 % frente a E8 (`docs/auditorias/e9/README.md`). El dock inferior sigue vigente.
- **2026-12-04 y 2026-12-06:** la portada interactiva y el Contacto actual sustituyen a los de E8 y E9; el dock recibe su aspecto actual.
- **2026-12-08:** la galería con fichas sustituye al carrusel y a la grilla; la línea de tiempo sustituye a las tarjetas y pestañas de Sobre mí.
- **2026-12-22, E4-09 (`#141`):** se retiran las animaciones automáticas sin fin.
- **2026-12-26, E14-02:** Certificaciones pasa a lista jerarquizada, sin filtros ni paginación.
- **2027-01-01, E13-08 (`#159`):** el dueño decide que manda este documento y no las cinco imágenes, y actualiza las reglas de botones, estados, chips, colores, tipografía, elevación y etiquetas.
