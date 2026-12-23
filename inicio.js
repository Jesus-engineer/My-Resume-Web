(() => {
  'use strict';

  const portada = document.querySelector('.tri');
  if (!portada) return;

  const escenario = portada.querySelector('.tri__escenario');
  const grupoEntornos = portada.querySelector('.tri__entornos');
  const entornos = [...portada.querySelectorAll('[data-entorno]')];
  const comando = portada.querySelector('[data-comando]');
  const salida = portada.querySelector('[data-salida]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onda = portada.querySelector('.tri__onda');
  const aviso = portada.querySelector('[data-tri-estado]');
  const escenas = new Map([...portada.querySelectorAll('[data-escena]')]
    .map(escena => [escena.dataset.escena, escena]));
  const letras = prepararNombre();
  const apellido = portada.querySelector('.tri__apellido');
  const cursorNombre = document.createElement('span');
  cursorNombre.className = 'tri__cursor-nombre';
  apellido.append(cursorNombre);
  const reflejos = [...portada.querySelectorAll('.tri__reflejo')];

  // Cada tramo vincula la fracción de tiempo con el radio alcanzado.
  const recorrido = [[0, 0], [.18, .10], [.72, .83], [1, 1]];
  const opacidadesOnda = [.88, 1, .58, 0];
  const terminal = [
    ['uvicorn api:app', '200 OK · 14ms'],
    ['psql db_prod', '✔ connected'],
    ['docker compose up', '✔ 3/3 ready'],
    ['pytest -q', '18 passed'],
  ];

  const CLAVE_MODO = 'tri-modo';
  let activo = !reduce.matches;
  let ambiente = 'mixto';
  let transicion = null;
  let visible = true;
  let ciclo = 0;
  let linea = 0;
  let letra = terminal[0][0].length;
  let timerIntro = 0;
  const tactil = window.matchMedia('(pointer: coarse)');
  const soportaGiro = typeof window.DeviceOrientationEvent !== 'undefined';
  const requierePermisoGiro = soportaGiro
    && typeof window.DeviceOrientationEvent.requestPermission === 'function';
  const giro = {
    recibido: false,
    denegado: false,
    solicitado: false,
    escuchando: false,
    calibrado: false,
    baseX: 0,
    baseY: 0,
  };
  const puntero = { x: 0, y: 0, tx: 0, ty: 0, raf: 0 };
  let marcoPortada = null;
  const invalidadoresDestello = [];

  function invalidarMarcos() {
    marcoPortada = null;
    giro.calibrado = false;
    for (const limpiar of invalidadoresDestello) limpiar();
  }

  function aplicarPuntero() {
    if (!escenario) return;
    escenario.style.setProperty('--tri-mx', puntero.x.toFixed(4));
    escenario.style.setProperty('--tri-my', puntero.y.toFixed(4));
  }

  function animarPuntero() {
    puntero.raf = 0;
    if (transicion) return;
    puntero.x += (puntero.tx - puntero.x) * .09;
    puntero.y += (puntero.ty - puntero.y) * .09;
    aplicarPuntero();

    const pendiente = Math.abs(puntero.tx - puntero.x) > .0008
      || Math.abs(puntero.ty - puntero.y) > .0008;

    if (pendiente && activo && visible && !document.hidden && !reduce.matches) {
      puntero.raf = window.requestAnimationFrame(animarPuntero);
    } else if (!pendiente) {
      puntero.x = puntero.tx;
      puntero.y = puntero.ty;
      aplicarPuntero();
    }
  }

  function programarPuntero() {
    if (!puntero.raf && !transicion && activo && visible && !document.hidden && !reduce.matches) {
      puntero.raf = window.requestAnimationFrame(animarPuntero);
    }
  }

  function reiniciarPuntero(inmediato = false) {
    puntero.tx = 0;
    puntero.ty = 0;
    if (inmediato) {
      if (puntero.raf) {
        window.cancelAnimationFrame(puntero.raf);
        puntero.raf = 0;
      }
      puntero.x = 0;
      puntero.y = 0;
      aplicarPuntero();
      return;
    }
    programarPuntero();
  }

  function prepararNombre() {
    const segmentos = [];
    for (const lineaTexto of portada.querySelectorAll('.tri__titulo > [aria-hidden]')) {
      const palabras = lineaTexto.textContent.trim().split(/\s+/);
      const esApellido = lineaTexto.classList.contains('tri__apellido');
      const contenido = document.createDocumentFragment();

      for (const [indice, palabra] of palabras.entries()) {
        if (indice > 0) contenido.append(' ');
        const grupo = document.createElement('span');
        grupo.className = 'tri__palabra';

        for (const caracter of palabra) {
          const nodoLetra = document.createElement('span');
          nodoLetra.className = 'tri__letra';
          nodoLetra.dataset.triLetra = esApellido ? 'apellido' : 'nombre';
          nodoLetra.dataset.letra = caracter;
          nodoLetra.style.setProperty('--tri-letra-orden', String(segmentos.length));
          nodoLetra.textContent = caracter;
          grupo.append(nodoLetra);
          segmentos.push(nodoLetra);
        }
        contenido.append(grupo);
      }
      lineaTexto.replaceChildren(contenido);
    }
    return segmentos;
  }

  function completarTerminal() {
    if (ciclo) {
      window.clearInterval(ciclo);
      ciclo = 0;
    }
    if (!comando || !salida) return;
    const [orden, resultado] = terminal[linea];
    letra = orden.length;
    comando.textContent = orden;
    salida.textContent = resultado;
  }

  function actualizarTerminal() {
    const [orden] = terminal[linea];
    letra += 1;
    if (letra >= orden.length) {
      completarTerminal();
      return;
    }
    comando.textContent = orden.slice(0, letra);
  }

  function ejecutarTerminal() {
    if (!comando || !salida) return;
    if (ciclo) {
      window.clearInterval(ciclo);
      ciclo = 0;
    }
    linea = (linea + 1) % terminal.length;
    if (!activo || reduce.matches || !visible || document.hidden) {
      completarTerminal();
      return;
    }
    letra = 1;
    comando.textContent = terminal[linea][0].slice(0, 1);
    salida.textContent = '\u00a0';
    ciclo = window.setInterval(actualizarTerminal, 72);
  }

  function alOrientar(evento) {
    if (!activo || !visible || document.hidden || reduce.matches || !tactil.matches) return;
    if (typeof evento.beta !== 'number' || typeof evento.gamma !== 'number') return;
    giro.recibido = true;
    if (transicion) return;

    const angulo = window.screen?.orientation?.angle ?? window.orientation ?? 0;
    let ejeX = evento.gamma;
    let ejeY = evento.beta;
    if (angulo === 90) {
      ejeX = evento.beta;
      ejeY = -evento.gamma;
    } else if (angulo === -90 || angulo === 270) {
      ejeX = -evento.beta;
      ejeY = evento.gamma;
    }

    if (!giro.calibrado) {
      giro.baseX = ejeX;
      giro.baseY = ejeY;
      giro.calibrado = true;
      return;
    }

    let dx = ejeX - giro.baseX;
    let dy = ejeY - giro.baseY;
    if (Math.abs(dx) > 75 || Math.abs(dy) > 75) {
      giro.baseX = ejeX;
      giro.baseY = ejeY;
      return;
    }

    const RANGO = 18;
    if (Math.abs(dx) > RANGO) giro.baseX += (dx - Math.sign(dx) * RANGO) * .08;
    if (Math.abs(dy) > RANGO) giro.baseY += (dy - Math.sign(dy) * RANGO) * .08;
    dx = ejeX - giro.baseX;
    dy = ejeY - giro.baseY;

    const tope = window.innerWidth <= 767 ? .65 : .82;
    const limitar = valor => Math.max(-1, Math.min(1, valor));
    const nx = limitar(dx / RANGO) * tope;
    const ny = limitar(dy / RANGO) * tope;
    if (Math.abs(nx - puntero.tx) < .012 && Math.abs(ny - puntero.ty) < .012) return;

    puntero.tx = nx;
    puntero.ty = ny;
    programarPuntero();
  }

  function actualizarGiro(animar) {
    const debeEscuchar = animar && tactil.matches && soportaGiro && !giro.denegado;
    if (debeEscuchar && !giro.escuchando) {
      giro.calibrado = false;
      window.addEventListener('deviceorientation', alOrientar, { passive: true });
      giro.escuchando = true;
    } else if (!debeEscuchar && giro.escuchando) {
      window.removeEventListener('deviceorientation', alOrientar);
      giro.escuchando = false;
      giro.calibrado = false;
    }
  }

  function solicitarGiroscopio() {
    if (!requierePermisoGiro || giro.recibido || giro.denegado || giro.solicitado || !activo || reduce.matches || !tactil.matches) return;
    giro.solicitado = true;
    try {
      window.DeviceOrientationEvent.requestPermission()
        .then(estado => {
          if (estado === 'granted') {
            if (giro.escuchando) {
              window.removeEventListener('deviceorientation', alOrientar);
              giro.escuchando = false;
            }
            sincronizar();
          } else if (estado === 'denied') {
            giro.denegado = true;
            sincronizar();
          }
        })
        .catch(() => {});
    } catch {}
  }

  function sincronizar() {
    const animar = activo && visible && !document.hidden;
    portada.toggleAttribute('data-en-movimiento', activo);
    portada.toggleAttribute('data-en-pantalla', animar);
    actualizarGiro(animar);
    if (animar) portada.setAttribute('data-animado', '');

    if (!animar && ciclo) completarTerminal();
    if (!animar) reiniciarPuntero(true);
  }

  function precalentarEscenas() {
    if (!activo || !visible || document.hidden || reduce.matches || transicion) return;
    const inactivas = [...escenas.entries()]
      .filter(([nombre]) => nombre !== ambiente)
      .map(([, escena]) => escena);
    if (!inactivas.length) return;

    for (const escena of inactivas) {
      escena.setAttribute('data-precalentando', '');
    }
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        for (const escena of inactivas) {
          escena.removeAttribute('data-precalentando');
        }
      });
    });
  }

  function medirEscena() {
    const rectPortada = portada.getBoundingClientRect();
    const rectApellido = apellido.getBoundingClientRect();
    const radioBase = (onda.offsetWidth || 512) / 2;
    const mediciones = [...letras, ...reflejos].map(elemento => {
      const rect = elemento.getBoundingClientRect();
      return { elemento, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    });
    return { rectPortada, rectApellido, radioBase, mediciones };
  }

  function fijarAmbiente() {
    if (transicion) {
      transicion.revelado.onfinish = null;
      transicion.revelado.cancel();
      for (const animacion of transicion.efectos) animacion.cancel();
      transicion = null;
    }

    portada.removeAttribute('data-en-transicion');
    for (const [nombre, escena] of escenas) {
      escena.toggleAttribute('data-escena-visible', nombre === ambiente);
      escena.removeAttribute('data-escena-entrante');
      escena.removeAttribute('data-precalentando');
    }
    onda.removeAttribute('data-onda-activa');
  }

  function llegadaOnda(distancia, radio, duracion) {
    const avance = Math.min(distancia / radio, 1);
    const i = recorrido.findIndex(([, radioTramo], paso) => paso > 0 && avance <= radioTramo);
    const [tiempoInicio, radioInicio] = recorrido[i - 1];
    const [tiempoFin, radioFin] = recorrido[i];
    const parte = (avance - radioInicio) / (radioFin - radioInicio);
    return (tiempoInicio + (tiempoFin - tiempoInicio) * parte) * duracion;
  }

  function animarCursorLinux(mediciones, duracion, rectApellido) {
    const letrasApellido = mediciones.filter(({ elemento }) => elemento.dataset.triLetra === 'apellido');
    if (!letrasApellido.length) return null;
    const demora = duracion * .19;
    const recorridoCursor = duracion * .62;
    const paso = recorridoCursor / letrasApellido.length;
    const tiempos = new Map();
    const fotogramas = letrasApellido.map(({ elemento, x, y }, indice) => {
      tiempos.set(elemento, demora + paso * indice);
      return {
        offset: indice / letrasApellido.length,
        transform: `translate3d(${x - rectApellido.left}px, ${y - rectApellido.top}px, 0) translate(-50%, -50%)`,
        opacity: .94,
        easing: 'steps(1, end)',
      };
    });
    const ultimo = fotogramas.at(-1);
    fotogramas.push({ ...ultimo, offset: 1, opacity: 0 });

    const animacion = cursorNombre.animate(fotogramas, { delay: demora, duration: recorridoCursor });
    return { tiempos, animacion };
  }

  function animarLetra(elemento, sistema, opciones) {
    let pico = .34;
    let transformPico = 'translate3d(0, -.1em, 0)';
    let easing = 'ease-out';

    if (sistema === 'windows') {
      pico = .28;
      transformPico = 'translate3d(-.11em, .045em, 0) scaleX(.93)';
      easing = 'cubic-bezier(.3, .15, .25, 1)';
    } else if (sistema === 'linux') {
      pico = .25;
      transformPico = 'translate3d(0, -.045em, 0)';
    } else if (sistema === 'mac') {
      pico = .45;
      transformPico = 'translate3d(0, -.16em, 0) scale(1.055)';
      easing = 'cubic-bezier(.42, 0, .36, 1)';
    }

    const animaciones = [
      elemento.animate([
        { transform: 'translate3d(0, 0, 0)' },
        { transform: transformPico, offset: pico },
        { transform: 'translate3d(0, 0, 0)' },
      ], { ...opciones, easing }),
    ];

    try {
      animaciones.push(
        elemento.animate([
          { opacity: 0 },
          { opacity: .95, offset: pico },
          { opacity: 0 },
        ], { ...opciones, easing, pseudoElement: '::after' })
      );
    } catch {}

    return animaciones;
  }

  function animarReaccion(mediciones, punto, radio, duracion, sistema, rectApellido) {
    const cursor = sistema === 'linux' ? animarCursorLinux(mediciones, duracion, rectApellido) : null;
    const centros = sistema === 'windows'
      ? mediciones.filter(({ elemento }) => elemento.dataset.triLetra).map(({ x }) => x)
      : [];
    const inicioBarrido = centros.length ? Math.min(...centros) : 0;
    const anchoBarrido = centros.length ? Math.max(...centros) - inicioBarrido : 1;

    const efectos = [];
    for (const { elemento, x, y } of mediciones) {
      const dx = x - punto.x;
      const dy = y - punto.y;
      const llegada = Math.max(0, Math.min(llegadaOnda(Math.hypot(dx, dy), radio, duracion), duracion - 150));
      const opciones = { delay: llegada, duration: Math.max(140, Math.min(320, duracion - llegada)), easing: 'ease-out' };

      if (elemento.dataset.triLetra) {
        if (sistema === 'windows') {
          const progreso = (x - inicioBarrido) / Math.max(anchoBarrido, 1);
          opciones.delay = duracion * (.13 + .53 * progreso);
          opciones.duration = Math.max(140, Math.min(255, duracion - opciones.delay));
        } else if (cursor?.tiempos.has(elemento)) {
          opciones.delay = cursor.tiempos.get(elemento);
          opciones.duration = Math.max(130, Math.min(175, duracion - opciones.delay));
        } else if (sistema === 'mac') {
          opciones.duration = Math.max(160, Math.min(430, duracion - llegada));
        }
        efectos.push(...animarLetra(elemento, sistema, opciones));
        continue;
      }

      elemento.style.setProperty('--tri-ang-reflejo', `${Math.atan2(dy, dx)}rad`);
      efectos.push(
        elemento.animate([
          { opacity: 0, transform: 'scale(.94)' },
          { opacity: .68, transform: 'scale(1)', offset: .32 },
          { opacity: 0, transform: 'scale(1.045)' },
        ], opciones)
      );
    }
    if (cursor) efectos.push(cursor.animacion);
    return efectos;
  }

  function cambiarAmbiente(destino, punto, nombre = '') {
    if (destino === ambiente) return;

    // Fase 1 (LECTURA PURA): leer geometría antes de mutar el DOM.
    const { rectPortada, rectApellido, radioBase, mediciones } = medirEscena();
    const x = punto.x - rectPortada.left;
    const y = punto.y - rectPortada.top;
    const siguiente = escenas.get(destino);
    const dentro = x >= 0 && x <= rectPortada.width && y >= 0 && y <= rectPortada.height;
    const animar = dentro && activo && !reduce.matches && typeof siguiente?.animate === 'function';

    // Fase 2 (ESCRITURA PURA): cancelar intro o transición previa y actualizar atributos en bloque.
    if (timerIntro) {
      window.clearTimeout(timerIntro);
      timerIntro = 0;
    }
    portada.removeAttribute('data-intro');
    fijarAmbiente();
    if (puntero.raf) {
      window.cancelAnimationFrame(puntero.raf);
      puntero.raf = 0;
    }

    ambiente = destino;
    portada.dataset.modo = ambiente;
    if (ambiente !== 'mixto') portada.setAttribute('data-explorado', '');
    try { window.sessionStorage.setItem(CLAVE_MODO, ambiente); } catch {}
    invalidarMarcos();
    for (const boton of entornos) {
      boton.setAttribute('aria-pressed', String(boton.dataset.entorno === ambiente));
    }
    aviso.textContent = ambiente === 'mixto' ? aviso.dataset.mixto : `${aviso.dataset.mensaje}: ${nombre}.`;
    if (destino === 'linux') ejecutarTerminal();

    if (!animar) {
      fijarAmbiente();
      return;
    }

    portada.setAttribute('data-en-transicion', '');
    siguiente.setAttribute('data-escena-entrante', '');
    onda.setAttribute('data-onda-activa', '');

    const radio = Math.hypot(Math.max(x, rectPortada.width - x), Math.max(y, rectPortada.height - y)) + 36;
    const duracion = Math.max(640, Math.min(920, radio * .78));
    const ox = x.toFixed(1);
    const oy = y.toFixed(1);

    const revelado = siguiente.animate(
      [
        { opacity: 0, offset: 0 },
        { opacity: .18, offset: .18 },
        { opacity: .94, offset: .72 },
        { opacity: 1, offset: 1 },
      ],
      { duration: duracion, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'both' }
    );

    const anillo = onda.animate(
      recorrido.map(([offset, avance], i) => ({
        offset,
        transform: `translate3d(${ox}px, ${oy}px, 0) translate(-50%, -50%) scale(${Math.max(.015, (radio * avance) / radioBase).toFixed(4)})`,
        opacity: opacidadesOnda[i],
      })),
      { duration: duracion, easing: 'linear', fill: 'both' }
    );

    transicion = {
      revelado,
      efectos: [anillo, ...animarReaccion(mediciones, punto, radio, duracion, destino, rectApellido)],
    };
    revelado.onfinish = () => fijarAmbiente();
  }

  /* Destello especular en tarjetas por GPU (translate3d en rAF con rect cacheado). */
  function vincularDestelloTarjeta(tarjeta) {
    let rect = null;
    let raf = 0;
    let px = 0;
    let py = 0;
    let timerToque = 0;

    invalidadoresDestello.push(() => { rect = null; });

    function aplicarDestello() {
      raf = 0;
      tarjeta.style.setProperty('--brillo-px', `${px.toFixed(1)}px`);
      tarjeta.style.setProperty('--brillo-py', `${py.toFixed(1)}px`);
    }

    tarjeta.addEventListener('pointerenter', evento => {
      if (!activo || reduce.matches || evento.pointerType === 'touch') return;
      rect = tarjeta.getBoundingClientRect();
    }, { passive: true });

    tarjeta.addEventListener('pointermove', evento => {
      if (!activo || reduce.matches || evento.pointerType === 'touch') return;
      if (!rect) rect = tarjeta.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const sx = (tarjeta.offsetWidth || rect.width) / rect.width;
      const sy = (tarjeta.offsetHeight || rect.height) / rect.height;
      px = (evento.clientX - rect.left) * sx;
      py = (evento.clientY - rect.top) * sy;
      if (!raf) raf = window.requestAnimationFrame(aplicarDestello);
    }, { passive: true });

    tarjeta.addEventListener('pointerleave', () => {
      rect = null;
      if (raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      }
    }, { passive: true });

    tarjeta.addEventListener('pointerdown', evento => {
      if (!activo || reduce.matches || evento.pointerType !== 'touch') return;
      const marco = tarjeta.getBoundingClientRect();
      if (!marco.width || !marco.height) return;
      px = evento.clientX - marco.left;
      py = evento.clientY - marco.top;
      aplicarDestello();
      tarjeta.setAttribute('data-toque', '');
      window.clearTimeout(timerToque);
      timerToque = window.setTimeout(() => tarjeta.removeAttribute('data-toque'), 320);
    }, { passive: true });
  }

  for (const ventana of entornos) {
    vincularDestelloTarjeta(ventana);

    ventana.addEventListener('click', evento => {
      const origen = ventana.getBoundingClientRect();
      const punto = evento.detail
        ? { x: evento.clientX, y: evento.clientY }
        : { x: origen.left + origen.width / 2, y: origen.top + origen.height / 2 };
      const eleccion = ventana.dataset.entorno;
      const destino = ambiente === eleccion ? 'mixto' : eleccion;
      const nombre = ventana.querySelector('.tri__cabecera span').textContent;
      if (tactil.matches && activo && !reduce.matches) {
        try { navigator.vibrate?.(8); } catch {}
      }
      cambiarAmbiente(destino, punto, nombre);
    });
  }

  portada.addEventListener('pointerenter', evento => {
    if (evento.pointerType === 'touch') return;
    marcoPortada = portada.getBoundingClientRect();
  }, { passive: true });

  portada.addEventListener('pointermove', evento => {
    if (!activo || !visible || transicion || reduce.matches || evento.pointerType === 'touch' || tactil.matches) return;
    if (!marcoPortada) marcoPortada = portada.getBoundingClientRect();
    if (!marcoPortada.width || !marcoPortada.height) return;
    const rx = Math.max(0, Math.min(1, (evento.clientX - marcoPortada.left) / marcoPortada.width));
    const ry = Math.max(0, Math.min(1, (evento.clientY - marcoPortada.top) / marcoPortada.height));
    puntero.tx = rx * 2 - 1;
    puntero.ty = ry * 2 - 1;
    programarPuntero();
  }, { passive: true });

  portada.addEventListener('pointerleave', () => {
    marcoPortada = null;
    reiniciarPuntero(false);
  }, { passive: true });

  portada.addEventListener('click', solicitarGiroscopio, { passive: true });

  document.addEventListener('click', evento => {
    if (!evento.detail || !evento.target.closest('.tri')) return;
    if (evento.target.closest('.tri [data-entorno], a[href], button, .cabecera, .dock-movil')) return;
    cambiarAmbiente('mixto', { x: evento.clientX, y: evento.clientY });
  }, { capture: true });

  document.addEventListener('keydown', evento => {
    if (evento.key !== 'Escape' || ambiente === 'mixto' || evento.defaultPrevented) return;
    if (document.querySelector('#visor-certificado[open], .cabecera--abierta')) return;
    const activa = entornos.find(boton => boton.dataset.entorno === ambiente);
    const origen = (activa || portada).getBoundingClientRect();
    cambiarAmbiente('mixto', {
      x: origen.left + origen.width / 2,
      y: origen.top + origen.height / 2,
    });
  });

  if (grupoEntornos) {
    grupoEntornos.addEventListener('transitionend', evento => {
      if (evento.target === grupoEntornos && evento.propertyName === 'transform') invalidarMarcos();
    }, { passive: true });
  }

  window.addEventListener('scroll', invalidarMarcos, { passive: true });
  window.addEventListener('resize', invalidarMarcos, { passive: true });
  if ('ResizeObserver' in window) {
    new ResizeObserver(invalidarMarcos).observe(portada);
  }

  tactil.addEventListener('change', sincronizar);

  reduce.addEventListener('change', evento => {
    activo = !evento.matches;
    if (!activo) {
      if (timerIntro) {
        window.clearTimeout(timerIntro);
        timerIntro = 0;
      }
      portada.removeAttribute('data-intro');
      fijarAmbiente();
    }
    sincronizar();
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entrada]) => {
      visible = entrada.isIntersecting;
      sincronizar();
    }).observe(portada);
  }

  try {
    const guardado = window.sessionStorage.getItem(CLAVE_MODO);
    if (guardado && guardado !== 'mixto' && escenas.has(guardado)) {
      ambiente = guardado;
      portada.dataset.modo = ambiente;
      portada.setAttribute('data-explorado', '');
      for (const boton of entornos) {
        boton.setAttribute('aria-pressed', String(boton.dataset.entorno === ambiente));
      }
      fijarAmbiente();
    }
  } catch {}

  document.addEventListener('visibilitychange', sincronizar);
  if (activo) {
    portada.setAttribute('data-intro', '');
    timerIntro = window.setTimeout(() => {
      timerIntro = 0;
      portada.removeAttribute('data-intro');
    }, 1850);
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(precalentarEscenas, { timeout: 600 });
    } else {
      window.setTimeout(precalentarEscenas, 320);
    }
  }
  sincronizar();

  /* Cierre Tri-OS (#contacto): paralaje sutil del horizonte y destello GPU solo en tarjetas */
  const contacto = document.getElementById('contacto');
  if (contacto) {
    const panoramaContacto = contacto.querySelector('.contacto__panorama');
    const tarjetasContacto = [...contacto.querySelectorAll('.contacto__fila--correo, .contacto__item--linkedin, .contacto__item--github')];
    const pContacto = { x: 0, y: 0, tx: 0, ty: 0, raf: 0 };
    let contactoVisible = false;
    let marcoContacto = null;

    function aplicarContacto() {
      if (!panoramaContacto) return;
      panoramaContacto.style.setProperty('--contacto-mx', pContacto.x.toFixed(4));
      panoramaContacto.style.setProperty('--contacto-my', pContacto.y.toFixed(4));
    }

    function animarContacto() {
      pContacto.raf = 0;
      pContacto.x += (pContacto.tx - pContacto.x) * .085;
      pContacto.y += (pContacto.ty - pContacto.y) * .085;
      aplicarContacto();
      const pendiente = Math.abs(pContacto.tx - pContacto.x) > .001 || Math.abs(pContacto.ty - pContacto.y) > .001;
      if (pendiente && activo && contactoVisible && !document.hidden && !reduce.matches) {
        pContacto.raf = window.requestAnimationFrame(animarContacto);
      } else if (!pendiente) {
        pContacto.x = pContacto.tx;
        pContacto.y = pContacto.ty;
        aplicarContacto();
      }
    }

    function programarContacto() {
      if (!pContacto.raf && activo && contactoVisible && !document.hidden && !reduce.matches) {
        pContacto.raf = window.requestAnimationFrame(animarContacto);
      }
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entrada]) => {
        contactoVisible = entrada.isIntersecting;
        if (!contactoVisible && pContacto.raf) {
          window.cancelAnimationFrame(pContacto.raf);
          pContacto.raf = 0;
        }
      }).observe(contacto);
    }

    window.addEventListener('scroll', () => { marcoContacto = null; }, { passive: true });
    window.addEventListener('resize', () => { marcoContacto = null; }, { passive: true });

    contacto.addEventListener('pointerenter', evento => {
      if (evento.pointerType === 'touch') return;
      marcoContacto = contacto.getBoundingClientRect();
    }, { passive: true });

    contacto.addEventListener('pointermove', evento => {
      if (!activo || !contactoVisible || reduce.matches || evento.pointerType === 'touch' || tactil.matches) return;
      if (!marcoContacto) marcoContacto = contacto.getBoundingClientRect();
      if (!marcoContacto.width || !marcoContacto.height) return;
      pContacto.tx = Math.max(-1, Math.min(1, ((evento.clientX - marcoContacto.left) / marcoContacto.width) * 2 - 1));
      pContacto.ty = Math.max(-1, Math.min(1, ((evento.clientY - marcoContacto.top) / marcoContacto.height) * 2 - 1));
      programarContacto();
    }, { passive: true });

    contacto.addEventListener('pointerleave', () => {
      marcoContacto = null;
      pContacto.tx = 0;
      pContacto.ty = 0;
      programarContacto();
    }, { passive: true });

    for (const tarjeta of tarjetasContacto) {
      vincularDestelloTarjeta(tarjeta);
    }
  }

})();
