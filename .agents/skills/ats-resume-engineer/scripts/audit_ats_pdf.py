"""Audita un PDF de CV para verificar compatibilidad ATS, 1 pagina y privacidad.

Uso:
  python .agents/skills/ats-resume-engineer/scripts/audit_ats_pdf.py assets/cv-jesus-velasquez.pdf
"""

from __future__ import annotations

import argparse
import re
import unicodedata
from pathlib import Path
import pypdf

REQUIRED_HEADINGS_ES = [
    "PERFIL PROFESIONAL",
    "EDUCACION",
    "PROYECTOS",
    "EXPERIENCIA Y LIDERAZGO",
    "HABILIDADES TECNICAS",
    "CERTIFICACIONES",
]
REQUIRED_HEADINGS_EN = [
    "PROFESSIONAL SUMMARY", "EDUCATION", "PROJECTS", "EXPERIENCE AND LEADERSHIP",
    "TECHNICAL SKILLS", "CERTIFICATIONS",
]

FORBIDDEN_TERMS = [
    "xertify",
    "foto_950kb",
]

# Codigo de credencial: 8 o mas letras y numeros seguidos que se alternan al
# menos dos veces. Nombres con version al final, como PostgreSQL16, no coinciden.
CREDENTIAL_CODE = re.compile(
    r"\b(?=[^\W_]{8,}\b)[^\W_]*?(?:\d[^\W\d_]+\d|[^\W\d_]\d+[^\W\d_])[^\W_]*\b"
)


def strip_accents(value: str) -> str:
    return "".join(
        ch for ch in unicodedata.normalize("NFD", value) if unicodedata.category(ch) != "Mn"
    )


def audit(pdf_path: Path, language: str = "es") -> int:
    if not pdf_path.exists():
        print(f"ERROR: No existe {pdf_path}")
        return 1

    reader = pypdf.PdfReader(str(pdf_path))
    num_pages = len(reader.pages)
    text = "\n".join(page.extract_text() or "" for page in reader.pages)
    normalized_upper = strip_accents(text).upper()

    errors: list[str] = []
    if num_pages != 1:
        errors.append(f"Se esperaba 1 pagina, pero el PDF tiene {num_pages} paginas.")

    if len(text.strip()) < 400:
        errors.append(f"Texto extraido insuficiente ({len(text.strip())} chars); posible fallo ATS.")

    headings = REQUIRED_HEADINGS_EN if language == "en" else REQUIRED_HEADINGS_ES
    heading_positions = []
    lines = [line.strip() for line in normalized_upper.splitlines()]
    for heading in headings:
        if heading not in normalized_upper:
            errors.append(f"Falta encabezado esperado: {heading}")
        positions = [index for index, line in enumerate(lines) if line == heading]
        if not positions:
            errors.append(f"El encabezado no aparece en una linea propia: {heading}")
        else:
            heading_positions.append(positions[0])
    if heading_positions != sorted(heading_positions):
        errors.append("Los encabezados no se extraen en orden de lectura.")

    expected_lang = "en" if language == "en" else "es"
    if not str(reader.trailer["/Root"].get("/Lang", "")).startswith(expected_lang):
        errors.append(f"El idioma del PDF no esta declarado como {expected_lang}.")

    links = {
        annotation.get_object().get("/A", {}).get("/URI")
        for page in reader.pages
        for annotation in page.get("/Annots", [])
    }
    expected_links = [
        "mailto:jvelasquez.dev@gmail.com",
        "https://github.com/Jesus-engineer",
        "https://www.linkedin.com/in/jesus-david-velasquez-mercado-dev",
        "https://github.com/ISCOUTB/savio-ai-recommender",
        "https://github.com/Jesus-engineer/PocketRepro",
        "https://www.npmjs.com/package/vite-plugin-pocketrepro",
        "https://github.com/Oyhs-co/Intelligent-IT-incident-prioritization-system",
    ]
    for expected in expected_links:
        if expected not in links:
            errors.append(f"Falta enlace clicable esperado: {expected}")

    for term in FORBIDDEN_TERMS:
        if term.lower() in text.lower():
            errors.append(f"Termino sensible detectado en PDF publico: {term}")

    if CREDENTIAL_CODE.search(text):
        errors.append("Posible codigo de credencial detectado en PDF publico.")

    print(f"Archivo: {pdf_path}")
    print(f"Paginas: {num_pages} | Caracteres extraibles: {len(text.strip())} | Tamano: {pdf_path.stat().st_size} bytes")

    if errors:
        for err in errors:
            print(f"FAIL: {err}")
        return 1

    print("PASS: PDF cumple 1 pagina, texto lineal extraible, secciones estandar y privacidad.")
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pdf', nargs='?', type=Path)
    parser.add_argument('--lang', choices=['es', 'en'], default='es')
    args = parser.parse_args()
    target = args.pdf or Path('assets/cv-jesus-velasquez' + ('-en' if args.lang == 'en' else '') + '.pdf')
    raise SystemExit(audit(target, args.lang))
