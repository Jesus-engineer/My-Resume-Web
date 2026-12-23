"""Comprobador de enlaces internos, anclas y externos del portafolio.

Usa únicamente la biblioteca estándar de Python (sin dependencias externas).

Modos de uso (desde la raíz del repositorio):
    python scripts/comprobar_enlaces.py --local
    python scripts/comprobar_enlaces.py --local --json informe-local.json
    python scripts/comprobar_enlaces.py --web
    python scripts/comprobar_enlaces.py --web --json informe-web.json
    python scripts/comprobar_enlaces.py --publicar-issue informe-web.json

Códigos de salida:
    0  Sin enlaces rotos (los no comprobables no hacen fallar la ejecución).
    1  Se encontró al menos un enlace o ancla rota.
    2  Error interno del script, de argumentos o de herramientas externas (git/gh).

Excepciones documentadas en --web:
    - LinkedIn (linkedin.com y subdominios): no se solicita por red porque
      bloquea clientes automatizados con HTTP 999. Se registra como no comprobable.
    - npm (www.npmjs.com/package/<paquete>): www.npmjs.com responde HTTP 403 a
      clientes automatizados, así que el script comprueba el paquete contra el
      registro oficial en https://registry.npmjs.org/<paquete>.
    - Respuestas HTTP 401, 403, 429 y 999: en webs ajenas se registran como no
      comprobables (401, 403 y 999 al primer intento; 429 tras hasta 3 intentos).
      En el sitio propio (mismo esquema, host y ruta bajo la URL base, clasificado
      por la URL pedida), 403 y 429 se reintentan hasta 3 veces y, si persisten,
      cuentan como rotos; 401 y 999 siguen como no comprobables.
"""

from __future__ import annotations

import argparse
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from html.parser import HTMLParser
import http.client
import json
import os
from pathlib import Path
import posixpath
import re
import shutil
import socket
import ssl
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from xml.parsers import expat

ROOT_POR_DEFECTO = Path(__file__).resolve().parent.parent
SITIO_BASE_URL = "https://jesus-engineer.github.io/My-Resume-Web"
SITIO_BASE_PATH = "/My-Resume-Web"
SITIO_HOST = "jesus-engineer.github.io"

HTML_LOCALES = (
    "index.html",
    "en/index.html",
    "deck/index.html",
    "404.html",
)
SITEMAP_LOCAL = "sitemap.xml"
PAGINAS_WEB = ("/", "/en/", "/deck/")

# User-Agent genérico, sin nombre personal ni correo.
USER_AGENT = "Mozilla/5.0 (compatible; LinkChecker/1.0)"

MAX_INTENTOS = 3
TIMEOUT_INTENTO_SEG = 20.0
TIMEOUT_ENLACE_SEG = 75.0
ESPERA_BASE_SEG = 2.0
MAX_BYTES_CUERPO = 5 * 1024 * 1024  # 5 MiB

CODIGOS_NO_COMPROBABLES = frozenset({401, 403, 429, 999})
CODIGOS_SIN_REINTENTO_NO_COMPROBABLE = frozenset({401, 403, 999})
CODIGOS_NO_COMPROBABLES_SITIO_PROPIO = frozenset({401, 999})
CODIGOS_SIN_REINTENTO_NO_COMPROBABLE_SITIO_PROPIO = frozenset({401, 999})

MARCA_ISSUE = "<!-- enlaces-semanal -->"
TITULO_ISSUE = "Enlaces rotos detectados en la revisión semanal"
ETIQUETAS_ISSUE = ("bug", "tipo:infra", "prioridad:media")

META_CLAVES_URL = frozenset(
    {
        "og:url",
        "og:image",
        "og:image:url",
        "og:image:secure_url",
        "og:audio",
        "og:video",
        "twitter:image",
        "twitter:image:src",
        "twitter:url",
        "msapplication-tileimage",
    }
)

ATRIBUTOS_ENLACE_SIMPLE = ("href", "src", "poster", "xlink:href")
RE_EMAIL = re.compile(r"^[^@\s]+@[^@\s.]+\.[^@\s]+$")
RE_COMENTARIO_CSS = re.compile(r"/\*.*?\*/", re.DOTALL)
RE_URL_CSS = re.compile(
    r"url\(\s*(?:\"([^\"]*)\"|'([^']*)'|([^)\"'\s]+))\s*\)",
    re.IGNORECASE,
)
RE_REFRESH_URL = re.compile(r"(?:^|;)\s*url\s*=\s*['\"]?([^'\";\s]+)", re.IGNORECASE)
RE_BACKTICKS = re.compile(r"`+")


class ErrorScript(Exception):
    """Error fatal de ejecución del propio script (código de salida 2)."""


@dataclass(frozen=True)
class Referencia:
    archivo: str
    linea: int
    enlace: str
    etiqueta: str
    atributo: str


@dataclass(frozen=True)
class Hallazgo:
    archivo: str
    linea: int
    enlace: str
    motivo: str


@dataclass
class ResultadoHTTP:
    estado: str  # "ok", "roto", "no_comprobable"
    codigo: int | None
    motivo: str
    intentos: int
    url_final: str
    cuerpo: str | None = None
    content_type: str = ""
    comprobado_como: str | None = None


def configurar_salida_utf8() -> None:
    """Evita fallos de codificación en consolas Windows con cp1252."""
    for flujo in (sys.stdout, sys.stderr):
        reconfigure = getattr(flujo, "reconfigure", None)
        if callable(reconfigure):
            try:
                reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def parsear_srcset(valor: str) -> list[str]:
    """Extrae cada URL candidata de un atributo srcset según la sintaxis HTML."""
    candidatos: list[str] = []
    n = len(valor)
    i = 0

    while i < n:
        while i < n and (valor[i].isspace() or valor[i] == ","):
            i += 1
        if i >= n:
            break

        # URL data: puede contener una coma antes de la carga útil.
        if valor[i:].lower().startswith("data:"):
            inicio = i
            while i < n and not valor[i].isspace():
                i += 1
            candidatos.append(valor[inicio:i].rstrip(","))
            while i < n and valor[i] != ",":
                i += 1
            if i < n and valor[i] == ",":
                i += 1
            continue

        inicio = i
        while i < n and not valor[i].isspace() and valor[i] != ",":
            i += 1
        url = valor[inicio:i]
        if url:
            candidatos.append(url)

        # Saltar posibles descriptores (ej. 448w, 2x) hasta la siguiente coma.
        en_parentesis = 0
        while i < n:
            ch = valor[i]
            if ch == "(":
                en_parentesis += 1
            elif ch == ")" and en_parentesis > 0:
                en_parentesis -= 1
            elif ch == "," and en_parentesis == 0:
                i += 1
                break
            i += 1

    return candidatos


def linea_atributo(linea_base: int, texto_etiqueta: str | None, atributo: str) -> int:
    """Calcula la línea exacta de un atributo dentro de una etiqueta multilínea."""
    if not texto_etiqueta:
        return linea_base
    patron = re.compile(rf"(?i)(?<=[\s<]){re.escape(atributo)}\s*=")
    coincidencia = patron.search(texto_etiqueta)
    if not coincidencia:
        return linea_base
    return linea_base + texto_etiqueta.count("\n", 0, coincidencia.start())


def extraer_referencias_css(
    contenido: str, archivo: str, linea_inicial: int = 1
) -> list[Referencia]:
    """Extrae los url(...) de una hoja CSS conservando los números de línea."""
    sin_comentarios = RE_COMENTARIO_CSS.sub(
        lambda m: "\n" * m.group(0).count("\n"), contenido
    )
    referencias: list[Referencia] = []
    for coincidencia in RE_URL_CSS.finditer(sin_comentarios):
        url_bruta = next(
            (g for g in coincidencia.groups() if g is not None), ""
        ).strip()
        linea = linea_inicial + sin_comentarios.count("\n", 0, coincidencia.start())
        referencias.append(
            Referencia(
                archivo=archivo,
                linea=linea,
                enlace=url_bruta,
                etiqueta="css",
                atributo="url()",
            )
        )
    return referencias


class ExtractorHTML(HTMLParser):
    """Extrae enlaces, hojas CSS, bloques <style> e IDs de un documento HTML."""

    def __init__(self, archivo: str) -> None:
        super().__init__(convert_charrefs=True)
        self.archivo = archivo
        self.referencias: list[Referencia] = []
        self.ids: set[str] = set()
        self.stylesheets: list[tuple[int, str]] = []
        self._en_style = False
        self._style_chunks: list[str] = []
        self._style_linea_inicio = 1

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        tag_l = tag.lower()
        linea_base, _ = self.getpos()
        raw_tag = self.get_starttag_text()
        attrs_dict: dict[str, str] = {}

        for nombre, valor in attrs:
            nombre_l = nombre.lower()
            val_str = "" if valor is None else valor
            if nombre_l not in attrs_dict:
                attrs_dict[nombre_l] = val_str

            if nombre_l == "id" and val_str.strip():
                self.ids.add(val_str.strip())

            if nombre_l in ATRIBUTOS_ENLACE_SIMPLE:
                linea = linea_atributo(linea_base, raw_tag, nombre_l)
                self.referencias.append(
                    Referencia(
                        archivo=self.archivo,
                        linea=linea,
                        enlace=val_str.strip(),
                        etiqueta=tag_l,
                        atributo=nombre_l,
                    )
                )
            elif nombre_l == "srcset":
                linea = linea_atributo(linea_base, raw_tag, nombre_l)
                candidatos = parsear_srcset(val_str)
                if not candidatos and val_str.strip():
                    candidatos = [val_str.strip()]
                for candidato in candidatos:
                    self.referencias.append(
                        Referencia(
                            archivo=self.archivo,
                            linea=linea,
                            enlace=candidato.strip(),
                            etiqueta=tag_l,
                            atributo="srcset",
                        )
                    )

        if tag_l == "link":
            rel = attrs_dict.get("rel", "").lower().split()
            href = attrs_dict.get("href", "").strip()
            if "stylesheet" in rel and href:
                linea = linea_atributo(linea_base, raw_tag, "href")
                self.stylesheets.append((linea, href))

        if tag_l == "meta":
            content = attrs_dict.get("content", "").strip()
            if content:
                clave = (
                    attrs_dict.get("property") or attrs_dict.get("name") or ""
                ).strip().lower()
                http_equiv = attrs_dict.get("http-equiv", "").strip().lower()
                if clave in META_CLAVES_URL:
                    linea = linea_atributo(linea_base, raw_tag, "content")
                    self.referencias.append(
                        Referencia(
                            archivo=self.archivo,
                            linea=linea,
                            enlace=content,
                            etiqueta="meta",
                            atributo=f"meta[{clave}]",
                        )
                    )
                elif http_equiv == "refresh":
                    coincidencia = RE_REFRESH_URL.search(content)
                    if coincidencia:
                        linea = linea_atributo(linea_base, raw_tag, "content")
                        self.referencias.append(
                            Referencia(
                                archivo=self.archivo,
                                linea=linea,
                                enlace=coincidencia.group(1).strip(),
                                etiqueta="meta",
                                atributo="meta[refresh]",
                            )
                        )

        if tag_l == "style":
            self._en_style = True
            self._style_chunks = []
            self._style_linea_inicio = linea_base + (
                raw_tag.count("\n") if raw_tag else 0
            )

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() == "style" and self._en_style:
            contenido_style = "".join(self._style_chunks)
            self.referencias.extend(
                extraer_referencias_css(
                    contenido_style,
                    self.archivo,
                    linea_inicial=self._style_linea_inicio,
                )
            )
            self._en_style = False
            self._style_chunks = []

    def handle_data(self, data: str) -> None:
        if self._en_style:
            self._style_chunks.append(data)


def parsear_html(contenido: str, archivo: str) -> ExtractorHTML:
    extractor = ExtractorHTML(archivo)
    extractor.feed(contenido)
    extractor.close()
    return extractor


def extraer_referencias_sitemap(contenido: str, archivo: str) -> list[Referencia]:
    """Extrae <loc> y atributos href de sitemap.xml con número de línea exacto."""
    referencias: list[Referencia] = []
    parser = expat.ParserCreate()
    en_loc = False
    loc_linea = 1
    loc_partes: list[str] = []

    def start_element(nombre: str, attrs: dict[str, str]) -> None:
        nonlocal en_loc, loc_linea, loc_partes
        linea = parser.CurrentLineNumber
        nombre_local = nombre.split(":")[-1].lower()
        if nombre_local == "loc":
            en_loc = True
            loc_linea = linea
            loc_partes = []
        if "href" in attrs:
            referencias.append(
                Referencia(
                    archivo=archivo,
                    linea=linea,
                    enlace=attrs["href"].strip(),
                    etiqueta=nombre,
                    atributo="href",
                )
            )

    def char_data(datos: str) -> None:
        if en_loc:
            loc_partes.append(datos)

    def end_element(nombre: str) -> None:
        nonlocal en_loc, loc_partes
        nombre_local = nombre.split(":")[-1].lower()
        if nombre_local == "loc" and en_loc:
            valor = "".join(loc_partes).strip()
            referencias.append(
                Referencia(
                    archivo=archivo,
                    linea=loc_linea,
                    enlace=valor,
                    etiqueta="loc",
                    atributo="text",
                )
            )
            en_loc = False
            loc_partes = []

    parser.StartElementHandler = start_element
    parser.CharacterDataHandler = char_data
    parser.EndElementHandler = end_element

    try:
        parser.Parse(contenido.encode("utf-8"), True)
    except expat.ExpatError as exc:
        raise ErrorScript(f"Error analizando {archivo}: {exc}") from exc

    return referencias


def validar_mailto(enlace: str) -> str | None:
    """Valida el formato básico de una URL mailto:. Devuelve motivo de error o None."""
    cuerpo = enlace[len("mailto:") :]
    direcciones_brutas = cuerpo.split("?", 1)[0]
    if not direcciones_brutas.strip():
        return "Dirección mailto vacía"
    for parte in direcciones_brutas.split(","):
        correo = urllib.parse.unquote(parte.strip())
        if not correo or not RE_EMAIL.match(correo):
            return f"Formato mailto no válido: {correo or '(vacío)'}"
    return None


def listar_archivos_git(root: Path) -> set[str]:
    """Obtiene la lista exacta (distinguiendo mayúsculas) de archivos en git ls-files."""
    try:
        proc = subprocess.run(
            ["git", "ls-files", "-z"],
            cwd=str(root),
            capture_output=True,
            check=False,
        )
    except OSError as exc:
        raise ErrorScript(f"No se pudo ejecutar git ls-files: {exc}") from exc

    if proc.returncode != 0:
        detalle = proc.stderr.decode("utf-8", errors="replace").strip()
        raise ErrorScript(
            f"git ls-files falló con código {proc.returncode}: {detalle}"
        )

    archivos: set[str] = set()
    for entrada in proc.stdout.split(b"\x00"):
        if not entrada:
            continue
        ruta = entrada.decode("utf-8").replace("\\", "/")
        archivos.add(ruta)
    return archivos


def normalizar_ruta_relativa(base_dir: str, ruta_rel: str) -> str | None:
    """Resuelve ruta_rel respecto a base_dir. Devuelve None si escapa de la raíz."""
    combinada = f"{base_dir}/{ruta_rel}" if base_dir else ruta_rel
    pila: list[str] = []
    for segmento in combinada.split("/"):
        if segmento in ("", "."):
            continue
        if segmento == "..":
            if not pila:
                return None
            pila.pop()
        else:
            pila.append(segmento)
    return "/".join(pila)


def es_url_sitio_propio(parsed: urllib.parse.SplitResult) -> tuple[bool, str]:
    """Determina si una URL http(s) pertenece al sitio en GitHub Pages."""
    if parsed.scheme.lower() not in ("http", "https"):
        return False, ""
    if (parsed.hostname or "").lower() != SITIO_HOST:
        return False, ""
    ruta = parsed.path or ""
    if ruta == SITIO_BASE_PATH:
        return True, ""
    if ruta.startswith(SITIO_BASE_PATH + "/"):
        return True, ruta[len(SITIO_BASE_PATH) + 1 :]
    return False, ""


def verificar_ruta_en_repo(
    root: Path,
    tracked: set[str],
    tracked_lower: dict[str, str],
    ruta_repo: str,
    es_directorio: bool,
    permite_directorio: bool,
) -> tuple[str | None, str | None]:
    """Comprueba que una ruta del repositorio esté en git ls-files y en disco.

    Devuelve (ruta_resuelta, motivo_error).
    """
    if es_directorio:
        if not permite_directorio:
            return None, f"Se esperaba un archivo y se enlazó una carpeta: {ruta_repo or './'}"
        candidato = "index.html" if not ruta_repo else f"{ruta_repo}/index.html"
        if candidato in tracked and (root / candidato).is_file():
            return candidato, None
        if candidato.lower() in tracked_lower:
            esperado = tracked_lower[candidato.lower()]
            return None, f"Mayúsculas distintas a Git (esperado: {esperado})"
        if (root / candidato).is_file():
            return None, f"Archivo presente en disco pero sin seguimiento en Git: {candidato}"
        return None, f"Archivo no encontrado en Git: {candidato}"

    if ruta_repo in tracked:
        if (root / ruta_repo).is_file():
            return ruta_repo, None
        return None, f"Archivo listado en Git pero ausente en disco: {ruta_repo}"

    if permite_directorio:
        candidato_dir = f"{ruta_repo}/index.html"
        if candidato_dir in tracked and (root / candidato_dir).is_file():
            return candidato_dir, None

    if ruta_repo.lower() in tracked_lower:
        esperado = tracked_lower[ruta_repo.lower()]
        return None, f"Mayúsculas distintas a Git (esperado: {esperado})"

    if (root / ruta_repo).is_file():
        return None, f"Archivo presente en disco pero sin seguimiento en Git: {ruta_repo}"

    return None, f"Archivo no encontrado en Git: {ruta_repo}"


def ejecutar_local(root: Path) -> dict[str, object]:
    """Ejecuta la comprobación local sin red contra git ls-files y anclas HTML."""
    inicio = time.monotonic()
    tracked = listar_archivos_git(root)
    tracked_lower = {ruta.lower(): ruta for ruta in tracked}

    html_parseados: dict[str, ExtractorHTML] = {}
    css_enlazados: dict[str, set[str]] = {}  # css_repo -> set de htmls que lo enlazan
    rotos: list[Hallazgo] = []
    paginas_revisadas: list[str] = []

    def cargar_html(ruta_html: str) -> ExtractorHTML:
        if ruta_html not in html_parseados:
            contenido = (root / ruta_html).read_text(encoding="utf-8")
            html_parseados[ruta_html] = parsear_html(contenido, ruta_html)
        return html_parseados[ruta_html]

    # 1. Analizar los cuatro HTML principales.
    for ruta_html in HTML_LOCALES:
        if ruta_html not in tracked or not (root / ruta_html).is_file():
            rotos.append(
                Hallazgo(
                    archivo=ruta_html,
                    linea=1,
                    enlace=ruta_html,
                    motivo="Archivo principal no encontrado en Git",
                )
            )
            continue
        paginas_revisadas.append(ruta_html)
        extractor = cargar_html(ruta_html)
        base_dir = posixpath.dirname(ruta_html)

        for _, href_css in extractor.stylesheets:
            parsed_css = urllib.parse.urlsplit(href_css)
            if parsed_css.scheme or parsed_css.netloc:
                es_propio, ruta_sitio = es_url_sitio_propio(parsed_css)
                if not es_propio:
                    continue
                ruta_css = normalizar_ruta_relativa("", urllib.parse.unquote(ruta_sitio))
            elif parsed_css.path.startswith("/"):
                if parsed_css.path.startswith(SITIO_BASE_PATH + "/"):
                    rel = parsed_css.path[len(SITIO_BASE_PATH) + 1 :]
                    ruta_css = normalizar_ruta_relativa("", urllib.parse.unquote(rel))
                else:
                    continue
            else:
                ruta_css = normalizar_ruta_relativa(
                    base_dir, urllib.parse.unquote(parsed_css.path)
                )

            if not ruta_css or ruta_css.startswith("vendor/"):
                continue
            if ruta_css in tracked and (root / ruta_css).is_file():
                css_enlazados.setdefault(ruta_css, set()).add(ruta_html)

    # 2. Reunir referencias de HTML, sitemap.xml y CSS propios enlazados.
    todas_referencias: list[Referencia] = []
    for ruta_html in paginas_revisadas:
        todas_referencias.extend(html_parseados[ruta_html].referencias)

    if SITEMAP_LOCAL in tracked and (root / SITEMAP_LOCAL).is_file():
        paginas_revisadas.append(SITEMAP_LOCAL)
        sitemap_texto = (root / SITEMAP_LOCAL).read_text(encoding="utf-8")
        todas_referencias.extend(extraer_referencias_sitemap(sitemap_texto, SITEMAP_LOCAL))
    else:
        rotos.append(
            Hallazgo(
                archivo=SITEMAP_LOCAL,
                linea=1,
                enlace=SITEMAP_LOCAL,
                motivo="Archivo sitemap.xml no encontrado en Git",
            )
        )

    for ruta_css in sorted(css_enlazados):
        paginas_revisadas.append(ruta_css)
        css_texto = (root / ruta_css).read_text(encoding="utf-8")
        todas_referencias.extend(extraer_referencias_css(css_texto, ruta_css))

    # 3. Validar cada referencia.
    total_comprobados = 0
    for ref in todas_referencias:
        enlace = ref.enlace
        total_comprobados += 1

        if not enlace:
            if ref.atributo == "href":
                continue
            rotos.append(
                Hallazgo(ref.archivo, ref.linea, enlace, f"Atributo {ref.atributo} vacío")
            )
            continue

        enlace_l = enlace.lower()
        if enlace_l.startswith("data:"):
            continue
        if enlace_l.startswith("mailto:"):
            error_mailto = validar_mailto(enlace)
            if error_mailto:
                rotos.append(Hallazgo(ref.archivo, ref.linea, enlace, error_mailto))
            continue
        if enlace_l.startswith(("tel:", "javascript:", "blob:")):
            continue
        if enlace.startswith("//"):
            # URL externa con esquema relativo; omitida en --local.
            continue

        # Ancla pura (#id)
        if enlace.startswith("#"):
            ancla = enlace[1:]
            if not ancla:
                continue
            ancla_dec = urllib.parse.unquote(ancla)
            if ref.etiqueta == "css" and ref.archivo in css_enlazados:
                htmls_origen = css_enlazados[ref.archivo]
                encontrado = any(
                    ancla in html_parseados[h].ids or ancla_dec in html_parseados[h].ids
                    for h in htmls_origen
                )
                if not encontrado:
                    rotos.append(
                        Hallazgo(
                            ref.archivo,
                            ref.linea,
                            enlace,
                            f"Referencia SVG #{ancla} no encontrada en los HTML que enlazan este CSS",
                        )
                    )
            elif ref.archivo in html_parseados:
                ids_doc = html_parseados[ref.archivo].ids
                if ancla not in ids_doc and ancla_dec not in ids_doc:
                    rotos.append(
                        Hallazgo(
                            ref.archivo,
                            ref.linea,
                            enlace,
                            f"Ancla #{ancla} no encontrada en {ref.archivo}",
                        )
                    )
            continue

        parsed = urllib.parse.urlsplit(enlace)
        permite_dir = ref.atributo in ("href", "text") or ref.atributo.startswith("meta[")
        fragmento = parsed.fragment

        if parsed.scheme:
            es_propio, ruta_sitio = es_url_sitio_propio(parsed)
            if not es_propio:
                # Enlace externo: no se pide en --local.
                continue
            ruta_dec = urllib.parse.unquote(ruta_sitio)
            es_dir = ruta_dec == "" or ruta_dec.endswith("/")
            norm = normalizar_ruta_relativa("", ruta_dec)
        elif parsed.path.startswith("/"):
            ruta_abs = parsed.path
            if ruta_abs == SITIO_BASE_PATH:
                ruta_dec = ""
            elif ruta_abs.startswith(SITIO_BASE_PATH + "/"):
                ruta_dec = urllib.parse.unquote(ruta_abs[len(SITIO_BASE_PATH) + 1 :])
            else:
                rotos.append(
                    Hallazgo(
                        ref.archivo,
                        ref.linea,
                        enlace,
                        f"Ruta absoluta fuera de {SITIO_BASE_PATH}/",
                    )
                )
                continue
            es_dir = ruta_dec == "" or ruta_dec.endswith("/")
            norm = normalizar_ruta_relativa("", ruta_dec)
        else:
            ruta_dec = urllib.parse.unquote(parsed.path)
            es_dir = (
                ruta_dec == ""
                or ruta_dec.endswith("/")
                or ruta_dec in (".", "..")
                or ruta_dec.endswith("/.")
                or ruta_dec.endswith("/..")
            )
            base_dir = posixpath.dirname(ref.archivo)
            norm = normalizar_ruta_relativa(base_dir, ruta_dec)

        if norm is None:
            rotos.append(
                Hallazgo(
                    ref.archivo,
                    ref.linea,
                    enlace,
                    "La ruta sale fuera de la raíz del repositorio",
                )
            )
            continue

        destino, error_ruta = verificar_ruta_en_repo(
            root=root,
            tracked=tracked,
            tracked_lower=tracked_lower,
            ruta_repo=norm,
            es_directorio=es_dir,
            permite_directorio=permite_dir,
        )
        if error_ruta:
            rotos.append(Hallazgo(ref.archivo, ref.linea, enlace, error_ruta))
            continue

        if fragmento and destino and destino.endswith(".html"):
            ancla_dec = urllib.parse.unquote(fragmento)
            extractor_destino = cargar_html(destino)
            if fragmento not in extractor_destino.ids and ancla_dec not in extractor_destino.ids:
                rotos.append(
                    Hallazgo(
                        ref.archivo,
                        ref.linea,
                        enlace,
                        f"Ancla #{fragmento} no encontrada en {destino}",
                    )
                )

    duracion = round(time.monotonic() - inicio, 3)
    return {
        "modo": "local",
        "fecha_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "paginas_revisadas": paginas_revisadas,
        "total_comprobados": total_comprobados,
        "rotos": [asdict(h) for h in rotos],
        "no_comprobables": [],
        "excepciones_aplicadas": [],
        "duracion_segundos": duracion,
    }


def es_linkedin(url: str) -> bool:
    host = (urllib.parse.urlsplit(url).hostname or "").lower()
    return host == "linkedin.com" or host.endswith(".linkedin.com")


def reescribir_npmjs(url: str) -> str | None:
    """Convierte https://www.npmjs.com/package/<X> en https://registry.npmjs.org/<X>."""
    parsed = urllib.parse.urlsplit(url)
    host = (parsed.hostname or "").lower()
    if host not in ("www.npmjs.com", "npmjs.com"):
        return None
    ruta = parsed.path or ""
    if not ruta.startswith("/package/"):
        return None
    resto = ruta[len("/package/") :].strip("/")
    if not resto:
        return None
    partes = resto.split("/")
    if partes[0].startswith("@") and len(partes) >= 2:
        paquete = f"{partes[0]}/{partes[1]}"
    else:
        paquete = partes[0]
    return f"https://registry.npmjs.org/{paquete}"


def describir_error_red(exc: BaseException) -> str:
    """Clasifica errores de red (DNS, TLS, tiempo agotado, conexión)."""
    if isinstance(exc, (TimeoutError, socket.timeout)):
        return "Tiempo agotado"
    if isinstance(exc, ssl.SSLError):
        return f"Error TLS: {exc}"
    if isinstance(exc, socket.gaierror):
        return f"Error DNS: {exc}"
    if isinstance(exc, urllib.error.URLError):
        razon = exc.reason
        if isinstance(razon, (TimeoutError, socket.timeout)):
            return "Tiempo agotado"
        if isinstance(razon, ssl.SSLError):
            return f"Error TLS: {razon}"
        if isinstance(razon, socket.gaierror):
            return f"Error DNS: {razon}"
        return f"Error de conexión: {razon}"
    if isinstance(exc, http.client.HTTPException):
        return f"Error HTTP: {exc}"
    return f"Error de red: {exc}"


def leer_cuerpo_con_limite(
    respuesta: http.client.HTTPResponse,
    deadline: float,
    max_bytes: int = MAX_BYTES_CUERPO,
) -> bytes:
    """Lee el cuerpo de una respuesta respetando el límite total de tiempo y tamaño."""
    partes: list[bytes] = []
    leido = 0
    while True:
        if time.monotonic() >= deadline:
            raise TimeoutError("Tiempo máximo por enlace agotado al leer la respuesta")
        bloque = respuesta.read(65536)
        if not bloque:
            break
        partes.append(bloque)
        leido += len(bloque)
        if leido >= max_bytes:
            break
    return b"".join(partes)


def solicitar_url_con_reintentos(
    url: str,
    leer_cuerpo: bool,
    max_intentos: int = MAX_INTENTOS,
    timeout_intento: float = TIMEOUT_INTENTO_SEG,
    timeout_enlace: float = TIMEOUT_ENLACE_SEG,
    espera_base: float = ESPERA_BASE_SEG,
    es_sitio_propio: bool = False,
) -> ResultadoHTTP:
    """Solicita una URL con reintentos, espera creciente y ambos límites de tiempo."""
    codigos_no_comprobables = (
        CODIGOS_NO_COMPROBABLES_SITIO_PROPIO
        if es_sitio_propio
        else CODIGOS_NO_COMPROBABLES
    )
    codigos_sin_reintento = (
        CODIGOS_SIN_REINTENTO_NO_COMPROBABLE_SITIO_PROPIO
        if es_sitio_propio
        else CODIGOS_SIN_REINTENTO_NO_COMPROBABLE
    )
    deadline = time.monotonic() + timeout_enlace
    ultimo_codigo: int | None = None
    ultimo_motivo = "Error desconocido"
    ultima_url = url
    intentos_hechos = 0

    for intento in range(1, max_intentos + 1):
        restante = deadline - time.monotonic()
        if restante <= 0:
            ultimo_motivo = f"Tiempo máximo por enlace agotado ({timeout_enlace:g} s)"
            break

        timeout_actual = min(timeout_intento, restante)
        intentos_hechos = intento
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": USER_AGENT,
                "Accept": "text/html,application/xhtml+xml,text/css,*/*;q=0.8",
            },
            method="GET",
        )

        reintentar = False
        try:
            with urllib.request.urlopen(req, timeout=timeout_actual) as resp:
                codigo = getattr(resp, "status", None) or resp.getcode()
                ultima_url = resp.geturl() or url
                content_type = resp.headers.get("Content-Type", "")
                cuerpo_str: str | None = None
                if leer_cuerpo:
                    raw = leer_cuerpo_con_limite(resp, deadline)
                    charset = resp.headers.get_content_charset() or "utf-8"
                    cuerpo_str = raw.decode(charset, errors="replace")

                if 200 <= codigo < 300:
                    return ResultadoHTTP(
                        estado="ok",
                        codigo=codigo,
                        motivo=f"HTTP {codigo}",
                        intentos=intentos_hechos,
                        url_final=ultima_url,
                        cuerpo=cuerpo_str,
                        content_type=content_type,
                    )

                ultimo_codigo = codigo
                ultimo_motivo = f"HTTP {codigo}"
                reintentar = True

        except urllib.error.HTTPError as exc:
            codigo = exc.code
            ultimo_codigo = codigo
            ultima_url = exc.geturl() or url
            ultimo_motivo = f"HTTP {codigo}"
            try:
                exc.close()
            except Exception:
                pass

            if codigo in codigos_sin_reintento:
                return ResultadoHTTP(
                    estado="no_comprobable",
                    codigo=codigo,
                    motivo=f"HTTP {codigo} (no comprobable)",
                    intentos=intentos_hechos,
                    url_final=ultima_url,
                )
            reintentar = True

        except (
            urllib.error.URLError,
            TimeoutError,
            socket.timeout,
            ssl.SSLError,
            http.client.HTTPException,
            OSError,
        ) as exc:
            ultimo_codigo = None
            ultimo_motivo = describir_error_red(exc)
            reintentar = True

        if not reintentar or intento >= max_intentos:
            break

        espera = espera_base * (2 ** (intento - 1))
        restante_post = deadline - time.monotonic()
        if restante_post <= 0:
            ultimo_motivo = f"Tiempo máximo por enlace agotado ({timeout_enlace:g} s)"
            break
        if restante_post <= espera:
            # No quedaría margen para lanzar otro intento tras esperar.
            ultimo_motivo = (
                f"{ultimo_motivo}; límite total por enlace ({timeout_enlace:g} s) alcanzado"
            )
            break
        time.sleep(espera)

    if ultimo_codigo in codigos_no_comprobables:
        return ResultadoHTTP(
            estado="no_comprobable",
            codigo=ultimo_codigo,
            motivo=f"HTTP {ultimo_codigo} (no comprobable tras {intentos_hechos} intentos)",
            intentos=intentos_hechos,
            url_final=ultima_url,
        )

    return ResultadoHTTP(
        estado="roto",
        codigo=ultimo_codigo,
        motivo=f"{ultimo_motivo} (tras {intentos_hechos} {'intento' if intentos_hechos == 1 else 'intentos'})",
        intentos=intentos_hechos,
        url_final=ultima_url,
    )


def normalizar_url_sin_fragmento(url: str) -> tuple[str, str]:
    """Devuelve (url_sin_fragmento, fragmento)."""
    partes = urllib.parse.urlsplit(url)
    sin_frag = urllib.parse.urlunsplit(
        (partes.scheme, partes.netloc, partes.path, partes.query, "")
    )
    return sin_frag, partes.fragment


def es_del_mismo_sitio(url: str, base_url: str) -> bool:
    u = urllib.parse.urlsplit(url)
    b = urllib.parse.urlsplit(base_url)
    if u.scheme.lower() != b.scheme.lower() or u.netloc.lower() != b.netloc.lower():
        return False
    base_path = b.path.rstrip("/")
    if not base_path:
        return True
    return u.path == base_path or u.path.startswith(base_path + "/")


def ejecutar_web(
    base_url: str = SITIO_BASE_URL,
    paginas: tuple[str, ...] = PAGINAS_WEB,
    max_intentos: int = MAX_INTENTOS,
    timeout_intento: float = TIMEOUT_INTENTO_SEG,
    timeout_enlace: float = TIMEOUT_ENLACE_SEG,
    espera_base: float = ESPERA_BASE_SEG,
) -> dict[str, object]:
    """Descarga las páginas publicadas y comprueba enlaces internos, anclas y externos."""
    inicio = time.monotonic()
    base_limpia = base_url.rstrip("/")

    cache_http: dict[str, ResultadoHTTP] = {}
    cache_html: dict[str, ExtractorHTML] = {}
    excepciones_aplicadas: dict[str, dict[str, str]] = {}

    def obtener(url_sin_frag: str, necesitar_cuerpo: bool = False) -> ResultadoHTTP:
        # Excepción 1: LinkedIn bloquea bots (999) y no se solicita.
        if es_linkedin(url_sin_frag):
            if url_sin_frag not in cache_http:
                cache_http[url_sin_frag] = ResultadoHTTP(
                    estado="no_comprobable",
                    codigo=None,
                    motivo="Excepción documentada: LinkedIn bloquea bots (HTTP 999); no se solicita",
                    intentos=0,
                    url_final=url_sin_frag,
                )
                excepciones_aplicadas[url_sin_frag] = {
                    "enlace": url_sin_frag,
                    "accion": "omitido (LinkedIn bloquea bots con HTTP 999)",
                    "estado": "no_comprobable",
                }
            return cache_http[url_sin_frag]

        # Excepción 2: www.npmjs.com/package/X -> registry.npmjs.org/X
        url_npm = reescribir_npmjs(url_sin_frag)
        url_objetivo = url_npm or url_sin_frag

        existente = cache_http.get(url_objetivo)
        if existente is not None and (not necesitar_cuerpo or existente.cuerpo is not None):
            return existente

        res = solicitar_url_con_reintentos(
            url_objetivo,
            leer_cuerpo=necesitar_cuerpo,
            max_intentos=max_intentos,
            timeout_intento=timeout_intento,
            timeout_enlace=timeout_enlace,
            espera_base=espera_base,
            es_sitio_propio=es_del_mismo_sitio(url_sin_frag, base_limpia),
        )
        if url_npm:
            res.comprobado_como = url_npm
            excepciones_aplicadas[url_sin_frag] = {
                "enlace": url_sin_frag,
                "comprobado_como": url_npm,
                "estado": f"{res.estado} ({res.motivo})",
            }
        cache_http[url_objetivo] = res
        return res

    rotos: list[Hallazgo] = []
    no_comprobables: list[Hallazgo] = []
    paginas_revisadas: list[str] = []
    referencias_pendientes: list[tuple[str, Referencia]] = []
    css_enlazados: dict[str, set[str]] = {}

    # 1. Descargar las páginas publicadas (/, /en/, /deck/).
    for pagina in paginas:
        sufijo = pagina if pagina.startswith("/") else "/" + pagina
        url_pagina = base_limpia + sufijo
        paginas_revisadas.append(url_pagina)
        res = obtener(url_pagina, necesitar_cuerpo=True)
        if res.estado == "roto":
            rotos.append(Hallazgo(url_pagina, 1, url_pagina, res.motivo))
            continue
        if res.estado == "no_comprobable":
            no_comprobables.append(Hallazgo(url_pagina, 1, url_pagina, res.motivo))
            continue

        extractor = parsear_html(res.cuerpo or "", url_pagina)
        cache_html[url_pagina] = extractor
        for ref in extractor.referencias:
            referencias_pendientes.append((url_pagina, ref))

        for _, href_css in extractor.stylesheets:
            url_css, _ = normalizar_url_sin_fragmento(
                urllib.parse.urljoin(url_pagina, href_css)
            )
            if not es_del_mismo_sitio(url_css, base_limpia):
                continue
            if "/vendor/" in urllib.parse.urlsplit(url_css).path:
                continue
            css_enlazados.setdefault(url_css, set()).add(url_pagina)

    # 2. Descargar hojas CSS propias y extraer sus url().
    for url_css in sorted(css_enlazados):
        res_css = obtener(url_css, necesitar_cuerpo=True)
        if res_css.estado == "ok" and res_css.cuerpo is not None:
            for ref in extraer_referencias_css(res_css.cuerpo, url_css):
                referencias_pendientes.append((url_css, ref))

    # 3. Comprobar cada referencia.
    total_comprobados = 0
    for origen_url, ref in referencias_pendientes:
        enlace = ref.enlace
        total_comprobados += 1

        if not enlace:
            if ref.atributo == "href":
                continue
            rotos.append(
                Hallazgo(ref.archivo, ref.linea, enlace, f"Atributo {ref.atributo} vacío")
            )
            continue

        enlace_l = enlace.lower()
        if enlace_l.startswith("data:"):
            continue
        if enlace_l.startswith("mailto:"):
            error_mailto = validar_mailto(enlace)
            if error_mailto:
                rotos.append(Hallazgo(ref.archivo, ref.linea, enlace, error_mailto))
            continue
        if enlace_l.startswith(("tel:", "javascript:", "blob:")):
            continue

        # Ancla dentro de la misma página o filtro SVG en CSS.
        if enlace.startswith("#"):
            ancla = enlace[1:]
            if not ancla:
                continue
            ancla_dec = urllib.parse.unquote(ancla)
            if ref.etiqueta == "css" and origen_url in css_enlazados:
                encontrado = any(
                    (
                        h in cache_html
                        and (
                            ancla in cache_html[h].ids
                            or ancla_dec in cache_html[h].ids
                        )
                    )
                    for h in css_enlazados[origen_url]
                )
                if not encontrado:
                    rotos.append(
                        Hallazgo(
                            ref.archivo,
                            ref.linea,
                            enlace,
                            f"Referencia SVG #{ancla} no encontrada en las páginas que enlazan este CSS",
                        )
                    )
            elif origen_url in cache_html:
                ids_doc = cache_html[origen_url].ids
                if ancla not in ids_doc and ancla_dec not in ids_doc:
                    rotos.append(
                        Hallazgo(
                            ref.archivo,
                            ref.linea,
                            enlace,
                            f"Ancla #{ancla} no encontrada en {origen_url}",
                        )
                    )
            continue

        url_resuelta = urllib.parse.urljoin(origen_url, enlace)
        parsed = urllib.parse.urlsplit(url_resuelta)
        if parsed.scheme.lower() not in ("http", "https"):
            continue

        url_sin_frag, fragmento = normalizar_url_sin_fragmento(url_resuelta)
        es_interno = es_del_mismo_sitio(url_sin_frag, base_limpia)
        necesita_cuerpo = bool(fragmento and es_interno)

        res = obtener(url_sin_frag, necesitar_cuerpo=necesita_cuerpo)
        if res.estado == "roto":
            rotos.append(Hallazgo(ref.archivo, ref.linea, url_resuelta, res.motivo))
            continue
        if res.estado == "no_comprobable":
            no_comprobables.append(
                Hallazgo(ref.archivo, ref.linea, url_resuelta, res.motivo)
            )
            continue

        # Verificar ancla en páginas internas HTML.
        if fragmento and es_interno:
            ct = res.content_type.lower()
            es_html = ("text/html" in ct) or url_sin_frag.endswith(("/", ".html"))
            if es_html:
                if url_sin_frag not in cache_html:
                    if res.cuerpo is None:
                        res = obtener(url_sin_frag, necesitar_cuerpo=True)
                    cache_html[url_sin_frag] = parsear_html(
                        res.cuerpo or "", url_sin_frag
                    )
                ids_dest = cache_html[url_sin_frag].ids
                ancla_dec = urllib.parse.unquote(fragmento)
                if fragmento not in ids_dest and ancla_dec not in ids_dest:
                    rotos.append(
                        Hallazgo(
                            ref.archivo,
                            ref.linea,
                            url_resuelta,
                            f"Ancla #{fragmento} no encontrada en {url_sin_frag}",
                        )
                    )

    duracion = round(time.monotonic() - inicio, 3)
    urls_solicitadas = sum(1 for r in cache_http.values() if r.intentos > 0)
    return {
        "modo": "web",
        "fecha_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "base_url": base_limpia,
        "paginas_revisadas": paginas_revisadas,
        "total_comprobados": total_comprobados,
        "urls_unicas_solicitadas": urls_solicitadas,
        "rotos": [asdict(h) for h in rotos],
        "no_comprobables": [asdict(h) for h in no_comprobables],
        "excepciones_aplicadas": list(excepciones_aplicadas.values()),
        "duracion_segundos": duracion,
    }


def sanitizar_codigo_md(valor: object) -> str:
    """Formatea un valor arbitrario como código en línea seguro en Markdown.

    Garantiza que ningún enlace o texto pueda:
    - inyectar saltos de línea o romper listas/bloques Markdown,
    - convertirse en enlace clicable,
    - mencionar cuentas de GitHub con @usuario,
    - falsificar la marca HTML <!-- enlaces-semanal -->.
    """
    texto = str(valor)
    texto = (
        texto.replace("\r", "\\r")
        .replace("\n", "\\n")
        .replace("\t", "\\t")
    )
    texto = "".join(
        ch if (ord(ch) >= 32 and ord(ch) != 127) else f"\\x{ord(ch):02x}"
        for ch in texto
    )
    # Neutralizar delimitadores de comentario HTML para impedir falsificar la marca.
    texto = texto.replace("<!--", "<\\!--").replace("-->", "--\\>")
    # Neutralizar menciones @usuario incluso como defensa en profundidad.
    texto = texto.replace("@", "@\u200b")

    max_bt = max((len(m.group(0)) for m in RE_BACKTICKS.finditer(texto)), default=0)
    delim = "`" * (max_bt + 1)
    if not texto:
        return f"{delim} {delim}"
    if texto.startswith("`") or texto.endswith("`") or (
        texto.startswith(" ") and texto.endswith(" ") and texto.strip()
    ):
        return f"{delim} {texto} {delim}"
    return f"{delim}{texto}{delim}"


def construir_cuerpo_issue(informe: dict[str, object]) -> str:
    """Construye el cuerpo Markdown del issue semanal manteniendo la marca al inicio."""
    rotos = informe.get("rotos")
    no_comprobables = informe.get("no_comprobables")
    excepciones = informe.get("excepciones_aplicadas")
    if not isinstance(rotos, list):
        raise ErrorScript("El informe JSON no contiene una lista válida en 'rotos'.")
    if not isinstance(no_comprobables, list):
        no_comprobables = []
    if not isinstance(excepciones, list):
        excepciones = []

    fecha = sanitizar_codigo_md(informe.get("fecha_utc", "desconocida"))
    base_url = sanitizar_codigo_md(informe.get("base_url", SITIO_BASE_URL))
    total = int(informe.get("total_comprobados", 0) or 0)

    lineas: list[str] = [
        MARCA_ISSUE,
        "",
        "## Revisión semanal de enlaces",
        "",
        f"- Fecha (UTC): {fecha}",
        f"- Sitio revisado: {base_url}",
        f"- Referencias comprobadas: `{total}`",
        f"- Enlaces rotos: `{len(rotos)}`",
        f"- No comprobables: `{len(no_comprobables)}`",
        "",
    ]

    if rotos:
        lineas.append("### Enlaces rotos")
        lineas.append("")
        for item in rotos:
            if not isinstance(item, dict):
                continue
            archivo = sanitizar_codigo_md(item.get("archivo", ""))
            linea_num = sanitizar_codigo_md(item.get("linea", ""))
            enlace = sanitizar_codigo_md(item.get("enlace", ""))
            motivo = sanitizar_codigo_md(item.get("motivo", ""))
            lineas.append(
                f"- Página/archivo: {archivo} · Línea: {linea_num} · Enlace: {enlace} · Motivo: {motivo}"
            )
        lineas.append("")
    else:
        lineas.append("### Estado actual")
        lineas.append("")
        lineas.append(
            "La última comprobación semanal terminó **sin enlaces rotos**."
        )
        lineas.append(
            "Este issue permanece abierto para que el dueño lo revise y lo cierre manualmente."
        )
        lineas.append("")

    if no_comprobables:
        # Agrupar no comprobables por (enlace, motivo) para mantener el resumen legible.
        vistos: dict[tuple[str, str], list[str]] = {}
        for item in no_comprobables:
            if not isinstance(item, dict):
                continue
            clave = (str(item.get("enlace", "")), str(item.get("motivo", "")))
            ubicacion = f"{item.get('archivo', '')}:{item.get('linea', '')}"
            vistos.setdefault(clave, []).append(ubicacion)

        lineas.append("### Enlaces no comprobables (no abren issue por sí solos)")
        lineas.append("")
        for (enlace_raw, motivo_raw), ubicaciones in vistos.items():
            enlace_s = sanitizar_codigo_md(enlace_raw)
            motivo_s = sanitizar_codigo_md(motivo_raw)
            muestra = ", ".join(sanitizar_codigo_md(u) for u in ubicaciones[:3])
            extra = f" (+{len(ubicaciones) - 3} más)" if len(ubicaciones) > 3 else ""
            lineas.append(
                f"- Enlace: {enlace_s} · Motivo: {motivo_s} · Referencias: {muestra}{extra}"
            )
        lineas.append("")

    if excepciones:
        lineas.append("### Excepciones aplicadas")
        lineas.append("")
        for exc in excepciones:
            if not isinstance(exc, dict):
                continue
            enlace_s = sanitizar_codigo_md(exc.get("enlace", ""))
            detalle_raw = exc.get("comprobado_como") or exc.get("accion") or ""
            estado_s = sanitizar_codigo_md(exc.get("estado", ""))
            detalle_s = sanitizar_codigo_md(detalle_raw)
            lineas.append(
                f"- Enlace: {enlace_s} · Regla: {detalle_s} · Resultado: {estado_s}"
            )
        lineas.append("")

    return "\n".join(lineas)


def es_autor_github_actions(author: object) -> bool:
    """Comprueba si el autor de un issue es github-actions[bot]."""
    if isinstance(author, str):
        return author.lower() in ("github-actions[bot]", "app/github-actions")
    if not isinstance(author, dict):
        return False
    login = str(author.get("login") or "").lower()
    if login in ("github-actions[bot]", "app/github-actions"):
        return True
    if login == "github-actions" and author.get("is_bot") is True:
        return True
    return False


def tiene_marca_issue(cuerpo: str) -> bool:
    """Verifica que la marca aparezca como línea propia en el cuerpo del issue."""
    return any(linea.strip() == MARCA_ISSUE for linea in cuerpo.splitlines())


def ejecutar_gh(
    gh_bin: str, args: list[str], repo: str | None = None
) -> subprocess.CompletedProcess[str]:
    """Ejecuta gh con lista de argumentos explícita y sin shell=True."""
    ejecutable = shutil.which(gh_bin) or gh_bin
    cmd = [ejecutable, *args]
    if repo:
        cmd.extend(["--repo", repo])
    try:
        proc = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            shell=False,
            check=False,
        )
    except OSError as exc:
        raise ErrorScript(f"No se pudo ejecutar gh ({gh_bin}): {exc}") from exc

    if proc.returncode != 0:
        raise ErrorScript(
            f"El comando gh falló (código {proc.returncode}): {proc.stderr.strip() or proc.stdout.strip()}"
        )
    return proc


def publicar_issue(
    ruta_informe: Path,
    gh_bin: str = "gh",
    repo: str | None = None,
) -> dict[str, object]:
    """Crea o actualiza el issue semanal en GitHub usando gh y --body-file."""
    if not ruta_informe.is_file():
        raise ErrorScript(f"No existe el archivo de informe: {ruta_informe}")

    try:
        informe = json.loads(ruta_informe.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise ErrorScript(f"No se pudo leer el informe JSON {ruta_informe}: {exc}") from exc

    if not isinstance(informe, dict) or not isinstance(informe.get("rotos"), list):
        raise ErrorScript("Estructura de informe JSON no válida.")

    rotos = informe["rotos"]

    # Buscar issues abiertos para evitar duplicados y respetar autor y marca.
    proc_list = ejecutar_gh(
        gh_bin,
        [
            "issue",
            "list",
            "--state",
            "open",
            "--limit",
            "100",
            "--json",
            "number,title,body,author,state,url",
        ],
        repo=repo,
    )

    try:
        issues = json.loads(proc_list.stdout or "[]")
    except json.JSONDecodeError as exc:
        raise ErrorScript(f"Salida JSON no válida de gh issue list: {exc}") from exc

    if not isinstance(issues, list):
        raise ErrorScript("gh issue list no devolvió una lista.")

    issue_existente: dict[str, object] | None = None
    for issue in issues:
        if not isinstance(issue, dict):
            continue
        estado = str(issue.get("state") or "OPEN").upper()
        if estado != "OPEN":
            continue
        if not es_autor_github_actions(issue.get("author")):
            continue
        cuerpo = str(issue.get("body") or "")
        if tiene_marca_issue(cuerpo):
            issue_existente = issue
            break

    if not rotos and issue_existente is None:
        print("Sin enlaces rotos y sin issue abierto previo: no se realiza ninguna acción.")
        return {"accion": "ninguna", "numero": None}

    cuerpo_md = construir_cuerpo_issue(informe)
    tmp_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            suffix=".md",
            prefix="enlaces-semanal-",
            delete=False,
        ) as tmp:
            tmp.write(cuerpo_md)
            tmp_path = Path(tmp.name)

        if issue_existente is not None:
            numero = str(issue_existente["number"])
            ejecutar_gh(
                gh_bin,
                ["issue", "edit", numero, "--body-file", str(tmp_path)],
                repo=repo,
            )
            estado_msg = (
                "actualizado con enlaces rotos"
                if rotos
                else "actualizado indicando que no hay enlaces rotos (permanece abierto)"
            )
            print(f"Issue #{numero} {estado_msg}.")
            return {"accion": "actualizado", "numero": numero}

        args_create = [
            "issue",
            "create",
            "--title",
            TITULO_ISSUE,
            "--body-file",
            str(tmp_path),
        ]
        for etiqueta in ETIQUETAS_ISSUE:
            args_create.extend(["--label", etiqueta])

        proc_create = ejecutar_gh(gh_bin, args_create, repo=repo)
        salida = proc_create.stdout.strip()
        print(f"Issue creado: {salida}")
        return {"accion": "creado", "salida": salida}
    finally:
        if tmp_path is not None:
            try:
                tmp_path.unlink(missing_ok=True)
            except OSError:
                pass


def imprimir_resumen(resultado: dict[str, object]) -> None:
    modo = resultado["modo"]
    rotos = resultado["rotos"]
    no_comp = resultado["no_comprobables"]
    excepciones = resultado["excepciones_aplicadas"]
    total = resultado["total_comprobados"]
    duracion = resultado["duracion_segundos"]

    print(f"Modo: {modo}")
    if "base_url" in resultado:
        print(f"Sitio base: {resultado['base_url']}")
    print(f"Archivos/páginas revisados: {len(resultado['paginas_revisadas'])}")
    print(f"Referencias comprobadas: {total}")
    if "urls_unicas_solicitadas" in resultado:
        print(f"URLs únicas solicitadas por red: {resultado['urls_unicas_solicitadas']}")
    print(f"Enlaces rotos: {len(rotos)}")
    print(f"No comprobables: {len(no_comp)}")
    print(f"Duración: {duracion:.3f} s")

    if rotos:
        print("\nEnlaces rotos:")
        for item in rotos:
            print(
                f"  - {item['archivo']}:{item['linea']} | {item['enlace']} | {item['motivo']}"
            )

    if no_comp:
        print("\nNo comprobables (no fallan la ejecución ni abren issue):")
        for item in no_comp:
            print(
                f"  - {item['archivo']}:{item['linea']} | {item['enlace']} | {item['motivo']}"
            )

    if excepciones:
        print("\nExcepciones documentadas aplicadas:")
        for exc in excepciones:
            detalle = exc.get("comprobado_como") or exc.get("accion") or ""
            print(f"  - {exc['enlace']} -> {detalle} [{exc['estado']}]")


def construir_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Comprueba enlaces internos, anclas y externos del portafolio."
    )
    grupo = parser.add_mutually_exclusive_group(required=True)
    grupo.add_argument(
        "--local",
        action="store_true",
        help="Comprueba enlaces internos y anclas sin red contra git ls-files.",
    )
    grupo.add_argument(
        "--web",
        action="store_true",
        help="Descarga /, /en/ y /deck/ en la web publicada y comprueba todos los enlaces.",
    )
    grupo.add_argument(
        "--publicar-issue",
        metavar="INFORME_JSON",
        help="Crea o actualiza el issue semanal a partir de un informe JSON usando gh.",
    )

    parser.add_argument(
        "--json",
        dest="ruta_json",
        metavar="RUTA",
        help="Guarda el informe completo en formato JSON en la ruta indicada.",
    )
    parser.add_argument(
        "--root",
        type=Path,
        default=ROOT_POR_DEFECTO,
        help="Raíz del repositorio para --local (por defecto, la del proyecto).",
    )
    parser.add_argument(
        "--base-url",
        default=SITIO_BASE_URL,
        help=f"URL base para --web (por defecto: {SITIO_BASE_URL}).",
    )
    parser.add_argument(
        "--paginas",
        nargs="+",
        default=list(PAGINAS_WEB),
        help="Rutas relativas a comprobar en --web (por defecto: / /en/ /deck/).",
    )
    parser.add_argument(
        "--max-intentos",
        type=int,
        default=MAX_INTENTOS,
        help=f"Intentos máximos por URL en --web (por defecto: {MAX_INTENTOS}).",
    )
    parser.add_argument(
        "--timeout-intento",
        type=float,
        default=TIMEOUT_INTENTO_SEG,
        help=f"Tiempo máximo en segundos por intento en --web (por defecto: {TIMEOUT_INTENTO_SEG:g}).",
    )
    parser.add_argument(
        "--timeout-enlace",
        type=float,
        default=TIMEOUT_ENLACE_SEG,
        help=f"Tiempo máximo total en segundos por enlace, esperas incluidas (por defecto: {TIMEOUT_ENLACE_SEG:g}).",
    )
    parser.add_argument(
        "--espera-base",
        type=float,
        default=ESPERA_BASE_SEG,
        help=f"Espera base en segundos para el backoff entre reintentos (por defecto: {ESPERA_BASE_SEG:g}).",
    )
    parser.add_argument(
        "--gh",
        default=os.environ.get("GH_BIN", "gh"),
        help="Binario de GitHub CLI a usar en --publicar-issue (por defecto: gh).",
    )
    parser.add_argument(
        "--repo",
        default=None,
        help="Repositorio OWNER/REPO opcional para pasar a gh.",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    configurar_salida_utf8()
    parser = construir_parser()
    args = parser.parse_args(argv)

    try:
        if args.local:
            resultado = ejecutar_local(args.root.resolve())
        elif args.web:
            if args.max_intentos < 1 or args.timeout_intento <= 0 or args.timeout_enlace <= 0:
                raise ErrorScript("Los parámetros de reintentos y tiempos deben ser positivos.")
            resultado = ejecutar_web(
                base_url=args.base_url,
                paginas=tuple(args.paginas),
                max_intentos=args.max_intentos,
                timeout_intento=args.timeout_intento,
                timeout_enlace=args.timeout_enlace,
                espera_base=args.espera_base,
            )
        else:
            publicar_issue(Path(args.publicar_issue), gh_bin=args.gh, repo=args.repo)
            return 0

        if args.ruta_json:
            destino = Path(args.ruta_json)
            destino.parent.mkdir(parents=True, exist_ok=True)
            destino.write_text(
                json.dumps(resultado, ensure_ascii=False, indent=2) + "\n",
                encoding="utf-8",
            )

        imprimir_resumen(resultado)
        return 1 if resultado["rotos"] else 0

    except ErrorScript as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2
    except Exception as exc:
        print(f"Error inesperado: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
