/**
 * Control de rendimiento: mide con Lighthouse (perfil móvil) las páginas en español e inglés.
 *
 * Aplica límites fijos a las medidas estables y compara con la base, medida en la misma
 * máquina, la nota de rendimiento, el TBT y el tiempo de ejecución de los scripts. Los límites
 * están en `presupuestos-rendimiento.json`.
 *
 * Uso (desde la raíz del repositorio):
 *     node scripts/control_rendimiento.mjs                           # solo los límites fijos
 *     node scripts/control_rendimiento.mjs --base ../copia-de-main   # también compara
 *     node scripts/control_rendimiento.mjs --base BASE --pr PR --informes CARPETA
 *
 * Códigos de salida: 0 = sin empeoramiento (puede haber avisos), 1 = el rendimiento empeoró
 * o supera un límite, 2 = no se pudo medir.
 */

import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { gzipSync } from 'node:zlib';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = dirname(AQUI);
const KB = 1024;

const SIN_EMPEORAR = 0;
const EMPEORA = 1;
const SIN_MEDIR = 2;

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/vnd.microsoft.icon',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf',
};
const CON_GZIP = new Set(['.html', '.css', '.js', '.mjs', '.json', '.xml', '.svg']);

/** Medidas con límite fijo. `recursos` indica qué tipos de archivo explican el peso. */
const MEDIDAS = {
  accesibilidad: { nombre: 'Accesibilidad', categoria: 'accessibility', decimales: 0 },
  buenasPracticas: { nombre: 'Buenas prácticas', categoria: 'best-practices', decimales: 0 },
  seo: { nombre: 'SEO', categoria: 'seo', decimales: 0 },
  cls: { nombre: 'CLS', decimales: 4 },
  lcpSegundos: { nombre: 'LCP', decimales: 2, unidad: 's' },
  pesoTotalKB: { nombre: 'Peso total', decimales: 1, unidad: 'KB', recursos: null },
  imagenesKB: { nombre: 'Imágenes', decimales: 1, unidad: 'KB', recursos: ['Image'] },
  cssYJavascriptKB: { nombre: 'CSS + JavaScript', decimales: 1, unidad: 'KB', recursos: ['Stylesheet', 'Script'] },
};

/** Milisegundos del móvil que simula Lighthouse. Solo se comparan con la base. */
const DE_JAVASCRIPT = { tbtMs: 'TBT (bloqueo)', scriptsMs: 'Ejecución de scripts' };

/** Grupos en los que Lighthouse reparte el trabajo del hilo principal. */
const GRUPOS = ['parseHTML', 'styleLayout', 'paintCompositeRender', 'scriptParseCompile', 'scriptEvaluation', 'garbageCollection', 'other'];

/** Fallo de la herramienta o de la preparación: nunca significa que la web haya empeorado. */
export class ErrorMedicion extends Error {}

// ---------------------------------------------------------------------------
// Reglas de decisión (sin navegador ni archivos)
// ---------------------------------------------------------------------------

export function mediana(valores) {
  if (!valores.length || !valores.every(Number.isFinite)) {
    throw new ErrorMedicion('hay una medida vacía o no numérica');
  }
  const orden = [...valores].sort((a, b) => a - b);
  const mitad = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[mitad] : (orden[mitad - 1] + orden[mitad]) / 2;
}

/** Justo en el límite se acepta. */
export function cumple(valor, limite) {
  if (!Number.isFinite(valor)) throw new ErrorMedicion('hay una medida vacía o no numérica');
  return 'minimo' in limite ? valor >= limite.minimo : valor <= limite.maximo;
}

/**
 * Decide a partir de los puntos que el PR saca de menos en cada tanda.
 * Devuelve `bien`, `aviso`, `repetir` (falta la segunda tanda), `sin-confirmar` o `fallo`.
 */
export function decidirNota(primera, segunda, { avisoPuntos, falloPuntos }) {
  if (!Number.isFinite(primera)) throw new ErrorMedicion('falta la comparación con la base');
  if (primera >= falloPuntos) {
    if (segunda === undefined) return 'repetir';
    if (!Number.isFinite(segunda)) throw new ErrorMedicion('falta la segunda tanda');
    return segunda >= falloPuntos ? 'fallo' : 'sin-confirmar';
  }
  return primera >= avisoPuntos ? 'aviso' : 'bien';
}

/**
 * Decide si el bloqueo de JavaScript empeora. La nota no basta: cuando la base ya ha perdido casi
 * todos los puntos del TBT, no puede bajar más. Cada tanda es `{ base, pr }` en milisegundos.
 * Devuelve `bien`, `repetir`, `sin-confirmar` o `fallo`.
 */
export function decidirTbt(primera, segunda, { falloTbtMs, falloTbtVeces }) {
  return decidirSubida(primera, segunda, ({ base, pr }) => pr - base >= falloTbtMs && pr >= base * falloTbtVeces);
}

/**
 * Igual que `decidirTbt`, con el tiempo de ejecución de los scripts. En una máquina lenta el TBT de
 * la base sube tanto que tapa un script malo; esta medida no, por eso no exige llegar al doble.
 */
export function decidirScripts(primera, segunda, { falloScriptsMs }) {
  return decidirSubida(primera, segunda, ({ base, pr }) => pr - base >= falloScriptsMs);
}

function decidirSubida(primera, segunda, empeora) {
  const comprobar = (tanda) => {
    if (!Number.isFinite(tanda.base) || !Number.isFinite(tanda.pr)) throw new ErrorMedicion('falta una medida de JavaScript en una tanda');
    return empeora(tanda);
  };
  if (!comprobar(primera)) return 'bien';
  if (segunda === undefined) return 'repetir';
  return comprobar(segunda) ? 'fallo' : 'sin-confirmar';
}

/** Comprueba que una tanda tiene todas las cargas que se pidieron. */
export function exigirCompleta(tanda, versiones, cargas) {
  for (const version of versiones) {
    const hechas = tanda?.[version]?.length ?? 0;
    if (hechas !== cargas) {
      throw new ErrorMedicion(`hay ${hechas} cargas de ${cargas} en una página (${nombreVersion(version)})`);
    }
  }
}

/**
 * Aplica todas las reglas. `tandas` es `{ ES: [{ base: [...], pr: [...] }, segunda?], EN: ... }`.
 * Los límites fijos se miran en la primera tanda; la segunda solo confirma lo que se
 * compara con la base.
 */
export function evaluar(tandas, config, conBase) {
  const versiones = conBase ? ['base', 'pr'] : ['pr'];
  const resultado = { fallos: [], avisos: [], paginas: {} };

  for (const pagina of Object.keys(config.paginas)) {
    const [primera, segunda] = tandas[pagina] ?? [];
    exigirCompleta(primera, versiones, config.cargasPorTanda);
    const filas = {};
    const med = (tanda, version, clave) => mediana(tanda[version].map((carga) => carga[clave]));

    for (const [clave, medida] of Object.entries(MEDIDAS)) {
      const limite = config.limites[clave];
      const pr = med(primera, 'pr', clave);
      const base = conBase ? med(primera, 'base', clave) : null;
      const bien = cumple(pr, limite);
      filas[clave] = { base, pr, limite, estado: bien ? 'bien' : 'fallo' };
      if (!bien) {
        const sentido = 'minimo' in limite ? 'el mínimo es' : 'el máximo es';
        const previa = conBase && !cumple(base, limite) ? ' La base ya incumplía este límite.' : '';
        resultado.fallos.push({
          pagina,
          texto: `${medida.nombre}: ${cifra(clave, pr)}; ${sentido} ${cifra(clave, limite.minimo ?? limite.maximo)}.${previa}`,
          causas: buscarCausas(clave, primera),
        });
      } else {
        const fuera = primera.pr.filter((carga) => !cumple(carga[clave], limite));
        if (fuera.length) {
          filas[clave].estado = 'aviso';
          resultado.avisos.push({
            pagina,
            texto: `${medida.nombre}: la mediana cumple, pero ${fuera.length} de ${config.cargasPorTanda} cargas quedan fuera del límite.`,
            causas: buscarCausas(clave, { ...primera, pr: fuera }),
          });
        }
      }
    }

    const nota = { base: conBase ? med(primera, 'base', 'rendimiento') : null, pr: med(primera, 'pr', 'rendimiento'), estado: 'informativo' };
    const tbt = { base: conBase ? med(primera, 'base', 'tbtMs') : null, pr: med(primera, 'pr', 'tbtMs'), estado: 'informativo' };
    const scripts = { base: conBase ? med(primera, 'base', 'scriptsMs') : null, pr: med(primera, 'pr', 'scriptsMs'), estado: 'informativo' };
    if (conBase) {
      const puntos = [nota.base - nota.pr];
      if (segunda) {
        exigirCompleta(segunda, versiones, config.cargasPorTanda);
        nota.segunda = { base: med(segunda, 'base', 'rendimiento'), pr: med(segunda, 'pr', 'rendimiento') };
        tbt.segunda = { base: med(segunda, 'base', 'tbtMs'), pr: med(segunda, 'pr', 'tbtMs') };
        scripts.segunda = { base: med(segunda, 'base', 'scriptsMs'), pr: med(segunda, 'pr', 'scriptsMs') };
        puntos.push(nota.segunda.base - nota.segunda.pr);
      }
      nota.estado = decidirNota(puntos[0], puntos[1], config.comparacionConBase);
      const detalle = `${nota.pr} frente a ${nota.base} en la base`;
      if (nota.estado === 'fallo') {
        resultado.fallos.push({
          pagina,
          texto: `Nota de rendimiento: ${puntos[0]} puntos menos que la base (${detalle}). La segunda tanda lo confirma con ${puntos[1]} menos.`,
          causas: buscarCausas('rendimiento', primera),
        });
      } else if (nota.estado === 'sin-confirmar') {
        const otra = puntos[1] >= 0 ? `${puntos[1]} menos` : `${-puntos[1]} más`;
        resultado.avisos.push({
          pagina,
          texto: `Nota de rendimiento: ${puntos[0]} puntos menos que la base (${detalle}), pero la segunda tanda no lo confirma (${otra}).`,
          causas: [],
        });
      } else if (nota.estado === 'aviso') {
        resultado.avisos.push({
          pagina,
          texto: `Nota de rendimiento: ${puntos[0]} puntos menos que la base (${detalle}). Falla a partir de ${config.comparacionConBase.falloPuntos}, en dos tandas.`,
          causas: buscarCausas('rendimiento', primera),
        });
      }

      tbt.estado = decidirTbt(tbt, tbt.segunda, config.comparacionConBase);
      scripts.estado = decidirScripts(scripts, scripts.segunda, config.comparacionConBase);
      for (const [clave, datos] of [['tbtMs', tbt], ['scriptsMs', scripts]]) {
        const frente = ({ base, pr }) => `${cifra(clave, pr)} frente a ${cifra(clave, base)} en la base`;
        if (datos.estado === 'fallo') {
          resultado.fallos.push({
            pagina,
            texto: `${DE_JAVASCRIPT[clave]}: ${frente(datos)}. La segunda tanda lo confirma: ${frente(datos.segunda)}.`,
            causas: buscarCausas(clave, primera),
          });
        } else if (datos.estado === 'sin-confirmar') {
          resultado.avisos.push({
            pagina,
            texto: `${DE_JAVASCRIPT[clave]}: ${frente(datos)}, pero la segunda tanda no lo confirma: ${frente(datos.segunda)}.`,
            causas: [],
          });
        }
      }
    }
    resultado.paginas[pagina] = { nota, tbt, scripts, filas };
  }

  if (!Object.keys(resultado.paginas).length) throw new ErrorMedicion('no hay ninguna página que medir');
  return resultado;
}

/** Explica una medida mala con lo que dice la carga del PR más cercana a la mediana. */
function buscarCausas(clave, tanda) {
  const valores = tanda.pr.map((carga) => carga[clave]);
  const centro = mediana(valores);
  const cercana = (cargas, objetivo) =>
    [...cargas].sort((a, b) => Math.abs(a[clave] - objetivo) - Math.abs(b[clave] - objetivo))[0];
  const carga = cercana(tanda.pr, centro);
  const base = tanda.base ? cercana(tanda.base, mediana(tanda.base.map((una) => una[clave]))) : null;
  const medida = MEDIDAS[clave];

  if (medida?.categoria) return carga.pistas.auditorias[medida.categoria];
  if (medida && 'recursos' in medida) return explicarPeso(carga, base, medida.recursos);
  if (clave === 'cls') return carga.pistas.desplazamientos;
  if (clave === 'lcpSegundos') return [...explicarPeso(carga, base, null), ...carga.pistas.scripts].slice(0, 4);
  if (clave === 'tbtMs') {
    const [peor] = carga.pistas.scripts;
    return [peor ? `lo que más bloquea es ${peor}` : 'ningún script destaca: revisa los estilos y las animaciones'];
  }
  if (clave === 'scriptsMs') {
    const lentos = carga.pistas.ejecucion;
    return lentos.length ? lentos : ['ningún script destaca: mira «mainthread-work-breakdown» en el informe'];
  }
  // La nota mezcla varias medidas: se muestran las tres que más pesan.
  const frente = (nombre, una) => {
    const de = (version) => cifra(una, mediana(tanda[version].map((cada) => cada[una])));
    return `${nombre}: ${de('pr')} frente a ${de('base')} en la base`;
  };
  return [frente('TBT', 'tbtMs'), frente('LCP', 'lcpSegundos'), frente('CLS', 'cls'), ...carga.pistas.scripts];
}

function explicarPeso(carga, base, tipos) {
  const previos = new Map((base?.recursos ?? []).map((recurso) => [recurso.ruta, recurso.bytes]));
  return carga.recursos
    .filter((recurso) => !tipos || tipos.includes(recurso.tipo))
    .map((recurso) => ({ ...recurso, antes: previos.get(recurso.ruta), crece: recurso.bytes - (previos.get(recurso.ruta) ?? 0) }))
    .filter((recurso) => !base || recurso.crece > KB / 2)
    .sort((a, b) => b.crece - a.crece)
    .slice(0, 3)
    .map(({ ruta, bytes, antes }) => {
      const tamano = `${numero(bytes / KB, 1)} KB`;
      if (!base) return `${codigo(ruta)}: ${tamano}`;
      return antes === undefined ? `${codigo(ruta)}: ${tamano}, no está en la base` : `${codigo(ruta)}: ${tamano}, antes ${numero(antes / KB, 1)} KB`;
    });
}

// ---------------------------------------------------------------------------
// Configuración y servidor
// ---------------------------------------------------------------------------

export function leerConfig(ruta) {
  let config;
  try {
    config = JSON.parse(readFileSync(ruta, 'utf-8'));
  } catch (error) {
    throw new ErrorMedicion(`no se puede leer el archivo de límites (${error.code ?? 'JSON no válido'})`);
  }
  const exigir = (condicion, que) => {
    if (!condicion) throw new ErrorMedicion(`el archivo de límites no es válido: ${que}`);
  };
  const positivo = (valor) => Number.isFinite(valor) && valor > 0;
  const paginas = Object.values(config?.paginas ?? {});
  exigir(paginas.length > 0 && paginas.every((p) => typeof p === 'string' && /^\/(.*\/)?$/.test(p)), 'faltan las páginas');
  exigir(Number.isInteger(config.cargasPorTanda) && config.cargasPorTanda >= 1, '`cargasPorTanda`');
  for (const [clave, medida] of Object.entries(MEDIDAS)) {
    const tipo = medida.categoria ? 'minimo' : 'maximo';
    exigir(Number.isFinite(config.limites?.[clave]?.[tipo]), `falta \`limites.${clave}.${tipo}\``);
  }
  const { avisoPuntos, falloPuntos } = config.comparacionConBase ?? {};
  exigir(positivo(avisoPuntos) && positivo(falloPuntos) && avisoPuntos <= falloPuntos, '`comparacionConBase`');
  const { falloTbtMs, falloTbtVeces, falloScriptsMs } = config.comparacionConBase;
  exigir(positivo(falloTbtMs), '`comparacionConBase.falloTbtMs`');
  exigir(Number.isFinite(falloTbtVeces) && falloTbtVeces >= 1, '`comparacionConBase.falloTbtVeces`');
  exigir(positivo(falloScriptsMs), '`comparacionConBase.falloScriptsMs`');
  exigir(positivo(config.tiempos?.maximoPorCargaSegundos) && positivo(config.tiempos?.maximoTotalMinutos), '`tiempos`');
  return config;
}

function comprobarCarpeta(carpeta, version, config) {
  for (const ruta of Object.values(config.paginas)) {
    const archivo = join(carpeta, ruta, 'index.html');
    if (!statSync(archivo, { throwIfNoEntry: false })?.isFile()) {
      throw new ErrorMedicion(`falta \`${ruta}index.html\` en la carpeta ${version === 'pr' ? 'del PR' : 'de la base'}`);
    }
  }
  return realpathSync.native(carpeta);
}

/** Sirve una carpeta en un puerto libre, con gzip en los archivos de texto como GitHub Pages. */
async function servir(carpeta) {
  const memoria = new Map();
  const leer = (ruta) => {
    if (!memoria.has(ruta)) {
      const real = realpathSync.native(ruta);
      if (!real.startsWith(carpeta + sep)) return null;
      const datos = readFileSync(real);
      const extension = extname(real).toLowerCase();
      memoria.set(ruta, { datos, gzip: CON_GZIP.has(extension) ? gzipSync(datos, { level: 6 }) : null, tipo: TIPOS[extension] ?? 'application/octet-stream' });
    }
    return memoria.get(ruta);
  };
  const servidor = createServer((peticion, respuesta) => {
    let archivo = null;
    try {
      const ruta = decodeURIComponent(new URL(peticion.url, 'http://127.0.0.1').pathname);
      let destino = resolve(carpeta, `.${ruta}`);
      const oculto = ruta.split(/[\\/]/).some((parte) => parte.startsWith('.'));
      if (!oculto && (destino === carpeta || destino.startsWith(carpeta + sep))) {
        if (statSync(destino).isDirectory()) {
          if (!ruta.endsWith('/')) {
            respuesta.writeHead(301, { Location: `${encodeURI(ruta)}/` }).end();
            return;
          }
          destino = join(destino, 'index.html');
        }
        archivo = leer(destino);
      }
    } catch {
      archivo = null;
    }
    if (!archivo) {
      respuesta.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('No existe');
      return;
    }
    const comprimir = archivo.gzip && /\bgzip\b/.test(peticion.headers['accept-encoding'] ?? '');
    const cuerpo = comprimir ? archivo.gzip : archivo.datos;
    respuesta.writeHead(200, {
      'Content-Type': archivo.tipo,
      'Content-Length': cuerpo.length,
      'Cache-Control': 'max-age=600',
      ...(archivo.gzip ? { Vary: 'Accept-Encoding' } : {}),
      ...(comprimir ? { 'Content-Encoding': 'gzip' } : {}),
    });
    respuesta.end(cuerpo);
  });
  await new Promise((listo, error) => servidor.once('error', error).listen(0, '127.0.0.1', listo));
  return {
    url: `http://127.0.0.1:${servidor.address().port}`,
    cerrar: () => {
      servidor.closeAllConnections();
      servidor.close();
    },
  };
}

// ---------------------------------------------------------------------------
// Medición
// ---------------------------------------------------------------------------

async function cargarHerramientas() {
  try {
    const { default: lighthouse } = await import('lighthouse');
    // chrome-launcher es una dependencia de Lighthouse: se busca desde su carpeta.
    const desdeLighthouse = createRequire(import.meta.resolve('lighthouse'));
    const lanzador = await import(pathToFileURL(desdeLighthouse.resolve('chrome-launcher')).href);
    const { version } = desdeLighthouse('../package.json');
    return { lighthouse, lanzador, version };
  } catch (error) {
    throw new ErrorMedicion(`no se puede cargar Lighthouse; ejecuta antes \`pnpm install\` (${error.code ?? error.message})`);
  }
}

function buscarChrome(lanzador) {
  let ruta;
  try {
    ruta = process.env.CHROME_PATH || lanzador.getChromePath();
  } catch {
    ruta = null;
  }
  if (!ruta || !statSync(ruta, { throwIfNoEntry: false })?.isFile()) {
    throw new ErrorMedicion('no se encuentra Chrome; instálalo o indica su ruta en la variable `CHROME_PATH`');
  }
  return ruta;
}

/** Carga una página una vez, en un Chrome nuevo con el perfil vacío. */
async function cargarPagina({ lighthouse, lanzador, chromePath }, url, temporal, maximoSegundos) {
  const perfil = mkdtempSync(join(temporal, 'perfil-'));
  let chrome;
  let reloj;
  try {
    chrome = await lanzador.launch({
      chromePath,
      chromeFlags: ['--headless=new'],
      userDataDir: perfil,
      logLevel: 'silent',
    });
    const { Browser: navegador } = await (await fetch(`http://127.0.0.1:${chrome.port}/json/version`)).json();
    const medicion = lighthouse(url, { port: chrome.port, output: 'html', locale: 'es', logLevel: 'silent' });
    medicion.catch(() => {}); // Si se agota el tiempo, su error posterior ya no importa.
    const limite = new Promise((_, rechazar) => {
      reloj = setTimeout(() => rechazar(new Error(`la página no terminó de cargar en ${maximoSegundos} s`)), maximoSegundos * 1000);
    });
    const { lhr, report } = (await Promise.race([medicion, limite])) ?? {};
    return { ...extraer(lhr), navegador, informe: report };
  } finally {
    clearTimeout(reloj);
    if (chrome) {
      const { process: proceso } = chrome;
      const cerrado = new Promise((listo) => (proceso.exitCode ?? proceso.signalCode) === null ? proceso.once('exit', listo) : listo());
      chrome.kill();
      await Promise.race([cerrado, esperar(5000, null, { ref: false })]);
    } else {
      lanzador.killAll(); // Arrancó a medias: que no quede abierto durante el reintento.
    }
    borrar(perfil); // Antes de la carga siguiente, para que no coincida con ella.
  }
}

/** Borra un perfil temporal. Si Windows aún lo tiene ocupado, se reintenta al final. */
function borrar(carpeta) {
  try {
    rmSync(carpeta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    return true;
  } catch {
    return false;
  }
}

/**
 * Tiempo de ejecución de los scripts. Lighthouse solo lista los grupos con alguna tarea, así que
 * `scriptEvaluation` puede faltar: es un 0 válido si la auditoría terminó, todos sus grupos son
 * conocidos y suman el total. En cualquier otro caso devuelve NaN, que rechaza la carga.
 */
function medirScripts(auditoria) {
  const grupos = auditoria?.details?.items;
  const total = auditoria?.numericValue;
  if (!auditoria || auditoria.scoreDisplayMode === 'error' || auditoria.errorMessage) return NaN;
  if (!Array.isArray(grupos) || !grupos.length || !Number.isFinite(total)) return NaN;
  if (!grupos.every(({ group, duration }) => GRUPOS.includes(group) && Number.isFinite(duration) && duration >= 0)) return NaN;
  if (Math.abs(grupos.reduce((suma, { duration }) => suma + duration, 0) - total) > 1) return NaN;
  return grupos.find(({ group }) => group === 'scriptEvaluation')?.duration ?? 0;
}

/** Saca las medidas del resultado de Lighthouse y rechaza cualquier carga incompleta. */
export function extraer(lhr) {
  if (!lhr) throw new Error('Lighthouse no devolvió ningún resultado');
  if (lhr.runtimeError) throw new Error(`Lighthouse: ${lhr.runtimeError.code}`);
  if (Object.keys(lhr.i18n?.icuMessagePaths ?? {}).some((id) => id.endsWith('| warningTimeout'))) {
    throw new Error('la página no terminó de cargar a tiempo');
  }
  const nota = (categoria) => {
    const score = lhr.categories?.[categoria]?.score;
    return Number.isFinite(score) ? Math.round(score * 100) : NaN;
  };
  const valor = (auditoria) => lhr.audits?.[auditoria]?.numericValue;
  const pesos = Object.fromEntries((lhr.audits?.['resource-summary']?.details?.items ?? []).map((item) => [item.resourceType, item.transferSize]));
  const medidas = {
    rendimiento: nota('performance'),
    tbtMs: valor('total-blocking-time'),
    scriptsMs: medirScripts(lhr.audits?.['mainthread-work-breakdown']),
    accesibilidad: nota('accessibility'),
    buenasPracticas: nota('best-practices'),
    seo: nota('seo'),
    cls: valor('cumulative-layout-shift'),
    lcpSegundos: valor('largest-contentful-paint') / 1000,
    pesoTotalKB: pesos.total / KB,
    imagenesKB: pesos.image / KB,
    cssYJavascriptKB: (pesos.stylesheet + pesos.script) / KB,
  };
  const vacias = Object.keys(medidas).filter((clave) => !Number.isFinite(medidas[clave]) || medidas[clave] < 0);
  if (!(medidas.lcpSegundos > 0)) vacias.push('lcpSegundos');
  if (!(pesos.document > 0)) vacias.push('pesoTotalKB');
  if (vacias.length) throw new Error(`Lighthouse no dio todas las medidas (${[...new Set(vacias)].join(', ')})`);

  const filas = (auditoria) => lhr.audits[auditoria]?.details?.items ?? [];
  const elemento = (nodo) => codigo(nodo?.snippet || nodo?.selector || 'elemento sin identificar');
  const ejecucion = filas('bootup-time').filter((item) => item.scripting > 0).sort((a, b) => b.scripting - a.scripting).slice(0, 3);
  const describir = (item) => `${codigo(rutaCorta(item.url))}: ${numero(item.scripting, 0)} ms de JavaScript`;
  const auditorias = {};
  for (const categoria of ['accessibility', 'best-practices', 'seo']) {
    auditorias[categoria] = lhr.categories[categoria].auditRefs
      .filter((ref) => ref.weight > 0 && lhr.audits[ref.id].score < 1)
      .slice(0, 5)
      .map((ref) => {
        const { title, details } = lhr.audits[ref.id];
        const nodo = details?.items?.find((item) => item.node)?.node;
        return `${texto(title)} (${codigo(ref.id)})${nodo ? `: ${elemento(nodo)}` : ''}`;
      });
  }
  return {
    ...medidas,
    recursos: filas('network-requests').map((item) => ({ ruta: rutaCorta(item.url), tipo: item.resourceType, bytes: item.transferSize ?? 0 })),
    pistas: {
      auditorias,
      desplazamientos: filas('layout-shifts').filter((item) => item.score >= 0.005).slice(0, 3).map((item) => `se desplaza ${elemento(item.node)} (${numero(item.score, 3)})`),
      ejecucion: ejecucion.map(describir),
      scripts: ejecucion.filter((item) => item.scripting > 200).map(describir),
    },
  };
}

class Medidor {
  constructor({ herramientas, config, servidores, informes, temporal }) {
    Object.assign(this, { herramientas, config, servidores, informes, temporal });
    this.inicio = Date.now();
    this.repetidas = [];
    this.navegadores = new Set();
  }

  async una(pagina, version, tanda, numeroCarga) {
    const nombre = `${pagina} ${nombreVersion(version)}, tanda ${tanda}, carga ${numeroCarga}`;
    const { maximoPorCargaSegundos, maximoTotalMinutos } = this.config.tiempos;
    for (let intento = 1; ; intento += 1) {
      if (Date.now() - this.inicio > maximoTotalMinutos * 60_000) {
        throw new ErrorMedicion(`se agotó el tiempo total (${maximoTotalMinutos} minutos) antes de ${nombre}`);
      }
      try {
        const url = this.servidores[version].url + this.config.paginas[pagina];
        const { informe, navegador, ...carga } = await cargarPagina(this.herramientas, url, this.temporal, maximoPorCargaSegundos);
        this.navegadores.add(navegador);
        if (this.informes) {
          const archivo = `${pagina}-tanda${tanda}-carga${numeroCarga}-${version}.html`.toLowerCase();
          writeFileSync(join(this.informes, archivo), limpiarRutas(informe), 'utf-8');
        }
        console.log(`  ${nombre}: nota ${carga.rendimiento}, TBT ${numero(carga.tbtMs, 0)} ms, scripts ${numero(carga.scriptsMs, 0)} ms, LCP ${numero(carga.lcpSegundos, 2)} s`);
        return carga;
      } catch (error) {
        const motivo = limpiarRutas(texto(error.message));
        console.log(`  ${nombre}: falló el intento ${intento} (${motivo})`);
        if (intento === 2) throw new ErrorMedicion(`${nombre} falló dos veces: ${motivo}`);
        this.repetidas.push(nombre);
      }
    }
  }

  /** Alterna base, PR, PR, base… para que un cambio de ritmo de la máquina afecte a las dos. */
  async tanda(paginas, versiones, numeroTanda) {
    const cargas = Object.fromEntries(paginas.map((pagina) => [pagina, Object.fromEntries(versiones.map((v) => [v, []]))]));
    for (let i = 0; i < this.config.cargasPorTanda; i += 1) {
      const orden = i % 2 ? [...versiones].reverse() : versiones;
      for (const pagina of paginas) {
        for (const version of orden) {
          cargas[pagina][version].push(await this.una(pagina, version, numeroTanda, i + 1));
        }
      }
    }
    return cargas;
  }
}

// ---------------------------------------------------------------------------
// Resumen
// ---------------------------------------------------------------------------

function nombreVersion(version) {
  return version === 'pr' ? 'PR' : 'base';
}

function numero(valor, decimales) {
  return valor.toFixed(decimales).replace('.', ',');
}

function cifra(clave, valor) {
  if (valor === null) return '—';
  const { decimales, unidad } = MEDIDAS[clave] ?? (clave in DE_JAVASCRIPT ? { decimales: 0, unidad: 'ms' } : { decimales: 0 });
  return numero(valor, decimales) + (unidad ? ` ${unidad}` : '');
}

/** Los textos de la página medida no son de fiar: se dejan en una línea y sin formato. */
function texto(valor) {
  return String(valor).replace(/\s+/g, ' ').replace(/[<>|[\]`*_]/g, (signo) => `\\${signo}`).trim().slice(0, 300);
}

function codigo(valor) {
  const limpio = String(valor).replace(/\s+/g, ' ').replaceAll('`', "'").replaceAll('|', '¦').trim();
  return `\`${limpio.length > 140 ? `${limpio.slice(0, 139)}…` : limpio}\``;
}

function rutaCorta(url) {
  try {
    const { protocol, hostname, host, pathname } = new URL(url);
    if (!protocol.startsWith('http')) return url.slice(0, 60);
    return hostname === '127.0.0.1' ? pathname : host + pathname;
  } catch {
    return String(url);
  }
}

const rutasPrivadas = new Set([RAIZ, homedir(), tmpdir()]);

/** Quita las rutas del equipo de los informes y mensajes. */
export function limpiarRutas(contenido) {
  let limpio = String(contenido);
  for (const ruta of [...rutasPrivadas].sort((a, b) => b.length - a.length)) {
    const conBarras = ruta.replaceAll('\\', '/');
    for (const forma of new Set([ruta.replaceAll('\\', '\\\\'), ruta, conBarras, encodeURI(conBarras)])) {
      limpio = limpio.replaceAll(forma, '[ruta]');
    }
  }
  return limpio;
}

const SIGNOS = { bien: '✅', fallo: '❌', aviso: '⚠️', 'sin-confirmar': '⚠️', informativo: '·' };
const INFORMATIVO = 'Este control es informativo por ahora: un resultado en rojo no impide fusionar.';

function lista(hallazgos) {
  return hallazgos.flatMap(({ pagina, texto: frase, causas }) => [`- **${pagina}** · ${frase}`, ...causas.map((causa) => `  - ${causa}`)]);
}

export function escribirResumen(resultado, { tandas, config, conBase, versiones, repetidas, minutos }) {
  const { fallos, avisos, paginas } = resultado;
  const lineas = [];
  const cuenta = (n, palabra) => `${n} ${palabra}${n === 1 ? '' : 's'}`;
  if (fallos.length) lineas.push(`❌ **El rendimiento empeoró o supera un límite: ${cuenta(fallos.length, 'problema')}.**`);
  else if (avisos.length) lineas.push(`⚠️ **Sin empeoramiento confirmado, con ${cuenta(avisos.length, 'aviso')}.**`);
  else lineas.push(conBase ? '✅ **El rendimiento no empeora.**' : '✅ **Las páginas cumplen todos los límites** (sin comparar con otra versión).');
  lineas.push('');
  if (fallos.length) lineas.push('### Qué ha fallado', '', ...lista(fallos), '');
  if (avisos.length) lineas.push('### Avisos', '', ...lista(avisos), '');

  const { avisoPuntos, falloPuntos, falloTbtMs, falloTbtVeces, falloScriptsMs } = config.comparacionConBase;
  for (const [pagina, { nota, tbt, scripts, filas }] of Object.entries(paginas)) {
    lineas.push(`### ${pagina} (\`${config.paginas[pagina]}\`)`, '');
    lineas.push('| Medida (mediana) | Base | PR | Diferencia | Límite | |', '|---|---:|---:|---:|---:|:-:|');
    const fila = (nombre, clave, { base, pr, estado }, limite) => {
      const diferencia = base === null ? '—' : `${pr - base > 0 ? '+' : ''}${cifra(clave, pr - base)}`.replace(/^[+-](0(?:,0+)?(?: |$))/, '$1');
      lineas.push(`| ${nombre} | ${cifra(clave, base)} | ${cifra(clave, pr)} | ${diferencia} | ${limite} | ${SIGNOS[estado]} |`);
    };
    fila('Nota de rendimiento', 'rendimiento', nota, conBase ? `menos de ${falloPuntos} puntos peor` : 'sin límite');
    if (nota.segunda) fila('Nota, segunda tanda', 'rendimiento', { ...nota.segunda, estado: nota.estado }, `menos de ${falloPuntos} puntos peor`);
    const topeTbt = `menos de +${falloTbtMs} ms o de ${numero(falloTbtVeces, 1).replace(',0', '')} veces la base`;
    fila('TBT (bloqueo)', 'tbtMs', tbt, conBase ? topeTbt : 'sin límite');
    if (tbt.segunda) fila('TBT, segunda tanda', 'tbtMs', { ...tbt.segunda, estado: tbt.estado }, topeTbt);
    const topeScripts = `menos de +${falloScriptsMs} ms`;
    fila('Ejecución de scripts', 'scriptsMs', scripts, conBase ? topeScripts : 'sin límite');
    if (scripts.segunda) fila('Ejecución, segunda tanda', 'scriptsMs', { ...scripts.segunda, estado: scripts.estado }, topeScripts);
    for (const [clave, datos] of Object.entries(filas)) {
      const { minimo, maximo } = datos.limite;
      fila(MEDIDAS[clave].nombre, clave, datos, minimo === undefined ? `≤ ${cifra(clave, maximo)}` : `≥ ${cifra(clave, minimo)}`);
    }
    lineas.push('');
  }

  if (fallos.length) {
    lineas.push(
      '### Qué hacer', '',
      '1. Mira la causa en «Qué ha fallado» y abre el informe de esa página.',
      '2. Corrige el cambio y sube otro commit: la medición se repite sola.',
      '3. Si el aumento es intencionado, cambia el límite en `scripts/presupuestos-rendimiento.json` y explica el motivo en el PR.',
      '',
    );
  }
  if (conBase) lineas.push(`La nota solo falla si el PR saca ${falloPuntos} puntos menos o más en dos tandas seguidas; desde ${avisoPuntos} hay aviso. El TBT, si en las dos sube ${falloTbtMs} ms o más y llega al menos a ${numero(falloTbtVeces, 1).replace(',0', '')} veces el de la base. La ejecución de scripts, si en las dos sube ${falloScriptsMs} ms o más.`, '');
  lineas.push('El TBT y la ejecución de scripts son milisegundos del móvil que simula Lighthouse, más lento que esta máquina.', '');
  lineas.push(INFORMATIVO, '');

  lineas.push('<details><summary>Notas de cada carga y versiones</summary>', '');
  for (const [pagina, rondas] of Object.entries(tandas)) {
    rondas.forEach((ronda, i) => {
      for (const [version, cargas] of Object.entries(ronda)) {
        lineas.push(`- ${pagina}, tanda ${i + 1}, ${nombreVersion(version)}: ${cargas.map((carga) => carga.rendimiento).join(', ')}`);
      }
    });
  }
  lineas.push(
    `- ${versiones.join(' · ')}`,
    `- Duración: ${numero(minutos, 1)} minutos. Cargas repetidas por un error: ${repetidas.length ? repetidas.join('; ') : 'ninguna'}.`,
    '', '</details>', '',
  );
  return lineas.join('\n');
}

function resumenSinMedir(motivo, versiones) {
  return [
    '⚠️ **No se pudo medir el rendimiento.** Esto no significa que haya empeorado.', '',
    `Motivo: ${motivo}.`, '',
    '### Qué hacer', '',
    '1. Vuelve a ejecutar el job: un fallo puntual de Chrome o de la máquina se arregla solo.',
    '2. Si se repite, abre la página en local y comprueba que termina de cargar.', '',
    INFORMATIVO, '',
    ...(versiones.length ? [versiones.join(' · '), ''] : []),
  ].join('\n');
}

// ---------------------------------------------------------------------------
// Programa
// ---------------------------------------------------------------------------

async function medirTodo(opciones, estado) {
  const config = leerConfig(opciones.limites);
  const conBase = opciones.base !== undefined;
  if (!conBase && process.env.GITHUB_EVENT_NAME === 'pull_request') {
    throw new ErrorMedicion('falta la carpeta de la base del PR');
  }
  const carpetas = {};
  if (conBase) {
    if (!opciones.base) throw new ErrorMedicion('la carpeta de la base está vacía');
    carpetas.base = resolve(opciones.base);
  }
  carpetas.pr = resolve(opciones.pr);
  const nombres = Object.keys(carpetas);
  for (const version of nombres) {
    rutasPrivadas.add(carpetas[version]);
    carpetas[version] = comprobarCarpeta(carpetas[version], version, config);
    rutasPrivadas.add(carpetas[version]);
  }

  const herramientas = await cargarHerramientas();
  estado.versiones.push(`Lighthouse ${herramientas.version}`);
  herramientas.chromePath = buscarChrome(herramientas.lanzador);
  estado.temporal = mkdtempSync(join(tmpdir(), 'control-rendimiento-'));
  const servidores = {};
  try {
    for (const version of nombres) servidores[version] = await servir(carpetas[version]);
    const medidor = new Medidor({ herramientas, config, servidores, informes: opciones.informes, temporal: estado.temporal });
    const paginas = Object.keys(config.paginas);

    console.log(`Primera tanda: ${paginas.length * nombres.length * config.cargasPorTanda} cargas, de una en una.`);
    const primera = await medidor.tanda(paginas, nombres, 1);
    const tandas = Object.fromEntries(paginas.map((pagina) => [pagina, [primera[pagina]]]));

    let resultado = evaluar(tandas, config, conBase);
    const pendiente = ({ nota, tbt, scripts }) => [nota, tbt, scripts].some(({ estado: decision }) => decision === 'repetir');
    const dudosas = paginas.filter((pagina) => pendiente(resultado.paginas[pagina]));
    if (dudosas.length) {
      console.log(`Segunda tanda para confirmar la diferencia en ${dudosas.join(' y ')}.`);
      const segunda = await medidor.tanda(dudosas, nombres, 2);
      for (const pagina of dudosas) tandas[pagina].push(segunda[pagina]);
      resultado = evaluar(tandas, config, conBase);
    }
    if (Object.values(resultado.paginas).some(pendiente)) {
      throw new ErrorMedicion('falta la segunda tanda');
    }

    estado.versiones.unshift([...medidor.navegadores].join(', '));
    const minutos = (Date.now() - medidor.inicio) / 60_000;
    return {
      codigo: resultado.fallos.length ? EMPEORA : SIN_EMPEORAR,
      resumen: escribirResumen(resultado, { tandas, config, conBase, versiones: estado.versiones, repetidas: medidor.repetidas, minutos }),
      datos: { ...resultado, versiones: estado.versiones, minutos, repetidas: medidor.repetidas, tandas },
    };
  } finally {
    for (const servidor of Object.values(servidores)) servidor.cerrar();
  }
}

function sinMedir(error, versiones = []) {
  const motivo = error instanceof ErrorMedicion ? error.message : `error inesperado: ${texto(error?.message ?? error)}`;
  return { codigo: SIN_MEDIR, resumen: resumenSinMedir(motivo, versiones), datos: { error: motivo } };
}

/** Muestra el resumen y lo guarda en el job y en la carpeta de informes. */
function publicar({ resumen, datos }, informes) {
  const limpio = limpiarRutas(resumen);
  console.log(`\n${limpio}`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${limpio}\n`, 'utf-8');
  if (informes) {
    writeFileSync(join(informes, 'resumen.md'), limpio, 'utf-8');
    writeFileSync(join(informes, 'resultado.json'), `${limpiarRutas(JSON.stringify(datos, null, 2))}\n`, 'utf-8');
  }
}

async function principal() {
  process.exitCode = SIN_MEDIR; // Solo cambia si se llega al final con todo medido.
  const estado = { versiones: [], temporal: null, informes: null };
  process.on('uncaughtException', (error) => {
    try {
      publicar(sinMedir(error, estado.versiones), estado.informes);
    } finally {
      process.exit(SIN_MEDIR);
    }
  });

  let final;
  try {
    const opciones = leerOpciones();
    if (opciones.informes) {
      opciones.informes = resolve(opciones.informes);
      mkdirSync(opciones.informes, { recursive: true });
      rutasPrivadas.add(opciones.informes);
      estado.informes = opciones.informes;
    }
    final = await medirTodo(opciones, estado);
  } catch (error) {
    final = sinMedir(error, estado.versiones);
  }
  publicar(final, estado.informes);

  if (estado.temporal && !borrar(estado.temporal)) console.log('No se pudo borrar el perfil temporal de Chrome.');
  process.exitCode = final.codigo;
  // Si queda algo abierto tras una carga cortada, no se espera por ello.
  setTimeout(() => process.exit(), 5000).unref();
}

function leerOpciones() {
  try {
    return parseArgs({
      options: {
        base: { type: 'string' },
        pr: { type: 'string', default: RAIZ },
        limites: { type: 'string', default: join(AQUI, 'presupuestos-rendimiento.json') },
        informes: { type: 'string' },
      },
    }).values;
  } catch (error) {
    throw new ErrorMedicion(`argumentos no válidos: ${texto(error.message)}`);
  }
}

const invocado = process.argv[1] && realpathSync.native(process.argv[1]) === realpathSync.native(fileURLToPath(import.meta.url));
if (invocado) await principal();
