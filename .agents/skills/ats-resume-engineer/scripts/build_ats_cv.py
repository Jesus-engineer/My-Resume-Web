"""Genera un CV PDF ATS-friendly de 1 pagina en formato una sola columna.

Uso:
  python .agents/skills/ats-resume-engineer/scripts/build_ats_cv.py
  python .agents/skills/ats-resume-engineer/scripts/build_ats_cv.py --lang en
"""

from __future__ import annotations

import argparse
from pathlib import Path
import pymupdf

ROOT = Path(__file__).resolve().parents[4]
DEFAULT_OUT = ROOT / "assets" / "cv-jesus-velasquez.pdf"
DEFAULT_OUT_EN = ROOT / "assets" / "cv-jesus-velasquez-en.pdf"

CV_CSS = """
  body {
    font-family: Helvetica, Arial, sans-serif;
    font-size: 9pt;
    line-height: 1.27;
    color: #111827;
    margin: 0;
    padding: 0;
  }
  .header {
    text-align: center;
    margin-bottom: 6pt;
  }
  h1 {
    font-size: 16pt;
    font-weight: bold;
    letter-spacing: 0.2pt;
    margin: 0 0 1.5pt 0;
    color: #0b1220;
  }
  .subtitle {
    font-size: 9.4pt;
    font-weight: bold;
    color: #1d4ed8;
    margin: 0 0 2pt 0;
  }
  .contact {
    font-size: 8.2pt;
    color: #374151;
    margin: 0;
    line-height: 1.32;
  }
  .contact a {
    color: #1d4ed8;
    text-decoration: none;
  }
  h2 {
    font-size: 9.4pt;
    font-weight: bold;
    letter-spacing: 0.45pt;
    color: #0b1220;
    border-bottom: 1pt solid #1f2937;
    padding-bottom: 1pt;
    margin: 6.5pt 0 3.2pt 0;
  }
  p {
    margin: 0 0 2.2pt 0;
  }
  .item {
    margin-bottom: 4.5pt;
  }
  .row-head {
    margin: 0 0 0.8pt 0;
  }
  .title {
    font-weight: bold;
    color: #0b1220;
  }
  .meta {
    color: #4b5563;
    font-size: 8.45pt;
  }
  .tech {
    font-size: 8.25pt;
    color: #374151;
    font-style: italic;
    margin: 0 0 1.3pt 0;
  }
  ul {
    margin: 0.8pt 0 2pt 12.5pt;
    padding: 0;
  }
  li {
    margin-bottom: 1.2pt;
  }
  .skills-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .skills-list li {
    margin-bottom: 1.5pt;
  }
  .cert-list {
    margin: 0.8pt 0 0 12.5pt;
    padding: 0;
  }
  .cert-list li {
    margin-bottom: 1.2pt;
  }
  a {
    color: #1d4ed8;
    text-decoration: none;
  }
"""

# Datos publicos sincronizados con content.md, index.html, en/index.html y repositorios verificados.
CV_BODY_ES = """
  <div class="header">
    <h1>JESÚS DAVID VELÁSQUEZ MERCADO</h1>
    <p class="subtitle">Desarrollador de Software | Backend, Python, IA &amp; SQL</p>
    <p class="contact">
      Medellín, Antioquia, Colombia · Disponible para equipos de ingeniería (remoto, híbrido o presencial)<br>
      <a href="mailto:jvelasquez.dev@gmail.com">jvelasquez.dev@gmail.com</a> ·
      <a href="https://www.linkedin.com/in/jesus-david-velasquez-mercado-dev">linkedin.com/in/jesus-david-velasquez-mercado-dev</a><br>
      <a href="https://github.com/Jesus-engineer">github.com/Jesus-engineer</a> ·
      <a href="https://jesus-engineer.github.io/My-Resume-Web/">jesus-engineer.github.io/My-Resume-Web</a>
    </p>
  </div>

  <h2>PERFIL PROFESIONAL</h2>
  <p>
    Desarrollador de software enfocado en arquitectura backend con Python, APIs REST, SQL e Inteligencia Artificial. Experiencia construyendo motores de inferencia local con Small Language Models (SLM) cuantizados en CPU sobre Moodle Docker, herramientas developer-facing publicadas en npm y aplicaciones full-stack en React y Flutter.
  </p>

  <h2>EDUCACIÓN</h2>
  <div class="item">
    <p class="row-head"><span class="title">Universidad Tecnológica de Bolívar</span> — <span class="meta">Ingeniería de Sistemas y Computación | 2023 – 2027 (prev.)</span></p>
    <p class="meta">Programación, estructuras de datos, bases de datos, ingeniería de software y arquitectura de computadores. Miembro IEEE, IEEE Computer Society e IEEE Computational Intelligence Society.</p>
  </div>

  <h2>PROYECTOS</h2>
  <div class="item">
    <p class="row-head">
      <span class="title">Savio AI Recommender — Inferencia psicométrica para LMS</span> —
      <span class="meta">UTB · En curso | <a href="https://github.com/ISCOUTB/savio-ai-recommender">Repositorio GitHub</a></span>
    </p>
    <p class="tech">Stack: Python, SLMs cuantizados (GGUF), Ollama, Qwen 2.5 (1.5B/3B), Gemma 2 (2B), Hugging Face, Docker, Moodle, JSON Schemas</p>
    <ul>
      <li>Desarrollé el motor backend de inferencia local en Python con Ollama, <em>system prompts</em>, <em>guardrails</em>, schemas JSON y benchmarks en CPU sin GPU (<strong>~1,2–2,3 GB de RAM</strong> en modelos GGUF).</li>
      <li>Integré <strong>3 instrumentos validados</strong> (CHASIDE, Felder-Silverman ILS y Personalidad) en <strong>Moodle Docker</strong> bajo la estrategia <strong>LLM Maestro → SLM Especializado</strong> (<strong>12 sprints completados</strong>).</li>
    </ul>
  </div>

  <div class="item">
    <p class="row-head">
      <span class="title">PocketRepro (v0.1.0) — Plugin de Vite para depuración web móvil</span> —
      <span class="meta"><a href="https://github.com/Jesus-engineer/PocketRepro">Repositorio GitHub</a> · <a href="https://www.npmjs.com/package/vite-plugin-pocketrepro">Paquete npm</a></span>
    </p>
    <p class="tech">Stack: TypeScript, Vite 8, Node.js, Playwright</p>
    <ul>
      <li>Desarrollé y publiqué en npm un plugin de Vite (licencia MIT) que enlaza un teléfono real al servidor local mediante QR de un solo uso y genera reportes <code>bug.md</code> y <code>bug.json</code> con acciones autorizadas y errores JS.</li>
      <li>Implementé filtrado de privacidad (excluye valores de formularios y cookies), probado en Chrome para Android y Windows 11.</li>
    </ul>
  </div>

  <div class="item">
    <p class="row-head">
      <span class="title">Intelligent IT Incident Prioritization System (SIPIIT)</span> —
      <span class="meta">feb 2026 – may 2026 | <a href="https://github.com/Oyhs-co/Intelligent-IT-incident-prioritization-system">Repositorio GitHub</a></span>
    </p>
    <p class="tech">Stack: Flutter, Dart, Riverpod, go_router, Material Design 3, API REST (FastAPI/JWT), Git</p>
    <ul>
      <li>Diseñé y construí la app multiplataforma en Flutter en <strong>5 módulos (<code>features/</code>)</strong> para <strong>4 roles</strong> (cliente, analista, técnico y admin), integrada con API REST FastAPI y JWT bajo Clean Code.</li>
      <li>Implementé ruteo por rol con <code>go_router</code>, estado con Riverpod y pruebas unitarias/widgets en equipo con Git/GitHub.</li>
    </ul>
  </div>

  <div class="item">
    <p class="row-head"><span class="title">GyR Barber — Plataforma full-stack de reservas y agenda</span> — <span class="meta">En progreso</span></p>
    <p class="tech">Stack: React 18, TypeScript, Tailwind CSS, TanStack Query, Zod, Python, FastAPI, PostgreSQL 16, Supabase</p>
    <ul>
      <li>Construí la SPA para <strong>12 historias de usuario (HU-01 a HU-12)</strong> sobre contrato <code>/api/v1</code> (MSW 2) orientada a reservas en &lt; 3 minutos y panel administrativo.</li>
      <li>Estructuré la arquitectura backend con <strong>Python/FastAPI, PostgreSQL 16/Supabase, Docker Compose</strong> y webhooks de pago (Wompi, Nequi, PSE).</li>
    </ul>
  </div>

  <h2>EXPERIENCIA Y LIDERAZGO</h2>
  <div class="item">
    <p class="row-head"><span class="title">Mentor — Programa TEPAYA</span> — <span class="meta">Universidad Tecnológica de Bolívar | ene 2026 – actualidad · Presencial</span></p>
    <ul>
      <li>Acompaño a <strong>~25 estudiantes asignados de primer semestre</strong> (más apoyo continuo adicional) en su transición universitaria, procesos académicos y uso de herramientas institucionales.</li>
    </ul>
  </div>

  <h2>HABILIDADES TÉCNICAS</h2>
  <ul class="skills-list">
    <li><strong>Lenguajes:</strong> Python, SQL, TypeScript, JavaScript, Dart</li>
    <li><strong>Backend, Datos e IA:</strong> APIs REST, FastAPI, Node.js, PostgreSQL, Supabase, SLMs cuantizados (GGUF, Ollama), Hugging Face, JSON Schemas, Análisis y Ciencia de datos</li>
    <li><strong>Frontend:</strong> React 18, Flutter, Vite, Tailwind CSS, TanStack Query, Zod, HTML5, CSS3</li>
    <li><strong>Herramientas y Calidad:</strong> Git, GitHub, Docker, Docker Compose, Playwright, pruebas unitarias/widgets, Linux (CLI)</li>
    <li><strong>Idiomas:</strong> Español (nativo), Inglés (B1)</li>
  </ul>

  <h2>CERTIFICACIONES</h2>
  <ul class="cert-list">
    <li><strong>GCI World April 2026: Fundamental Theories and Implementations of Data Science</strong> — Matsuo-Iwasawa Lab, UTokyo (ago 2026)</li>
    <li><strong>Curso de Supabase: Backend as a Service (BaaS) desde cero</strong> — Udemy (jun 2026 · 6 h)</li>
    <li><strong>AI Literacy</strong> — IBM SkillsBuild (mar 2026)</li>
    <li><strong>Análisis de Datos Nivel Intermedio</strong> (dic 2025 · 159 h) y <strong>Programación Nivel Intermedio</strong> (jun 2025 · 159 h) — MinTIC / UTB</li>
  </ul>
"""

CV_BODY_EN = """
  <div class="header">
    <h1>JESÚS DAVID VELÁSQUEZ MERCADO</h1>
    <p class="subtitle">Software Developer | Backend, Python, AI &amp; SQL</p>
    <p class="contact">
      Medellín, Antioquia, Colombia · Available for engineering teams (remote, hybrid, or on-site)<br>
      <a href="mailto:jvelasquez.dev@gmail.com">jvelasquez.dev@gmail.com</a> ·
      <a href="https://www.linkedin.com/in/jesus-david-velasquez-mercado-dev">linkedin.com/in/jesus-david-velasquez-mercado-dev</a><br>
      <a href="https://github.com/Jesus-engineer">github.com/Jesus-engineer</a> ·
      <a href="https://jesus-engineer.github.io/My-Resume-Web/en/">jesus-engineer.github.io/My-Resume-Web/en/</a>
    </p>
  </div>

  <h2>PROFESSIONAL SUMMARY</h2>
  <p>
    Software developer focused on backend architecture with Python, REST APIs, SQL, and artificial intelligence. Experience building CPU-based inference engines with quantized Small Language Models (SLMs) on Docker-based Moodle, developer tooling published on npm, and full-stack applications in React and Flutter.
  </p>

  <h2>EDUCATION</h2>
  <div class="item">
    <p class="row-head"><span class="title">Universidad Tecnológica de Bolívar</span> — <span class="meta">Systems and Computer Engineering | 2023 – 2027 (expected)</span></p>
    <p class="meta">Programming, data structures, databases, software engineering, and computer architecture. Member of IEEE, IEEE Computer Society, and IEEE Computational Intelligence Society.</p>
  </div>

  <h2>PROJECTS</h2>
  <div class="item">
    <p class="row-head">
      <span class="title">Savio AI Recommender — Psychometric Inference for LMS</span> —
      <span class="meta">UTB · Ongoing | <a href="https://github.com/ISCOUTB/savio-ai-recommender">GitHub repository</a></span>
    </p>
    <p class="tech">Stack: Python, quantized SLMs (GGUF), Ollama, Qwen 2.5 (1.5B/3B), Gemma 2 (2B), Hugging Face, Docker, Moodle, JSON Schemas</p>
    <ul>
      <li>Developed the local Python inference backend with Ollama, system prompts, guardrails, JSON schemas, and CPU-only benchmarks without a GPU (<strong>~1.2–2.3 GB RAM</strong> for GGUF models).</li>
      <li>Integrated <strong>3 validated instruments</strong> (CHASIDE, Felder-Silverman ILS, and Personality) into <strong>Docker-based Moodle</strong> under a <strong>Master LLM to Specialized SLM</strong> strategy (<strong>12 sprints completed</strong>).</li>
    </ul>
  </div>

  <div class="item">
    <p class="row-head">
      <span class="title">PocketRepro (v0.1.0) — Vite Plugin for Mobile Web Debugging</span> —
      <span class="meta"><a href="https://github.com/Jesus-engineer/PocketRepro">GitHub repository</a> · <a href="https://www.npmjs.com/package/vite-plugin-pocketrepro">npm package</a></span>
    </p>
    <p class="tech">Stack: TypeScript, Vite 8, Node.js, Playwright</p>
    <ul>
      <li>Built and published a Vite plugin (MIT) on npm connecting a real phone to the local dev server via a single-use QR code to generate <code>bug.md</code> and <code>bug.json</code> reports from authorized actions and JS errors.</li>
      <li>Implemented strict privacy filtering (excluding form values and cookies), validated on Chrome for Android and Windows 11.</li>
    </ul>
  </div>

  <div class="item">
    <p class="row-head">
      <span class="title">Intelligent IT Incident Prioritization System (SIPIIT)</span> —
      <span class="meta">Feb 2026 – May 2026 | <a href="https://github.com/Oyhs-co/Intelligent-IT-incident-prioritization-system">GitHub repository</a></span>
    </p>
    <p class="tech">Stack: Flutter, Dart, Riverpod, go_router, Material Design 3, REST API (FastAPI/JWT), Git</p>
    <ul>
      <li>Designed and built the cross-platform Flutter app across <strong>5 modules (<code>features/</code>)</strong> for <strong>4 roles</strong> (client, analyst, technician, admin), integrated with a FastAPI REST API and JWT under Clean Code.</li>
      <li>Implemented role-based routing with <code>go_router</code>, Riverpod state management, and unit/widget tests via Git/GitHub.</li>
    </ul>
  </div>

  <div class="item">
    <p class="row-head"><span class="title">GyR Barber — Full-Stack Booking and Schedule Platform</span> — <span class="meta">In progress</span></p>
    <p class="tech">Stack: React 18, TypeScript, Tailwind CSS, TanStack Query, Zod, Python, FastAPI, PostgreSQL 16, Supabase</p>
    <ul>
      <li>Built the SPA covering <strong>12 user stories (HU-01 to HU-12)</strong> on an <code>/api/v1</code> contract (MSW 2) for sub-3-minute bookings and an administrative dashboard.</li>
      <li>Structured the backend architecture with <strong>Python/FastAPI, PostgreSQL 16/Supabase, Docker Compose</strong>, and payment webhooks (Wompi, Nequi, PSE).</li>
    </ul>
  </div>

  <h2>EXPERIENCE AND LEADERSHIP</h2>
  <div class="item">
    <p class="row-head"><span class="title">Mentor — TEPAYA Program</span> — <span class="meta">Universidad Tecnológica de Bolívar | Jan 2026 – Present · On-site</span></p>
    <ul>
      <li>Support <strong>~25 assigned first-semester students</strong> (plus ongoing ad-hoc support) with university onboarding, academic workflows, and institutional tools.</li>
    </ul>
  </div>

  <h2>TECHNICAL SKILLS</h2>
  <ul class="skills-list">
    <li><strong>Languages:</strong> Python, SQL, TypeScript, JavaScript, Dart</li>
    <li><strong>Backend, Data &amp; AI:</strong> REST APIs, FastAPI, Node.js, PostgreSQL, Supabase, quantized SLMs (GGUF, Ollama), Hugging Face, JSON Schemas, Data Analysis &amp; Data Science</li>
    <li><strong>Frontend:</strong> React 18, Flutter, Vite, Tailwind CSS, TanStack Query, Zod, HTML5, CSS3</li>
    <li><strong>Tools &amp; Quality:</strong> Git, GitHub, Docker, Docker Compose, Playwright, unit/widget testing, Linux (CLI)</li>
    <li><strong>Spoken languages:</strong> Spanish (native), English (B1)</li>
  </ul>

  <h2>CERTIFICATIONS</h2>
  <ul class="cert-list">
    <li><strong>GCI World April 2026: Fundamental Theories and Implementations of Data Science</strong> — Matsuo-Iwasawa Lab, UTokyo (Aug 2026)</li>
    <li><strong>Supabase: Backend as a Service (BaaS) from Scratch</strong> — Udemy (Jun 2026 · 6 h)</li>
    <li><strong>AI Literacy</strong> — IBM SkillsBuild (Mar 2026)</li>
    <li><strong>Intermediate Data Analysis</strong> (Dec 2025 · 159 h) &amp; <strong>Intermediate Programming</strong> (Jun 2025 · 159 h) — MinTIC / UTB</li>
  </ul>
"""


def cv_html(language: str) -> str:
    body = CV_BODY_EN if language == "en" else CV_BODY_ES
    extra = "\nbody { font-size: 9pt; }\n" if language == "en" else ""
    return (
        f'<!DOCTYPE html><html lang="{language}"><head><meta charset="UTF-8">'
        f"<style>{CV_CSS}{extra}</style></head><body>{body}</body></html>"
    )


def build_pdf(output_path: Path, language: str = "es") -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    story = pymupdf.Story(html=cv_html(language))
    mediabox = pymupdf.paper_rect("letter")
    margin = 31  # ~0.43 in
    where = mediabox + (margin, margin, -margin, -margin)

    # Preserve the HTML's real mailto/HTTPS links as PDF annotations.
    document = story.write_with_links(lambda _number, _filled: (mediabox, where, None))
    if len(document) != 1:
        raise ValueError(f"El contenido requiere {len(document)} paginas; se esperaba una.")
    document.set_language(language)
    document.set_metadata({
        "title": "Jesús David Velásquez Mercado - " + ("Resume" if language == "en" else "CV"),
        "author": "Jesús David Velásquez Mercado",
        "subject": "Software Engineering Resume" if language == "en" else "Hoja de vida - Desarrollo de Software",
    })
    document.save(str(output_path), garbage=4, deflate=True)
    document.close()
    print(f"PDF generado: {output_path} (1 pagina, {language})")


def main() -> None:
    parser = argparse.ArgumentParser(description="Genera el CV ATS en PDF de 1 pagina.")
    parser.add_argument("--lang", choices=["es", "en"], default="es", help="Idioma del CV (es por defecto).")
    parser.add_argument("--out", type=Path, help="Ruta de salida; por defecto se elige segun el idioma.")
    args = parser.parse_args()
    output = args.out or (DEFAULT_OUT_EN if args.lang == "en" else DEFAULT_OUT)
    build_pdf(output, args.lang)


if __name__ == "__main__":
    main()
