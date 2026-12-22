// Interacciones del sitio: cabecera, menu movil, navegacion activa,
// filtros de certificaciones, revelado por scroll y visor accesible de
// certificados. Sin dependencias.

const raiz = document.documentElement;
const cabecera = document.querySelector('#cabecera');
const botonMenu = document.querySelector('.cabecera__menu');
const navegacion = document.querySelector('#navegacion');
const enlacesNav = [...document.querySelectorAll('.cabecera__enlace')];

/* ---------- Idioma de la pagina e interacciones compartidas ---------- */

const idiomaIngles = raiz.lang.toLowerCase().startsWith('en');
const textos = idiomaIngles
  ? {
    certificado: 'Certificate',
    certificacion: 'certification',
    certificaciones: 'certifications',
    de: 'of',
    copiar: 'Copy',
    copiado: 'Copied',
    correoCopiado: 'Email copied to clipboard',
    correoNoCopiado: 'Could not copy email automatically',
    proyecto: 'Project',
    todosProyectos: 'All projects gallery',
  }
  : {
    certificado: 'Certificado',
    certificacion: 'certificación',
    certificaciones: 'certificaciones',
    de: 'de',
    copiar: 'Copiar',
    copiado: 'Copiado',
    correoCopiado: 'Correo copiado al portapapeles',
    correoNoCopiado: 'No se pudo copiar el correo automáticamente',
    proyecto: 'Proyecto',
    todosProyectos: 'Galería de proyectos',
  };

// Las anclas compartidas conservan la seccion al cambiar entre rutas ES / EN.
const enlacesIdioma = [...document.querySelectorAll('[data-idioma]')]
  .map(enlace => ({ enlace, ruta: enlace.getAttribute('href') }));

function actualizarEnlacesIdioma() {
  for (const { enlace, ruta } of enlacesIdioma) enlace.setAttribute('href', ruta + window.location.hash);
}

window.addEventListener('hashchange', actualizarEnlacesIdioma);
actualizarEnlacesIdioma();

/* ---------- Menu movil ---------- */

let menuAbierto = false;

function abrirMenu() {
  if (!cabecera || !botonMenu) return;
  menuAbierto = true;
  cabecera.classList.add('cabecera--abierta');
  botonMenu.setAttribute('aria-expanded', 'true');
  const primerEnlace = navegacion ? navegacion.querySelector('a, button') : null;
  if (primerEnlace) primerEnlace.focus();
}

function cerrarMenu(devolverFoco = false) {
  if (!cabecera || !botonMenu) return;
  menuAbierto = false;
  cabecera.classList.remove('cabecera--abierta');
  botonMenu.setAttribute('aria-expanded', 'false');
  if (devolverFoco) botonMenu.focus();
}

if (botonMenu) {
  botonMenu.addEventListener('click', () => {
    if (menuAbierto) cerrarMenu();
    else abrirMenu();
  });

  document.addEventListener('keydown', evento => {
    if (evento.key === 'Escape' && menuAbierto) {
      evento.stopPropagation();
      cerrarMenu(true);
    }
  });

  document.addEventListener('click', evento => {
    if (!menuAbierto || !cabecera) return;
    if (!cabecera.contains(evento.target)) cerrarMenu();
  });

  document.addEventListener('focusin', evento => {
    if (menuAbierto && cabecera && !cabecera.contains(evento.target)) cerrarMenu();
  });

  for (const enlace of enlacesNav) {
    enlace.addEventListener('click', () => {
      if (menuAbierto) cerrarMenu();
    });
  }

  const mediaEscritorio = window.matchMedia('(min-width: 1024px)');
  const alCambiarAncho = evento => {
    if (evento.matches && menuAbierto) cerrarMenu();
  };
  if (typeof mediaEscritorio.addEventListener === 'function') {
    mediaEscritorio.addEventListener('change', alCambiarAncho);
  } else {
    mediaEscritorio.addListener(alCambiarAncho);
  }
}

/* ---------- Cabecera y enlace activo durante el desplazamiento ---------- */

const seccionesNavegables = enlacesNav
  .map(enlace => ({
    href: enlace.getAttribute('href'),
    enlace,
    enlaces: [
      enlace,
      ...document.querySelectorAll(`.dock-movil__enlace[href="${enlace.getAttribute('href')}"]`),
    ],
    seccion: document.querySelector(enlace.getAttribute('href')),
  }))
  .filter(({ seccion }) => seccion);

const dockMovil = document.querySelector('.dock-movil');
let frameDesplazamiento = null;
let geometriaNavegacion = null;
let altoVentana = 0;
let bloqueoDockHasta = 0;
let indiceActivo = Math.max(
  0,
  seccionesNavegables.findIndex(({ enlace }) => enlace.getAttribute('aria-current') === 'location')
);

function posicionarLuzDock(indice) {
  if (!dockMovil) return;
  const enlaceDock = seccionesNavegables[indice]?.enlaces.find(el => el.classList.contains('dock-movil__enlace'));
  if (!enlaceDock) return;
  const marcoDock = dockMovil.getBoundingClientRect();
  const marcoEnlace = enlaceDock.getBoundingClientRect();
  if (!marcoDock.width || !marcoEnlace.width) return;
  const centro = marcoEnlace.left - marcoDock.left + marcoEnlace.width / 2;
  dockMovil.style.setProperty('--dock-luz-x', `${centro.toFixed(1)}px`);
}

function sincronizarDock(indice) {
  if (!dockMovil) return;
  const idSeccion = seccionesNavegables[indice]?.seccion?.id;
  if (idSeccion) dockMovil.dataset.seccion = idSeccion;
  requestAnimationFrame(() => posicionarLuzDock(indice));
}

function activarSeccion(indice) {
  if (indice === indiceActivo) return;
  for (const enlace of seccionesNavegables[indiceActivo]?.enlaces ?? []) {
    enlace.removeAttribute('aria-current');
  }
  for (const enlace of seccionesNavegables[indice]?.enlaces ?? []) {
    enlace.setAttribute('aria-current', 'location');
  }
  indiceActivo = indice;
  sincronizarDock(indice);
}

sincronizarDock(indiceActivo);
if (dockMovil) {
  dockMovil.addEventListener('transitionend', evento => {
    if (evento.propertyName === 'max-width' || evento.propertyName === 'padding-left') {
      posicionarLuzDock(indiceActivo);
    }
  }, { passive: true });
  window.addEventListener('resize', () => posicionarLuzDock(indiceActivo), { passive: true });
}

for (const [indice, { enlaces }] of seccionesNavegables.entries()) {
  for (const enlace of enlaces) {
    if (!enlace.classList.contains('dock-movil__enlace')) continue;
    enlace.addEventListener('click', () => {
      bloqueoDockHasta = performance.now() + 720;
      activarSeccion(indice);
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        try { navigator.vibrate?.(6); } catch {}
      }
    });
  }
}

function medirNavegacion(desplazamiento) {
  const limite = (cabecera?.getBoundingClientRect().height ?? 0) + 24;
  geometriaNavegacion = {
    inicios: seccionesNavegables.map(({ seccion }) => seccion.getBoundingClientRect().top + desplazamiento - limite),
    altoDocumento: raiz.scrollHeight,
  };
  altoVentana = window.innerHeight;
}

function actualizarDesplazamiento() {
  frameDesplazamiento = null;
  if (observadorGeometria && !geometriaNavegacion) return;

  const desplazamiento = window.scrollY;
  if (!observadorGeometria && seccionesNavegables.length) medirNavegacion(desplazamiento);

  cabecera?.classList.toggle('cabecera--compacta', desplazamiento > 8);
  if (!geometriaNavegacion || performance.now() < bloqueoDockHasta) return;

  const { inicios, altoDocumento } = geometriaNavegacion;
  const alFinal = desplazamiento > 0 && desplazamiento + altoVentana >= altoDocumento - 2;
  let indice = 0;
  for (let i = 1; i < inicios.length; i++) {
    if (alFinal || desplazamiento >= inicios[i]) indice = i;
  }

  activarSeccion(indice);
}

function programarDesplazamiento() {
  if (frameDesplazamiento === null) frameDesplazamiento = requestAnimationFrame(actualizarDesplazamiento);
}

// ResizeObserver notifica después del layout. El scroll reutiliza estas medidas.
const observadorGeometria = window.ResizeObserver && seccionesNavegables.length
  ? new ResizeObserver(() => {
    medirNavegacion(window.scrollY);
    programarDesplazamiento();
  }) : null;

if (observadorGeometria) {
  for (const elemento of [cabecera, document.body, ...seccionesNavegables.map(({ seccion }) => seccion)]) {
    if (elemento) observadorGeometria.observe(elemento, { box: 'border-box' });
  }
} else {
  document.fonts?.ready.then(programarDesplazamiento);
  programarDesplazamiento();
}

window.addEventListener('scroll', programarDesplazamiento, { passive: true });
window.addEventListener('resize', () => {
  if (geometriaNavegacion) altoVentana = window.innerHeight;
  programarDesplazamiento();
});
window.addEventListener('hashchange', programarDesplazamiento);
window.addEventListener('pageshow', programarDesplazamiento);

/* ---------- Filtros y páginas de certificaciones ---------- */

const filtros = [...document.querySelectorAll('[data-filtro]')];
const certificaciones = [...document.querySelectorAll('.certificacion')];
const estadoFiltro = document.querySelector('#filtro-estado');
const paginacionCertificaciones = document.querySelector('.finder__paginacion');
const rangoCertificaciones = document.querySelector('.finder__rango');
const pasosCertificaciones = document.querySelectorAll('[data-finder-paso]');
const vistaCertificacionesMovil = window.matchMedia('(max-width: 767px)');
const certificadosPorPagina = 3;
let certificacionesFiltradas = certificaciones;
let paginaActual = 0;

function mostrarPaginaCertificaciones(pagina) {
  const total = certificacionesFiltradas.length;
  const paginas = vistaCertificacionesMovil.matches
    ? Math.max(1, Math.ceil(total / certificadosPorPagina)) : 1;
  if (pagina < 0 || pagina >= paginas) return;

  paginaActual = pagina;
  const paginar = paginas > 1;
  const inicio = pagina * certificadosPorPagina;
  const fin = paginar ? Math.min(inicio + certificadosPorPagina, total) : total;
  const visibles = certificacionesFiltradas.slice(inicio, fin);
  for (const tarjeta of certificaciones) tarjeta.hidden = !visibles.includes(tarjeta);

  if (!paginar && paginacionCertificaciones.contains(document.activeElement)) {
    filtros.find(boton => boton.getAttribute('aria-pressed') === 'true')?.focus({ preventScroll: true });
  }
  paginacionCertificaciones.hidden = !paginar;
  for (const boton of pasosCertificaciones) {
    const limite = boton.dataset.finderPaso === '-1' ? 0 : paginas - 1;
    boton.setAttribute('aria-disabled', String(pagina === limite));
  }
  const rango = inicio + 1 === fin ? String(fin) : `${inicio + 1}–${fin}`;
  const conteo = paginar ? `${rango} ${textos.de} ${total}` : total;
  rangoCertificaciones.textContent = paginar ? conteo : '';
  estadoFiltro.textContent = `${conteo} ${total === 1 ? textos.certificacion : textos.certificaciones}`;
  if (!observadorGeometria) programarDesplazamiento();
}

function mostrarPaginaDelCertificado(tarjeta) {
  const indice = certificacionesFiltradas.indexOf(tarjeta);
  const pagina = vistaCertificacionesMovil.matches
    ? Math.floor(Math.max(0, indice) / certificadosPorPagina) : 0;
  mostrarPaginaCertificaciones(pagina);
}

function aplicarFiltro(categoria) {
  for (const boton of filtros) {
    boton.setAttribute('aria-pressed', String(boton.dataset.filtro === categoria));
  }

  certificacionesFiltradas = certificaciones.filter(
    tarjeta => categoria === 'todos' || tarjeta.dataset.categoria === categoria
  );
  mostrarPaginaCertificaciones(0);
}

for (const boton of filtros) {
  boton.addEventListener('click', () => aplicarFiltro(boton.dataset.filtro));
}

for (const boton of pasosCertificaciones) {
  boton.addEventListener('click', () => mostrarPaginaCertificaciones(paginaActual + Number(boton.dataset.finderPaso)));
}

vistaCertificacionesMovil.addEventListener('change', () => {
  mostrarPaginaDelCertificado(document.activeElement?.closest('.certificacion'));
});
mostrarPaginaCertificaciones(0);

/* ---------- Movimiento al entrar en el área visible ---------- */

if ('IntersectionObserver' in window) {
  const observadorFondos = new IntersectionObserver(entradas => {
    for (const { target, isIntersecting } of entradas) {
      target.classList.toggle('fondo--fuera', !isIntersecting);
    }
  }, { rootMargin: '128px 0px' });

  for (const fondo of document.querySelectorAll('.hero__fondo, .seccion__fondo')) {
    fondo.classList.add('fondo--fuera');
    observadorFondos.observe(fondo);
  }
}

const elementosRevelar = [...document.querySelectorAll('.revelar')];
const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)');

if (elementosRevelar.length) {
  if (movimientoReducido.matches || !('IntersectionObserver' in window)) {
    for (const elemento of elementosRevelar) elemento.classList.add('visible');
  } else {
    for (const elemento of elementosRevelar) elemento.classList.add('revelar--oculto');

    const observador = new IntersectionObserver(
      entradas => {
        for (const entrada of entradas) {
          if (!entrada.isIntersecting) continue;
          entrada.target.classList.add('visible');
          observador.unobserve(entrada.target);
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 }
    );

    for (const elemento of elementosRevelar) observador.observe(elemento);
  }

  movimientoReducido.addEventListener('change', evento => {
    if (!evento.matches) return;
    for (const elemento of elementosRevelar) {
      elemento.classList.add('visible');
      elemento.classList.remove('revelar--oculto');
    }
  });
}

/* ---------- Visor accesible de certificados ---------- */

const visorCertificado = document.querySelector('#visor-certificado');

if (visorCertificado && typeof visorCertificado.showModal === 'function') {
  const imagen = visorCertificado.querySelector('.visor-certificado__imagen');
  const titulo = visorCertificado.querySelector('#visor-certificado-titulo');
  const original = visorCertificado.querySelector('.visor-certificado__original');
  const error = visorCertificado.querySelector('.visor-certificado__error');
  const cerrar = visorCertificado.querySelector('.visor-certificado__cerrar');
  const anterior = visorCertificado.querySelector('[data-visor-paso="-1"]');
  const siguiente = visorCertificado.querySelector('[data-visor-paso="1"]');
  const posicion = visorCertificado.querySelector('.visor-certificado__posicion');
  const estado = visorCertificado.querySelector('.visor-certificado__estado');
  const enlaces = [...document.querySelectorAll('[data-certificado]')];
  let enlaceOrigen = null;
  let recorrido = [];
  let indiceActual = 0;

  function mostrarCertificado(indice) {
    const enlace = recorrido[indice];
    if (!enlace) return;

    indiceActual = indice;
    const encabezado = enlace.closest('.certificacion')?.querySelector('h3');
    const nombre = encabezado?.textContent.trim() || textos.certificado;
    const conteo = `${indice + 1} ${textos.de} ${recorrido.length}`;
    titulo.textContent = nombre;
    posicion.textContent = conteo;
    estado.textContent = `${nombre}, ${conteo}`;
    anterior.setAttribute('aria-disabled', String(indice === 0));
    siguiente.setAttribute('aria-disabled', String(indice === recorrido.length - 1));
    original.href = enlace.href;
    imagen.alt = nombre;
    imagen.hidden = true;
    error.hidden = true;
    imagen.src = enlace.href;
  }

  for (const enlace of enlaces) {
    enlace.setAttribute('aria-haspopup', 'dialog');
    enlace.setAttribute('aria-controls', visorCertificado.id);
    enlace.addEventListener('click', evento => {
      if (
        evento.defaultPrevented ||
        evento.button !== 0 ||
        evento.ctrlKey ||
        evento.metaKey ||
        evento.shiftKey ||
        evento.altKey
      ) {
        return;
      }
      evento.preventDefault();
      enlaceOrigen = enlace;
      recorrido = enlaces.filter(item => certificacionesFiltradas.includes(item.closest('.certificacion')));
      mostrarCertificado(recorrido.indexOf(enlace));
      visorCertificado.showModal();
      raiz.classList.add('visor-abierto');
    });
  }

  function actualizarImagen() {
    if (!visorCertificado.open || !imagen.hasAttribute('src') || !imagen.complete) return;
    const cargada = imagen.naturalWidth > 0;
    imagen.hidden = !cargada;
    error.hidden = cargada;
  }

  imagen.addEventListener('load', actualizarImagen);
  imagen.addEventListener('error', actualizarImagen);
  cerrar.addEventListener('click', () => visorCertificado.close());

  for (const boton of [anterior, siguiente]) {
    boton.addEventListener('click', () => mostrarCertificado(indiceActual + Number(boton.dataset.visorPaso)));
  }

  visorCertificado.addEventListener('keydown', evento => {
    if (evento.defaultPrevented || evento.ctrlKey || evento.metaKey || evento.altKey) return;
    if (evento.key === 'ArrowLeft' || evento.key === 'ArrowRight') {
      evento.preventDefault();
      mostrarCertificado(indiceActual + (evento.key === 'ArrowLeft' ? -1 : 1));
    }
    if (evento.key !== 'Tab') return;
    if (evento.shiftKey && document.activeElement === cerrar) {
      evento.preventDefault();
      original.focus();
    } else if (!evento.shiftKey && document.activeElement === original) {
      evento.preventDefault();
      cerrar.focus();
    }
  });

  visorCertificado.addEventListener('click', evento => {
    if (evento.target !== visorCertificado) return;
    const limites = visorCertificado.getBoundingClientRect();
    const fuera =
      evento.clientX < limites.left ||
      evento.clientX > limites.right ||
      evento.clientY < limites.top ||
      evento.clientY > limites.bottom;
    if (fuera) visorCertificado.close();
  });

  visorCertificado.addEventListener('close', () => {
    raiz.classList.remove('visor-abierto');
    imagen.removeAttribute('src');
    imagen.hidden = true;
    if (enlaceOrigen && enlaceOrigen.isConnected) {
      const tarjeta = enlaceOrigen.closest('.certificacion');
      if (tarjeta?.hidden) mostrarPaginaDelCertificado(tarjeta);
      enlaceOrigen.focus({ preventScroll: true });
    }
    enlaceOrigen = null;
    recorrido = [];
  });
}

/* ---------- Copiar correo en contacto ---------- */

const botonCopiarCorreo = document.querySelector('[data-copiar]');
const estadoContacto = document.querySelector('#contacto-estado');

async function copiarAlPortapapeles(valor) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(valor);
      return true;
    } catch {
      // Continua con el respaldo clasico si Clipboard API no esta disponible.
    }
  }
  try {
    const campo = document.createElement('textarea');
    campo.value = valor;
    campo.setAttribute('readonly', '');
    campo.style.position = 'fixed';
    campo.style.opacity = '0';
    campo.style.pointerEvents = 'none';
    document.body.appendChild(campo);
    campo.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(campo);
    return Boolean(ok);
  } catch {
    return false;
  }
}

if (botonCopiarCorreo) {
  const etiquetaBoton = botonCopiarCorreo.querySelector('.contacto__copiar-texto');
  let temporizadorCopia = null;

  botonCopiarCorreo.addEventListener('click', async () => {
    const valor = botonCopiarCorreo.dataset.copiar || '';
    if (!valor) return;
    const copiado = await copiarAlPortapapeles(valor);

    if (temporizadorCopia) clearTimeout(temporizadorCopia);
    if (copiado) {
      botonCopiarCorreo.dataset.copiado = 'true';
      if (etiquetaBoton) etiquetaBoton.textContent = textos.copiado;
      if (estadoContacto) estadoContacto.textContent = `${textos.correoCopiado}: ${valor}`;
      temporizadorCopia = setTimeout(() => {
        delete botonCopiarCorreo.dataset.copiado;
        if (etiquetaBoton) etiquetaBoton.textContent = textos.copiar;
      }, 2200);
    } else if (estadoContacto) {
      estadoContacto.textContent = textos.correoNoCopiado;
    }
  });
}

/* ---------- Proyectos: galeria interactiva y vista de detalle ---------- */

const seccionProyectos = document.querySelector('#proyectos');
const detalleProyectos = seccionProyectos
  ? seccionProyectos.querySelector('[data-proyectos-detalle]')
  : null;
const barraTabsProyectos = seccionProyectos
  ? seccionProyectos.querySelector('.proyectos__tabs')
  : null;
const itemsGaleria = seccionProyectos
  ? [...seccionProyectos.querySelectorAll('[data-proyecto-item]')]
  : [];
const imagenesPreview = seccionProyectos
  ? [...seccionProyectos.querySelectorAll('[data-preview-img]')]
  : [];
const lienzoPreview = seccionProyectos
  ? seccionProyectos.querySelector('[data-preview-lienzo]')
  : null;
const previewCat = seccionProyectos
  ? seccionProyectos.querySelector('[data-preview-cat]')
  : null;
const previewTitulo = seccionProyectos
  ? seccionProyectos.querySelector('[data-preview-titulo]')
  : null;
const previewDesc = seccionProyectos
  ? seccionProyectos.querySelector('[data-preview-desc]')
  : null;
const previewEnlace = seccionProyectos
  ? seccionProyectos.querySelector('[data-preview-enlace]')
  : null;
const tabsCaso = seccionProyectos
  ? [...seccionProyectos.querySelectorAll('[data-caso-tab]')]
  : [];
const botonesVolverProyectos = seccionProyectos
  ? [...seccionProyectos.querySelectorAll('[data-proyectos-volver]')]
  : [];
const enlaceSiguienteProyecto = seccionProyectos
  ? seccionProyectos.querySelector('[data-proyectos-siguiente]')
  : null;
const tituloSiguienteProyecto = seccionProyectos
  ? seccionProyectos.querySelector('[data-proyectos-siguiente-titulo]')
  : null;
const estadoProyectos = document.querySelector('#proyectos-estado');

if (seccionProyectos && detalleProyectos && itemsGaleria.length && tabsCaso.length) {
  const mapaItems = new Map(
    itemsGaleria.map(item => [item.dataset.proyectoItem, item])
  );
  const ordenSlugs = itemsGaleria.map(item => item.dataset.proyectoItem);
  const slugsValidos = new Set(mapaItems.keys());
  let slugActivo = seccionProyectos.dataset.proyecto || itemsGaleria[0].dataset.proyectoItem;
  let retrocesoPendiente = false;

  // Los títulos reciben foco por código, sin entrar en el orden de tabulación.
  const titulosCaso = new Map(
    ordenSlugs.map(slug => [slug, detalleProyectos.querySelector(`#caso-${slug}-titulo`)])
  );
  for (const titulo of titulosCaso.values()) titulo?.setAttribute('tabindex', '-1');

  function previsualizarProyecto(slug) {
    if (!slugsValidos.has(slug)) return;
    slugActivo = slug;
    seccionProyectos.dataset.proyecto = slug;

    const item = mapaItems.get(slug);
    for (const candidato of itemsGaleria) {
      if (candidato === item) candidato.dataset.activo = 'true';
      else delete candidato.dataset.activo;
    }

    for (const img of imagenesPreview) {
      const esActiva = img.dataset.previewImg === slug;
      if (esActiva) {
        img.dataset.activa = 'true';
        img.removeAttribute('aria-hidden');
      } else {
        delete img.dataset.activa;
        img.setAttribute('aria-hidden', 'true');
      }
    }

    if (item) {
      if (previewCat) previewCat.textContent = item.dataset.cat || '';
      if (previewTitulo) previewTitulo.textContent = item.dataset.titulo || '';
      if (previewDesc) previewDesc.textContent = item.dataset.desc || '';
      if (previewEnlace) previewEnlace.setAttribute('href', `#caso-${slug}`);
    }
  }

  function centrarTabActivo(tab) {
    if (!barraTabsProyectos || !tab) return;
    if (barraTabsProyectos.scrollWidth <= barraTabsProyectos.clientWidth + 2) return;
    const destino =
      tab.offsetLeft -
      (barraTabsProyectos.clientWidth - tab.offsetWidth) / 2;
    barraTabsProyectos.scrollTo({
      left: Math.max(0, destino),
      behavior: movimientoReducido.matches ? 'auto' : 'smooth',
    });
  }

  function desplazarASeccionSiConviene() {
    const rect = seccionProyectos.getBoundingClientRect();
    const margenCabecera = cabecera ? cabecera.offsetHeight + 12 : 76;
    if (rect.top < margenCabecera - 24 || rect.top > window.innerHeight * 0.45) {
      seccionProyectos.scrollIntoView({
        behavior: movimientoReducido.matches ? 'auto' : 'smooth',
        block: 'start',
      });
    }
  }

  // La entrada que se abandona recuerda adónde devolver el foco con Atrás. Así
  // popstate distingue un retroceso de un clic en otra ancla de la página.
  function apilarCaso(slug, origen) {
    const retornoProyecto = { ...origen, scroll: window.scrollY };
    window.history.replaceState({ ...window.history.state, retornoProyecto }, '');
    // La restauración nativa es animada y pisaría el ajuste de enfocarOrigen.
    window.history.scrollRestoration = 'manual';
    window.history.pushState({ casoDesdeGaleria: origen.tipo === 'item' }, '', `#caso-${slug}`);
    window.history.scrollRestoration = 'auto';
  }

  function enfocarOrigen({ tipo, slug, scroll }) {
    const destino = tipo === 'enlace'
      ? document.querySelector(`[data-abrir-caso="${slug}"]`)
      : mapaItems.get(slug);
    if (!destino) return;
    destino.focus({ preventScroll: true });
    // Recupera la posición previa; `nearest` solo mueve si el destino no se ve.
    window.scrollTo({ top: scroll, behavior: 'instant' });
    destino.scrollIntoView({ behavior: 'instant', block: 'nearest' });
  }

  // Con `origen` se añade una entrada al historial; sin él se reemplaza la actual.
  function abrirCaso(slug, opciones = {}) {
    const {
      actualizarHash = true,
      origen = null,
      enfocarTitulo = false,
      enfocarTab = false,
      anunciar = true,
      ajustarScroll = false,
    } = opciones;
    if (!slugsValidos.has(slug)) return;

    previsualizarProyecto(slug);
    seccionProyectos.dataset.vista = 'detalle';
    detalleProyectos.dataset.casoActivo = slug;

    let tabActiva = null;
    for (const tab of tabsCaso) {
      const esActiva = tab.dataset.casoTab === slug;
      if (esActiva) {
        tab.setAttribute('aria-current', 'location');
        tabActiva = tab;
      } else {
        tab.removeAttribute('aria-current');
      }
    }

    if (tabActiva) {
      requestAnimationFrame(() => centrarTabActivo(tabActiva));
      if (enfocarTab) tabActiva.focus({ preventScroll: true });
    }

    if (enlaceSiguienteProyecto && ordenSlugs.length > 1) {
      const indiceActual = ordenSlugs.indexOf(slug);
      const siguienteSlug = ordenSlugs[(indiceActual + 1) % ordenSlugs.length];
      const siguienteItem = mapaItems.get(siguienteSlug);
      enlaceSiguienteProyecto.dataset.siguienteSlug = siguienteSlug;
      enlaceSiguienteProyecto.setAttribute('href', `#caso-${siguienteSlug}`);
      if (tituloSiguienteProyecto && siguienteItem) {
        tituloSiguienteProyecto.textContent = siguienteItem.dataset.titulo || siguienteSlug;
      }
    }

    if (actualizarHash) {
      const nuevoHash = `#caso-${slug}`;
      if (origen) {
        apilarCaso(slug, origen);
      } else if (window.location.hash !== nuevoHash) {
        window.history.replaceState(window.history.state, '', nuevoHash);
      }
      actualizarEnlacesIdioma();
    }

    if (enfocarTitulo) {
      // Detiene un scroll suave en curso (p. ej. Tab seguido de Enter) antes de medir.
      window.scrollTo({ top: window.scrollY, behavior: 'instant' });
      titulosCaso.get(slug)?.focus({ preventScroll: true });
    }
    if (ajustarScroll) desplazarASeccionSiConviene();

    // Al enfocar el título, el lector de pantalla ya anuncia el proyecto.
    if (anunciar && !enfocarTitulo && estadoProyectos) {
      const titulo = mapaItems.get(slug)?.dataset.titulo || slug;
      estadoProyectos.textContent = `${textos.proyecto}: ${titulo}`;
    }
  }

  function volverAGaleria(opciones = {}) {
    const {
      actualizarHash = true,
      enfocarItem = false,
      anunciar = true,
      ajustarScroll = false,
    } = opciones;
    seccionProyectos.dataset.galeriaAnimada = 'true';
    seccionProyectos.dataset.vista = 'galeria';

    if (actualizarHash) {
      if (window.location.hash !== '#proyectos') {
        window.history.replaceState(null, '', '#proyectos');
      }
      actualizarEnlacesIdioma();
    }

    if (ajustarScroll) desplazarASeccionSiConviene();

    if (enfocarItem) {
      const itemActual = mapaItems.get(slugActivo);
      if (itemActual) itemActual.focus({ preventScroll: true });
    }

    if (anunciar && estadoProyectos) {
      estadoProyectos.textContent = textos.todosProyectos;
    }
  }

  function abrirDesdeGaleria(slug) {
    abrirCaso(slug, { origen: { tipo: 'item', slug }, enfocarTitulo: true, ajustarScroll: true });
  }

  function cerrarCaso(opciones = {}) {
    if (retrocesoPendiente) return;
    if (window.history.state?.casoDesdeGaleria) {
      // La entrada anterior es la galería; popstate restaura la vista y el foco.
      retrocesoPendiente = true;
      window.history.back();
    } else {
      volverAGaleria({ enfocarItem: true, ...opciones });
    }
  }

  for (const item of itemsGaleria) {
    const slug = item.dataset.proyectoItem;
    item.addEventListener('mouseenter', () => previsualizarProyecto(slug));
    item.addEventListener('focus', () => previsualizarProyecto(slug));
    item.addEventListener('click', evento => {
      if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
      evento.preventDefault();
      abrirDesdeGaleria(slug);
    });
  }

  if (previewEnlace) {
    previewEnlace.addEventListener('click', evento => {
      if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
      evento.preventDefault();
      abrirDesdeGaleria(slugActivo);
    });
  }

  if (lienzoPreview) {
    lienzoPreview.addEventListener('click', () => {
      abrirDesdeGaleria(slugActivo);
    });
  }

  tabsCaso.forEach((tab, indice) => {
    const slug = tab.dataset.casoTab;
    tab.addEventListener('click', evento => {
      if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
      evento.preventDefault();
      abrirCaso(slug);
    });

    tab.addEventListener('keydown', evento => {
      if (evento.key === 'ArrowRight') {
        evento.preventDefault();
        const siguiente = tabsCaso[(indice + 1) % tabsCaso.length];
        abrirCaso(siguiente.dataset.casoTab, { enfocarTab: true });
      } else if (evento.key === 'ArrowLeft') {
        evento.preventDefault();
        const anterior = tabsCaso[(indice - 1 + tabsCaso.length) % tabsCaso.length];
        abrirCaso(anterior.dataset.casoTab, { enfocarTab: true });
      } else if (evento.key === 'Home') {
        evento.preventDefault();
        abrirCaso(tabsCaso[0].dataset.casoTab, { enfocarTab: true });
      } else if (evento.key === 'End') {
        evento.preventDefault();
        abrirCaso(tabsCaso[tabsCaso.length - 1].dataset.casoTab, { enfocarTab: true });
      }
    });
  });

  for (const botonVolver of botonesVolverProyectos) {
    botonVolver.addEventListener('click', evento => {
      if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
      evento.preventDefault();
      cerrarCaso({ ajustarScroll: true });
    });
  }

  if (enlaceSiguienteProyecto) {
    enlaceSiguienteProyecto.addEventListener('click', evento => {
      if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
      evento.preventDefault();
      const destino = enlaceSiguienteProyecto.dataset.siguienteSlug;
      if (destino) abrirCaso(destino, { enfocarTitulo: true, ajustarScroll: true });
    });
  }

  for (const enlaceCaso of document.querySelectorAll('[data-abrir-caso]')) {
    enlaceCaso.addEventListener('click', evento => {
      if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
      const destino = enlaceCaso.dataset.abrirCaso;
      if (!slugsValidos.has(destino)) return;
      evento.preventDefault();
      abrirCaso(destino, {
        origen: { tipo: 'enlace', slug: destino },
        enfocarTitulo: true,
        ajustarScroll: true,
      });
    });
  }

  document.addEventListener('keydown', evento => {
    if (evento.key !== 'Escape') return;
    if (menuAbierto) return;
    if (visorCertificado?.open) return;
    if (seccionProyectos.dataset.vista !== 'detalle') return;
    if (seccionProyectos.contains(document.activeElement) || document.activeElement === document.body) {
      evento.preventDefault();
      cerrarCaso();
    }
  });

  function sincronizarDesdeHash() {
    const hash = window.location.hash;
    const coincidencia = /^#caso-([a-z0-9-]+)$/i.exec(hash);
    if (coincidencia && slugsValidos.has(coincidencia[1])) {
      abrirCaso(coincidencia[1], { actualizarHash: false, anunciar: false });
    } else if (hash === '#proyectos' && seccionProyectos.dataset.vista === 'detalle') {
      volverAGaleria({ actualizarHash: false, anunciar: false });
    }
  }

  window.addEventListener('popstate', evento => {
    retrocesoPendiente = false;
    const retorno = evento.state?.retornoProyecto;
    const veniaDeGaleria = seccionProyectos.dataset.vista !== 'detalle';
    const coincidencia = /^#caso-([a-z0-9-]+)$/i.exec(window.location.hash);

    if (coincidencia && slugsValidos.has(coincidencia[1])) {
      abrirCaso(coincidencia[1], {
        actualizarHash: false,
        anunciar: false,
        enfocarTitulo: veniaDeGaleria,
        ajustarScroll: veniaDeGaleria,
      });
    } else if (retorno && !veniaDeGaleria) {
      volverAGaleria({ actualizarHash: false });
    }
    if (retorno && !veniaDeGaleria) enfocarOrigen(retorno);
  });
  window.addEventListener('hashchange', sincronizarDesdeHash);
  // Al recargar o salir, el navegador vuelve a encargarse del scroll.
  window.addEventListener('pagehide', () => {
    window.history.scrollRestoration = 'auto';
    retrocesoPendiente = false;
  });
  previsualizarProyecto(slugActivo);
  sincronizarDesdeHash();
}

/* ---------- Sobre mi: pausa animacion GPU de Tux fuera de pantalla ---------- */

const seccionSobreMi = document.querySelector('#sobre-mi');
if (seccionSobreMi) {
  if ('IntersectionObserver' in window) {
    const obsSobreMi = new IntersectionObserver(
      entradas => {
        for (const entrada of entradas) {
          seccionSobreMi.dataset.enVista = entrada.isIntersecting ? 'true' : 'false';
        }
      },
      { threshold: 0.05 }
    );
    obsSobreMi.observe(seccionSobreMi);
  } else {
    seccionSobreMi.dataset.enVista = 'true';
  }
}

/* ---------- Ancla inicial: recolocar cuando llega el CSS diferido ---------- */
{
  const [navegacion] = performance.getEntriesByType('navigation');
  if (window.location.hash.length > 1 && (!navegacion || navegacion.type === 'navigate')) {
    const hashInicial = window.location.hash;
    const eventos = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    const control = new AbortController();
    const cancelar = () => control.abort();
    for (const evento of eventos) window.addEventListener(evento, cancelar, { passive: true, signal: control.signal });
    const recolocar = () => {
      if (control.signal.aborted || window.location.hash !== hashInicial) return;
      document.getElementById(hashInicial.slice(1))?.scrollIntoView({ behavior: 'instant' });
    };
    const hojas = [...document.querySelectorAll('link[rel="stylesheet"][onload]')];
    const comprobarHojas = () => {
      recolocar();
      if (hojas.every(hoja => hoja.media === 'all')) cancelar();
    };
    if (hojas.every(hoja => hoja.media === 'all')) {
      requestAnimationFrame(comprobarHojas);
    } else {
      for (const hoja of hojas) {
        hoja.addEventListener('load', () => requestAnimationFrame(comprobarHojas), { signal: control.signal });
      }
      window.addEventListener('load', () => requestAnimationFrame(() => { recolocar(); cancelar(); }), { signal: control.signal });
    }
  }
}
