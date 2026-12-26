"""Comprobador automático de paridad estructural entre las páginas ES y EN.

Usa únicamente la biblioteca estándar de Python (sin dependencias externas).

Uso:
    python scripts/comprobar_paridad.py
    python scripts/comprobar_paridad.py --es ruta/es.html --en ruta/en.html

Códigos de salida:
    0  Paridad estructural correcta (sin diferencias inesperadas).
    1  Se encontraron diferencias entre las dos páginas.
    2  No se pudo leer alguno de los archivos o hubo un error de argumentos.
"""

from __future__ import annotations

import argparse
from collections import Counter
from dataclasses import dataclass
import difflib
from html.parser import HTMLParser
from pathlib import Path
import posixpath
import re
import sys
import urllib.parse

ROOT_POR_DEFECTO = Path(__file__).resolve().parent.parent
RUTA_ES_POR_DEFECTO = ROOT_POR_DEFECTO / "index.html"
RUTA_EN_POR_DEFECTO = ROOT_POR_DEFECTO / "en" / "index.html"

RE_ESQUEMA = re.compile(r"^[a-zA-Z][a-zA-Z0-9+.-]*:")

# Diferencias permitidas entre index.html (ES, raíz) y en/index.html (EN, en/).
# Cada entrada exige la pareja exacta (href en ES, href en EN). Cambiar el PDF
# del CV por otro archivo o el selector de idioma por otra ruta falla con código 1.
# Los textos visibles, alt, title y aria-label no se comparan.
DIFERENCIAS_PERMITIDAS_ENLACES: tuple[tuple[str, str, str, str], ...] = (
    (
        "cv_pdf",
        "assets/cv-jesus-velasquez.pdf",
        "../assets/cv-jesus-velasquez-en.pdf",
        "PDF del CV específico de cada idioma",
    ),
    (
        "selector_idioma_es",
        "./",
        "../",
        "Enlace del selector de idioma hacia la versión en español",
    ),
    (
        "selector_idioma_en",
        "en/",
        "./",
        "Enlace del selector de idioma hacia la versión en inglés",
    ),
)

PERMITIDOS_ES = {
    href_es: f"__PERMITIDO__:{clave}"
    for clave, href_es, _, _ in DIFERENCIAS_PERMITIDAS_ENLACES
}
PERMITIDOS_EN = {
    href_en: f"__PERMITIDO__:{clave}"
    for clave, _, href_en, _ in DIFERENCIAS_PERMITIDAS_ENLACES
}
ESPERADO_EN_POR_ES = {
    href_es: href_en for _, href_es, href_en, _ in DIFERENCIAS_PERMITIDAS_ENLACES
}
ESPERADO_ES_POR_EN = {
    href_en: href_es for _, href_es, href_en, _ in DIFERENCIAS_PERMITIDAS_ENLACES
}


@dataclass(frozen=True)
class ElementoID:
    linea: int
    etiqueta: str
    valor: str


@dataclass(frozen=True)
class ElementoSeccion:
    linea: int
    id_valor: str | None


@dataclass(frozen=True)
class ElementoImagen:
    linea: int
    src_raw: str | None
    src_norm: str | None
    srcset_raw: str | None
    srcset_norm: str | None
    width: str | None
    height: str | None
    loading: str | None

    @property
    def clave(self) -> tuple[str | None, str | None, str | None, str | None, str | None]:
        return (
            self.src_norm,
            self.srcset_norm,
            self.width,
            self.height,
            self.loading,
        )

    def descripcion(self) -> str:
        partes = [
            f"src={formatear_valor(self.src_raw)}",
            f"srcset={formatear_valor(self.srcset_raw)}",
            f"width={formatear_valor(self.width)}",
            f"height={formatear_valor(self.height)}",
            f"loading={formatear_valor(self.loading)}",
        ]
        return f"<img {', '.join(partes)}>"


@dataclass(frozen=True)
class ElementoEnlace:
    linea: int
    href_raw: str
    clave: str
    es_permitido: bool = False


def configurar_salida_utf8() -> None:
    """Garantiza salida UTF-8 en consolas Windows y Linux para mostrar acentos."""
    for flujo in (sys.stdout, sys.stderr):
        reconfigure = getattr(flujo, "reconfigure", None)
        if callable(reconfigure):
            try:
                reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def formatear_valor(valor: str | None) -> str:
    if valor is None:
        return "(ausente)"
    return repr(valor)


def linea_atributo(linea_base: int, texto_etiqueta: str | None, atributo: str) -> int:
    """Calcula la línea exacta de un atributo dentro de una etiqueta multilínea."""
    if not texto_etiqueta:
        return linea_base
    patron = re.compile(rf"(?i)(?<=[\s<]){re.escape(atributo)}\s*=")
    coincidencia = patron.search(texto_etiqueta)
    if not coincidencia:
        return linea_base
    return linea_base + texto_etiqueta.count("\n", 0, coincidencia.start())


def normalizar_ruta(valor: str, prefijo_base: str) -> str:
    """Normaliza rutas relativas (incluyendo ../) respecto a la raíz del sitio."""
    texto = valor.strip()
    if not texto:
        return ""
    if texto.startswith(("#", "/", "//")) or RE_ESQUEMA.match(texto):
        return texto

    partes = urllib.parse.urlsplit(texto)
    ruta = partes.path
    tiene_barra_final = ruta.endswith("/") and ruta not in ("./", "../")
    combinada = f"{prefijo_base}/{ruta}" if prefijo_base else ruta
    normalizada = posixpath.normpath(combinada)
    if normalizada == ".":
        normalizada = "./"
    elif tiene_barra_final and not normalizada.endswith("/"):
        normalizada += "/"
    return urllib.parse.urlunsplit(
        ("", "", normalizada, partes.query, partes.fragment)
    )


def parsear_srcset_con_descriptores(valor: str) -> list[tuple[str, str]]:
    """Extrae pares (url, descriptor) de srcset respetando la sintaxis HTML."""
    candidatos: list[tuple[str, str]] = []
    n = len(valor)
    i = 0

    while i < n:
        while i < n and (valor[i].isspace() or valor[i] == ","):
            i += 1
        if i >= n:
            break

        if valor[i:].lower().startswith("data:"):
            inicio_url = i
            while i < n and not valor[i].isspace():
                i += 1
            token = valor[inicio_url:i]
            termino_en_coma = token.endswith(",")
            url = token.rstrip(",")
            if termino_en_coma:
                if url:
                    candidatos.append((url, ""))
                continue
        else:
            inicio_url = i
            while i < n and not valor[i].isspace() and valor[i] != ",":
                i += 1
            url = valor[inicio_url:i]

        inicio_desc = i
        en_parentesis = 0
        while i < n:
            ch = valor[i]
            if ch == "(":
                en_parentesis += 1
            elif ch == ")" and en_parentesis > 0:
                en_parentesis -= 1
            elif ch == "," and en_parentesis == 0:
                break
            i += 1
        descriptor = " ".join(valor[inicio_desc:i].split())
        if i < n and valor[i] == ",":
            i += 1

        if url:
            candidatos.append((url, descriptor))

    return candidatos


def normalizar_srcset(valor: str | None, prefijo_base: str) -> str | None:
    """Normaliza las rutas (incluyendo ../) de cada candidato en un srcset."""
    if valor is None:
        return None
    candidatos = parsear_srcset_con_descriptores(valor)
    if not candidatos:
        return valor.strip()
    normalizados = [
        f"{normalizar_ruta(url, prefijo_base)} {desc}"
        if desc
        else normalizar_ruta(url, prefijo_base)
        for url, desc in candidatos
    ]
    return ", ".join(normalizados)


class ExtractorEstructura(HTMLParser):
    """Extrae la estructura comparable de una página HTML en orden de aparición."""

    def __init__(self, idioma: str) -> None:
        super().__init__(convert_charrefs=True)
        self.idioma = idioma
        self.prefijo_base = "en" if idioma == "en" else ""
        self.permitidos = PERMITIDOS_EN if idioma == "en" else PERMITIDOS_ES
        self.ids: list[ElementoID] = []
        self.secciones: list[ElementoSeccion] = []
        self.imagenes: list[ElementoImagen] = []
        self.enlaces_externos: list[ElementoEnlace] = []
        self.enlaces_internos: list[ElementoEnlace] = []

    def handle_starttag(
        self, tag: str, attrs: list[tuple[str, str | None]]
    ) -> None:
        tag_l = tag.lower()
        linea_base, _ = self.getpos()
        raw_tag = self.get_starttag_text()
        attrs_dict: dict[str, str] = {}

        for nombre, valor in attrs:
            nombre_l = nombre.lower()
            val_str = "" if valor is None else valor
            if nombre_l not in attrs_dict:
                attrs_dict[nombre_l] = val_str

        if "id" in attrs_dict:
            self.ids.append(
                ElementoID(
                    linea=linea_atributo(linea_base, raw_tag, "id"),
                    etiqueta=tag_l,
                    valor=attrs_dict["id"].strip(),
                )
            )

        if tag_l == "section":
            id_val = attrs_dict["id"].strip() if "id" in attrs_dict else None
            self.secciones.append(ElementoSeccion(linea=linea_base, id_valor=id_val))

        if tag_l == "img":
            src_raw = attrs_dict["src"].strip() if "src" in attrs_dict else None
            srcset_raw = (
                attrs_dict["srcset"].strip() if "srcset" in attrs_dict else None
            )
            width = attrs_dict["width"].strip() if "width" in attrs_dict else None
            height = attrs_dict["height"].strip() if "height" in attrs_dict else None
            loading = (
                attrs_dict["loading"].strip() if "loading" in attrs_dict else None
            )
            self.imagenes.append(
                ElementoImagen(
                    linea=linea_base,
                    src_raw=src_raw,
                    src_norm=(
                        normalizar_ruta(src_raw, self.prefijo_base)
                        if src_raw is not None
                        else None
                    ),
                    srcset_raw=srcset_raw,
                    srcset_norm=normalizar_srcset(srcset_raw, self.prefijo_base),
                    width=width,
                    height=height,
                    loading=loading,
                )
            )

        if tag_l == "a" and "href" in attrs_dict:
            href_raw = attrs_dict["href"].strip()
            linea_href = linea_atributo(linea_base, raw_tag, "href")
            if href_raw.lower().startswith(("http://", "https://")):
                self.enlaces_externos.append(
                    ElementoEnlace(linea=linea_href, href_raw=href_raw, clave=href_raw)
                )
            else:
                if href_raw in self.permitidos:
                    clave = self.permitidos[href_raw]
                    es_permitido = True
                else:
                    clave = normalizar_ruta(href_raw, self.prefijo_base)
                    es_permitido = False
                self.enlaces_internos.append(
                    ElementoEnlace(
                        linea=linea_href,
                        href_raw=href_raw,
                        clave=clave,
                        es_permitido=es_permitido,
                    )
                )


def leer_html(ruta: Path, idioma: str) -> ExtractorEstructura:
    contenido = ruta.read_text(encoding="utf-8")
    extractor = ExtractorEstructura(idioma)
    extractor.feed(contenido)
    extractor.close()
    return extractor


def describir_diferencias_imagen(es_img: ElementoImagen, en_img: ElementoImagen) -> str:
    campos = (
        ("src", es_img.src_norm, en_img.src_norm, es_img.src_raw, en_img.src_raw),
        (
            "srcset",
            es_img.srcset_norm,
            en_img.srcset_norm,
            es_img.srcset_raw,
            en_img.srcset_raw,
        ),
        ("width", es_img.width, en_img.width, es_img.width, en_img.width),
        ("height", es_img.height, en_img.height, es_img.height, en_img.height),
        ("loading", es_img.loading, en_img.loading, es_img.loading, en_img.loading),
    )
    cambios = [
        f"{nombre}: {formatear_valor(raw_es)} != {formatear_valor(raw_en)}"
        for nombre, norm_es, norm_en, raw_es, raw_en in campos
        if norm_es != norm_en
    ]
    return "; ".join(cambios)


def describir_par_enlace_interno(
    es_it: ElementoEnlace, en_it: ElementoEnlace
) -> str:
    base = f'<a href="{es_it.href_raw}"> != <a href="{en_it.href_raw}">'
    if es_it.href_raw in ESPERADO_EN_POR_ES:
        esperado_en = ESPERADO_EN_POR_ES[es_it.href_raw]
        return f'{base} (esperado en EN: "{esperado_en}")'
    if en_it.href_raw in ESPERADO_ES_POR_EN:
        esperado_es = ESPERADO_ES_POR_EN[en_it.href_raw]
        return f'{base} (esperado en ES: "{esperado_es}")'
    return base


def comparar_secuencia(
    claves_es: list[object],
    claves_en: list[object],
    items_es: list[object],
    items_en: list[object],
    etiqueta_es: str,
    etiqueta_en: str,
    obtener_linea,
    describir_item,
    describir_par=None,
) -> list[str]:
    """Compara dos secuencias ordenadas (con repetidos) e informa diferencias."""
    mensajes: list[str] = []
    matcher = difflib.SequenceMatcher(None, claves_es, claves_en, autojunk=False)

    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal":
            continue

        if tag == "delete":
            for it in items_es[i1:i2]:
                mensajes.append(
                    f"Falta en {etiqueta_en} (presente en {etiqueta_es}:{obtener_linea(it)}): "
                    f"{describir_item(it)}"
                )
        elif tag == "insert":
            for it in items_en[j1:j2]:
                mensajes.append(
                    f"Sobra en {etiqueta_en}:{obtener_linea(it)} (falta en {etiqueta_es}): "
                    f"{describir_item(it)}"
                )
        elif tag == "replace":
            bloque_es = items_es[i1:i2]
            bloque_en = items_en[j1:j2]
            sub_claves_es = claves_es[i1:i2]
            sub_claves_en = claves_en[j1:j2]

            if len(bloque_es) == len(bloque_en) and Counter(sub_claves_es) == Counter(
                sub_claves_en
            ):
                detalle_es = ", ".join(
                    f"línea {obtener_linea(it)} {describir_item(it)}"
                    for it in bloque_es
                )
                detalle_en = ", ".join(
                    f"línea {obtener_linea(it)} {describir_item(it)}"
                    for it in bloque_en
                )
                mensajes.append(
                    f"Orden distinto: {etiqueta_es} [{detalle_es}] vs "
                    f"{etiqueta_en} [{detalle_en}]"
                )
            elif len(bloque_es) == len(bloque_en):
                for es_it, en_it in zip(bloque_es, bloque_en):
                    if describir_par is not None:
                        detalle = describir_par(es_it, en_it)
                    else:
                        detalle = f"{describir_item(es_it)} != {describir_item(en_it)}"
                    mensajes.append(
                        f"Diferencia ({etiqueta_es}:{obtener_linea(es_it)} vs "
                        f"{etiqueta_en}:{obtener_linea(en_it)}): {detalle}"
                    )
            else:
                for it in bloque_es:
                    mensajes.append(
                        f"Falta o difiere en {etiqueta_en} "
                        f"(presente en {etiqueta_es}:{obtener_linea(it)}): "
                        f"{describir_item(it)}"
                    )
                for it in bloque_en:
                    mensajes.append(
                        f"Sobra o difiere en {etiqueta_en}:{obtener_linea(it)} "
                        f"(respecto a {etiqueta_es}): {describir_item(it)}"
                    )

    return mensajes


def comparar_paginas(
    es: ExtractorEstructura,
    en: ExtractorEstructura,
    etiqueta_es: str,
    etiqueta_en: str,
) -> tuple[dict[str, list[str]], int]:
    """Ejecuta las cinco comprobaciones de paridad y devuelve los hallazgos."""
    hallazgos: dict[str, list[str]] = {}

    # 1. IDs en orden y con repetidos.
    hallazgos["IDs"] = comparar_secuencia(
        [x.valor for x in es.ids],
        [x.valor for x in en.ids],
        es.ids,
        en.ids,
        etiqueta_es,
        etiqueta_en,
        lambda x: x.linea,
        lambda x: f'<{x.etiqueta} id="{x.valor}">',
    )

    # 2. Secciones (<section>): número e id.
    dif_secciones: list[str] = []
    if len(es.secciones) != len(en.secciones):
        dif_secciones.append(
            f"Número distinto de secciones: {len(es.secciones)} en {etiqueta_es} "
            f"frente a {len(en.secciones)} en {etiqueta_en}"
        )
    dif_secciones.extend(
        comparar_secuencia(
            [x.id_valor for x in es.secciones],
            [x.id_valor for x in en.secciones],
            es.secciones,
            en.secciones,
            etiqueta_es,
            etiqueta_en,
            lambda x: x.linea,
            lambda x: (
                f'<section id="{x.id_valor}">'
                if x.id_valor is not None
                else "<section (sin id)>"
            ),
        )
    )
    hallazgos["Secciones (<section>)"] = dif_secciones

    # 3. Imágenes (<img>): src, srcset, width, height y loading.
    hallazgos["Imágenes (<img>)"] = comparar_secuencia(
        [x.clave for x in es.imagenes],
        [x.clave for x in en.imagenes],
        es.imagenes,
        en.imagenes,
        etiqueta_es,
        etiqueta_en,
        lambda x: x.linea,
        lambda x: x.descripcion(),
        describir_par=describir_diferencias_imagen,
    )

    # 4. Enlaces externos (http y https) de los <a>.
    hallazgos["Enlaces externos (<a>)"] = comparar_secuencia(
        [x.clave for x in es.enlaces_externos],
        [x.clave for x in en.enlaces_externos],
        es.enlaces_externos,
        en.enlaces_externos,
        etiqueta_es,
        etiqueta_en,
        lambda x: x.linea,
        lambda x: f'<a href="{x.href_raw}">',
    )

    # 5. Enlaces internos y anclas de los <a>.
    hallazgos["Enlaces internos y anclas (<a>)"] = comparar_secuencia(
        [x.clave for x in es.enlaces_internos],
        [x.clave for x in en.enlaces_internos],
        es.enlaces_internos,
        en.enlaces_internos,
        etiqueta_es,
        etiqueta_en,
        lambda x: x.linea,
        lambda x: f'<a href="{x.href_raw}">',
        describir_par=describir_par_enlace_interno,
    )

    permitidos_aplicados = 0
    matcher_int = difflib.SequenceMatcher(
        None,
        [x.clave for x in es.enlaces_internos],
        [x.clave for x in en.enlaces_internos],
        autojunk=False,
    )
    for tag, i1, i2, j1, j2 in matcher_int.get_opcodes():
        if tag == "equal":
            for es_it, en_it in zip(
                es.enlaces_internos[i1:i2], en.enlaces_internos[j1:j2]
            ):
                if es_it.es_permitido and en_it.es_permitido:
                    permitidos_aplicados += 1

    return hallazgos, permitidos_aplicados


def parsear_argumentos(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description=(
            "Comprueba la paridad estructural entre index.html (ES) y "
            "en/index.html (EN) usando solo la biblioteca estándar de Python."
        )
    )
    parser.add_argument(
        "--es",
        default=None,
        metavar="RUTA",
        help="Ruta del archivo HTML en español (por defecto: index.html del repositorio).",
    )
    parser.add_argument(
        "--en",
        default=None,
        metavar="RUTA",
        help="Ruta del archivo HTML en inglés (por defecto: en/index.html del repositorio).",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    configurar_salida_utf8()
    args = parsear_argumentos(argv)

    if args.es is None:
        ruta_es = RUTA_ES_POR_DEFECTO
        etiqueta_es = "index.html"
    else:
        ruta_es = Path(args.es)
        etiqueta_es = args.es

    if args.en is None:
        ruta_en = RUTA_EN_POR_DEFECTO
        etiqueta_en = "en/index.html"
    else:
        ruta_en = Path(args.en)
        etiqueta_en = args.en

    try:
        es = leer_html(ruta_es, idioma="es")
    except OSError as exc:
        print(
            f"Error: no se pudo leer el archivo ES '{etiqueta_es}': {exc.strerror or exc}",
            file=sys.stderr,
        )
        return 2
    except UnicodeDecodeError as exc:
        print(
            f"Error: no se pudo decodificar como UTF-8 el archivo ES '{etiqueta_es}': {exc}",
            file=sys.stderr,
        )
        return 2

    try:
        en = leer_html(ruta_en, idioma="en")
    except OSError as exc:
        print(
            f"Error: no se pudo leer el archivo EN '{etiqueta_en}': {exc.strerror or exc}",
            file=sys.stderr,
        )
        return 2
    except UnicodeDecodeError as exc:
        print(
            f"Error: no se pudo decodificar como UTF-8 el archivo EN '{etiqueta_en}': {exc}",
            file=sys.stderr,
        )
        return 2

    hallazgos, permitidos_aplicados = comparar_paginas(
        es, en, etiqueta_es, etiqueta_en
    )
    total_diferencias = sum(len(lista) for lista in hallazgos.values())

    print("Comprobación de paridad ES/EN")
    print(f"  ES: {etiqueta_es}")
    print(f"  EN: {etiqueta_en}")
    print()
    print("Resumen:")
    print(f"  - IDs: {len(es.ids)} en ES, {len(en.ids)} en EN")
    print(
        f"  - Secciones (<section>): {len(es.secciones)} en ES, "
        f"{len(en.secciones)} en EN"
    )
    print(
        f"  - Imágenes (<img>): {len(es.imagenes)} en ES, {len(en.imagenes)} en EN"
    )
    print(
        f"  - Enlaces externos (<a>): {len(es.enlaces_externos)} en ES, "
        f"{len(en.enlaces_externos)} en EN"
    )
    print(
        f"  - Enlaces internos y anclas (<a>): {len(es.enlaces_internos)} en ES, "
        f"{len(en.enlaces_internos)} en EN "
        f"({permitidos_aplicados} diferencias permitidas aplicadas)"
    )

    if total_diferencias == 0:
        print()
        print("Paridad verificada sin diferencias inesperadas.")
        return 0

    print()
    print(f"Diferencias encontradas ({total_diferencias}):")
    for categoria, lista in hallazgos.items():
        if not lista:
            continue
        print()
        print(f"[{categoria}]")
        for linea in lista:
            print(f"  - {linea}")

    return 1


if __name__ == "__main__":
    raise SystemExit(main())
