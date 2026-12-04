(() => {
  'use strict';

  const portada = document.querySelector('.tri');
  if (!portada) return;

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
  const acentos = [...portada.querySelectorAll('[data-tri-color]')];
  const reflejos = [...portada.querySelectorAll('.tri__reflejo')];
  // Cada tramo vincula la fracción de tiempo con el radio alcanzado.
  const recorrido = [[0, 0], [.18, .10], [.72, .83], [1, 1]];
  const terminal = [
    ['python -V', 'Python 3'],
    ['git status', '✔'],
    ['ls', 'app.py  db.sql'],
  ];

  let activo = !reduce.matches;
  let ambiente = 'mixto';
  let transicion = null;
  let visible = true;
  let ciclo = 0;
  let linea = 0;
  let letra = terminal[0][0].length;
  let espera = 40;
  const tactil = window.matchMedia('(pointer: coarse)');
  const puntero = { x: 0, y: 0, tx: 0, ty: 0, raf: 0 };

  function aplicarPuntero() {
    portada.style.setProperty('--tri-mx', puntero.x.toFixed(4));
    portada.style.setProperty('--tri-my', puntero.y.toFixed(4));
  }

  function animarPuntero() {
    puntero.raf = 0;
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
    if (!puntero.raf && activo && visible && !document.hidden && !reduce.matches) {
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
    for (const linea of portada.querySelectorAll('.tri__titulo > [aria-hidden]')) {
      const palabras = linea.textContent.trim().split(/\s+/);
      const apellido = linea.classList.contains('tri__apellido');
      const contenido = document.createDocumentFragment();

      for (const [indice, palabra] of palabras.entries()) {
        if (indice > 0) contenido.append(' ');
        const grupo = document.createElement('span');
        grupo.className = 'tri__palabra';

        for (const caracter of palabra) {
          const letra = document.createElement('span');
          letra.className = 'tri__letra';
          letra.dataset.triLetra = apellido ? 'apellido' : 'nombre';
          letra.style.setProperty('--tri-letra-orden', String(segmentos.length));
          letra.textContent = caracter;
          grupo.append(letra);
          segmentos.push(letra);
        }
        contenido.append(grupo);
      }
      linea.replaceChildren(contenido);
    }
    return segmentos;
  }

  function actualizarTerminal() {
    if (espera > 0) {
      espera -= 1;
      if (espera === 0) {
        linea = (linea + 1) % terminal.length;
        letra = 1;
        salida.textContent = '\u00a0';
        comando.textContent = terminal[linea][0].slice(0, 1);
      }
      return;
    }

    const [orden, resultado] = terminal[linea];
    letra += 1;
    comando.textContent = orden.slice(0, letra);
    if (letra === orden.length) {
      salida.textContent = resultado;
      espera = 42;
    }
  }

  function sincronizar() {
    const animar = activo && visible && !document.hidden;
    portada.toggleAttribute('data-en-movimiento', activo);
    portada.toggleAttribute('data-en-pantalla', animar);
    if (animar) portada.setAttribute('data-animado', '');

    if (animar && !ciclo) ciclo = window.setInterval(actualizarTerminal, 62);
    if (!animar && ciclo) {
      window.clearInterval(ciclo);
      ciclo = 0;
    }
    if (!animar) reiniciarPuntero(true);
  }

  function fijarAmbiente() {
    if (transicion) {
      transicion.revelado.onfinish = null;
      transicion.revelado.cancel();
      for (const animacion of transicion.efectos) animacion.cancel();
      transicion = null;
    }

    for (const [nombre, escena] of escenas) {
      escena.toggleAttribute('data-escena-visible', nombre === ambiente);
      escena.removeAttribute('data-escena-entrante');
    }
    onda.removeAttribute('data-onda-activa');
  }

  function medirElementos() {
    return [...letras, ...acentos, ...reflejos].map(elemento => {
      const rect = elemento.getBoundingClientRect();
      return { elemento, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    });
  }

  function llegadaOnda(distancia, radio, duracion) {
    const avance = Math.min(distancia / radio, 1);
    const i = recorrido.findIndex(([tiempo, radioTramo], paso) => paso > 0 && avance <= radioTramo);
    const [tiempoInicio, radioInicio] = recorrido[i - 1];
    const [tiempoFin, radioFin] = recorrido[i];
    const parte = (avance - radioInicio) / (radioFin - radioInicio);
    return (tiempoInicio + (tiempoFin - tiempoInicio) * parte) * duracion;
  }

  function animarCursorLinux(mediciones, duracion) {
    const letrasApellido = mediciones.filter(({ elemento }) => elemento.dataset.triLetra === 'apellido');
    const rect = apellido.getBoundingClientRect();
    const demora = duracion * .19;
    const recorridoCursor = duracion * .62;
    const paso = recorridoCursor / letrasApellido.length;
    const tiempos = new Map();
    const fotogramas = letrasApellido.map(({ elemento, x, y }, indice) => {
      tiempos.set(elemento, demora + paso * indice);
      return {
        offset: indice / letrasApellido.length,
        transform: `translate(${x - rect.left}px, ${y - rect.top}px) translate(-50%, -50%)`,
        opacity: .94,
        easing: 'steps(1, end)',
      };
    });
    const ultimo = fotogramas.at(-1);
    fotogramas.push({ ...ultimo, offset: 1, opacity: 0 });

    const animacion = cursorNombre.animate(fotogramas, { delay: demora, duration: recorridoCursor });
    return { tiempos, animacion };
  }

  function animarLetra(elemento, sistema, colores, opciones) {
    const esApellido = elemento.dataset.triLetra === 'apellido';
    const inicio = esApellido ? colores.anterior : '#f7f7fd';
    const final = esApellido ? colores.nuevo : '#f7f7fd';
    const enReposo = { transform: 'none', textShadow: '0 0 0 transparent' };
    let centro = { transform: 'translateY(-.1em)', textShadow: `0 0 .16em ${colores.nuevo}`, offset: .34 };
    let easing = 'ease-out';

    if (sistema === 'windows') {
      centro = { transform: 'translate(-.11em, .045em) scaleX(.93)',
        textShadow: `0 0 .16em ${colores.nuevo}`, offset: .28 };
      easing = 'cubic-bezier(.3, .15, .25, 1)';
    } else if (sistema === 'linux') {
      centro = { ...enReposo, textShadow: '0 0 .28em #ffc785', offset: .25 };
    } else if (sistema === 'mac') {
      centro = { transform: 'translateY(-.16em) scale(1.055)',
        textShadow: '0 0 .34em #ffc1d9', offset: .45 };
      easing = 'cubic-bezier(.42, 0, .36, 1)';
    }

    return elemento.animate([
      { ...enReposo, color: inicio },
      { ...centro, color: colores.nuevo },
      { ...enReposo, color: final },
    ], { ...opciones, easing, fill: 'backwards' });
  }

  function animarReaccion(mediciones, punto, radio, duracion, colores, sistema) {
    const cursor = sistema === 'linux' ? animarCursorLinux(mediciones, duracion) : null;
    const centros = sistema === 'windows'
      ? mediciones.filter(({ elemento }) => elemento.dataset.triLetra).map(({ x }) => x)
      : [];
    const inicioBarrido = Math.min(...centros);
    const anchoBarrido = Math.max(...centros) - inicioBarrido;

    const efectos = mediciones.map(({ elemento, x, y }) => {
      const dx = x - punto.x;
      const dy = y - punto.y;
      const llegada = Math.min(llegadaOnda(Math.hypot(dx, dy), radio, duracion), duracion - 145);
      const opciones = { delay: llegada, duration: Math.min(320, duracion - llegada), easing: 'ease-out' };

      if (elemento.dataset.triLetra) {
        if (sistema === 'windows') {
          const progreso = (x - inicioBarrido) / Math.max(anchoBarrido, 1);
          opciones.delay = duracion * (.13 + .53 * progreso);
          opciones.duration = Math.min(255, duracion - opciones.delay);
        } else if (cursor?.tiempos.has(elemento)) {
          opciones.delay = cursor.tiempos.get(elemento);
          opciones.duration = Math.min(175, duracion - opciones.delay);
        } else if (sistema === 'mac') {
          opciones.duration = Math.min(430, duracion - llegada);
        }
        return animarLetra(elemento, sistema, colores, opciones);
      }

      const propiedad = elemento.dataset.triColor;
      if (propiedad) {
        return elemento.animate([
          { [propiedad]: colores.anterior },
          { [propiedad]: colores.nuevo },
        ], { ...opciones, fill: 'backwards' });
      }

      elemento.style.setProperty('--tri-ang-reflejo', `${Math.atan2(dy, dx)}rad`);
      return elemento.animate([
        { opacity: 0, transform: 'scale(.94)' },
        { opacity: .68, transform: 'scale(1)', offset: .32 },
        { opacity: 0, transform: 'scale(1.045)' },
      ], opciones);
    });
    if (cursor) efectos.push(cursor.animacion);
    return efectos;
  }

  function cambiarAmbiente(destino, punto, nombre = '') {
    if (destino === ambiente) return;
    // La última selección queda como base si se pulsa otro cuadro durante la onda.
    fijarAmbiente();
    const rect = portada.getBoundingClientRect();
    const x = punto.x - rect.left;
    const y = punto.y - rect.top;
    const siguiente = escenas.get(destino);
    const dentro = x >= 0 && x <= rect.width && y >= 0 && y <= rect.height;
    const animar = dentro && activo && !reduce.matches && typeof siguiente.animate === 'function';
    const anterior = animar ? getComputedStyle(portada).getPropertyValue('--tri-accent').trim() : '';
    const mediciones = animar ? medirElementos() : [];

    ambiente = destino;
    portada.dataset.modo = ambiente;
    for (const boton of entornos) {
      boton.setAttribute('aria-pressed', String(boton.dataset.entorno === ambiente));
    }

    aviso.textContent = ambiente === 'mixto' ? aviso.dataset.mixto : `${aviso.dataset.mensaje}: ${nombre}.`;

    if (!animar) {
      fijarAmbiente();
      return;
    }

    const radio = Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y)) + 36;
    const dimension = `${radio * 2}px`;
    Object.assign(onda.style, { left: `${x}px`, top: `${y}px`, width: dimension, height: dimension });
    siguiente.setAttribute('data-escena-entrante', '');
    onda.setAttribute('data-onda-activa', '');

    const centro = `at ${x}px ${y}px`;
    const duracion = Math.max(720, Math.min(1080, radio * .88));
    const ritmo = { duration: duracion, easing: 'linear', fill: 'both' };
    const revelado = siguiente.animate(recorrido.map(([offset, avance]) => ({
      offset, clipPath: `circle(${radio * avance}px ${centro})`,
    })), ritmo);
    const opacidades = [.86, 1, .62, 0];
    const anillo = onda.animate(recorrido.map(([offset, avance], i) => ({
      offset, transform: `scale(${Math.max(.006, avance)})`, opacity: opacidades[i],
    })), ritmo);
    const nuevo = getComputedStyle(portada).getPropertyValue('--tri-accent').trim();
    transicion = {
      revelado,
      efectos: [anillo, ...animarReaccion(mediciones, punto, radio, duracion, { anterior, nuevo }, destino)],
    };
    revelado.onfinish = () => fijarAmbiente();
  }

  for (const ventana of entornos) {
    let temporizadorToque = 0;
    ventana.addEventListener('pointerdown', evento => {
      if (!activo || evento.pointerType !== 'touch') return;
      const marco = ventana.getBoundingClientRect();
      if (!marco.width || !marco.height) return;
      ventana.style.setProperty('--brillo-x', `${100 * (evento.clientX - marco.left) / marco.width}%`);
      ventana.style.setProperty('--brillo-y', `${100 * (evento.clientY - marco.top) / marco.height}%`);
      ventana.setAttribute('data-toque', '');
      window.clearTimeout(temporizadorToque);
      temporizadorToque = window.setTimeout(() => ventana.removeAttribute('data-toque'), 420);
    }, { passive: true });

    ventana.addEventListener('click', evento => {
      const origen = ventana.getBoundingClientRect();
      const punto = evento.detail
        ? { x: evento.clientX, y: evento.clientY }
        : { x: origen.left + origen.width / 2, y: origen.top + origen.height / 2 };
      const eleccion = ventana.dataset.entorno;
      const destino = ambiente === eleccion ? 'mixto' : eleccion;
      const nombre = ventana.querySelector('.tri__cabecera span').textContent;
      if (tactil.matches && activo && !reduce.matches) {
        try { navigator.vibrate?.(10); } catch {}
        const marco = portada.getBoundingClientRect();
        if (marco.width && marco.height) {
          puntero.tx = Math.max(-1, Math.min(1, ((punto.x - marco.left) / marco.width) * 2 - 1)) * .65;
          puntero.ty = Math.max(-1, Math.min(1, ((punto.y - marco.top) / marco.height) * 2 - 1)) * .5;
          programarPuntero();
          window.setTimeout(() => reiniciarPuntero(false), 650);
        }
      }
      cambiarAmbiente(destino, punto, nombre);
    });
    ventana.addEventListener('pointermove', evento => {
      if (!activo || evento.pointerType === 'touch') return;
      const marco = ventana.getBoundingClientRect();
      ventana.style.setProperty('--brillo-x', `${100 * (evento.clientX - marco.left) / marco.width}%`);
      ventana.style.setProperty('--brillo-y', `${100 * (evento.clientY - marco.top) / marco.height}%`);
    });

    ventana.addEventListener('pointerleave', () => {
      ventana.style.removeProperty('--brillo-x');
      ventana.style.removeProperty('--brillo-y');
    });
  }

  window.addEventListener('scroll', () => {
    if (!tactil.matches || !activo || !visible || reduce.matches) return;
    const alto = portada.offsetHeight || window.innerHeight || 1;
    const avance = Math.max(0, Math.min(1, window.scrollY / alto));
    puntero.ty = avance * .85;
    puntero.tx = avance * .28;
    programarPuntero();
  }, { passive: true });

  portada.addEventListener('pointermove', evento => {
    if (!activo || !visible || reduce.matches || evento.pointerType === 'touch') return;
    const marco = portada.getBoundingClientRect();
    if (!marco.width || !marco.height) return;
    const rx = Math.max(0, Math.min(1, (evento.clientX - marco.left) / marco.width));
    const ry = Math.max(0, Math.min(1, (evento.clientY - marco.top) / marco.height));
    puntero.tx = rx * 2 - 1;
    puntero.ty = ry * 2 - 1;
    programarPuntero();
  });

  portada.addEventListener('pointerleave', () => reiniciarPuntero(false));

  document.addEventListener('click', evento => {
    if (!evento.detail || evento.target.closest('.tri [data-entorno]')) return;
    cambiarAmbiente('mixto', { x: evento.clientX, y: evento.clientY });
  }, { capture: true });

  reduce.addEventListener('change', evento => {
    activo = !evento.matches;
    if (!activo) {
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

  document.addEventListener('visibilitychange', sincronizar);
  if (activo) portada.setAttribute('data-intro', '');
  sincronizar();

  /* Cierre Tri-OS (#contacto): parallax sutil del horizonte y destello tactil/cursor solo en tarjetas */
  const contacto = document.getElementById('contacto');
  if (contacto) {
    const tarjetasContacto = [...contacto.querySelectorAll('.contacto__fila--correo, .contacto__item--linkedin, .contacto__item--github')];
    const pContacto = { x: 0, y: 0, tx: 0, ty: 0, raf: 0 };
    let contactoVisible = false;

    function animarContacto() {
      pContacto.raf = 0;
      pContacto.x += (pContacto.tx - pContacto.x) * .085;
      pContacto.y += (pContacto.ty - pContacto.y) * .085;
      contacto.style.setProperty('--contacto-mx', pContacto.x.toFixed(4));
      contacto.style.setProperty('--contacto-my', pContacto.y.toFixed(4));
      const pendiente = Math.abs(pContacto.tx - pContacto.x) > .001 || Math.abs(pContacto.ty - pContacto.y) > .001;
      if (pendiente && activo && contactoVisible && !document.hidden && !reduce.matches) {
        pContacto.raf = window.requestAnimationFrame(animarContacto);
      } else if (!pendiente) {
        pContacto.x = pContacto.tx;
        pContacto.y = pContacto.ty;
        contacto.style.setProperty('--contacto-mx', pContacto.x.toFixed(4));
        contacto.style.setProperty('--contacto-my', pContacto.y.toFixed(4));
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

    contacto.addEventListener('pointermove', evento => {
      if (!activo || !contactoVisible || reduce.matches || evento.pointerType === 'touch') return;
      const marco = contacto.getBoundingClientRect();
      if (!marco.width || !marco.height) return;
      pContacto.tx = Math.max(-1, Math.min(1, ((evento.clientX - marco.left) / marco.width) * 2 - 1));
      pContacto.ty = Math.max(-1, Math.min(1, ((evento.clientY - marco.top) / marco.height) * 2 - 1));
      programarContacto();
    });

    contacto.addEventListener('pointerleave', () => {
      pContacto.tx = 0;
      pContacto.ty = 0;
      programarContacto();
    });

    for (const tarjeta of tarjetasContacto) {
      let timer = 0;
      tarjeta.addEventListener('pointermove', evento => {
        if (!activo || reduce.matches || evento.pointerType === 'touch') return;
        const marco = tarjeta.getBoundingClientRect();
        if (!marco.width || !marco.height) return;
        tarjeta.style.setProperty('--brillo-x', `${100 * (evento.clientX - marco.left) / marco.width}%`);
        tarjeta.style.setProperty('--brillo-y', `${100 * (evento.clientY - marco.top) / marco.height}%`);
      });
      tarjeta.addEventListener('pointerdown', evento => {
        if (!activo || reduce.matches || evento.pointerType !== 'touch') return;
        const marco = tarjeta.getBoundingClientRect();
        if (!marco.width || !marco.height) return;
        tarjeta.style.setProperty('--brillo-x', `${100 * (evento.clientX - marco.left) / marco.width}%`);
        tarjeta.style.setProperty('--brillo-y', `${100 * (evento.clientY - marco.top) / marco.height}%`);
        tarjeta.setAttribute('data-toque', '');
        window.clearTimeout(timer);
        timer = window.setTimeout(() => tarjeta.removeAttribute('data-toque'), 420);
      }, { passive: true });
      tarjeta.addEventListener('pointerleave', () => {
        tarjeta.style.removeProperty('--brillo-x');
        tarjeta.style.removeProperty('--brillo-y');
      });
    }
  }

})();
