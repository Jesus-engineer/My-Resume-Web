"""Servidor local para revisar el sitio, con un puerto libre por worktree.

Uso (desde la raíz del repositorio):

    python scripts/serve.py            # puerto estable según la carpeta del worktree
    python scripts/serve.py 8080       # puerto concreto
    PORT=8080 python scripts/serve.py  # igual, con variable de entorno

Cada worktree calcula su puerto preferido a partir de la ruta de su carpeta,
dentro del rango 8800-8999, así que el mismo worktree suele reutilizar siempre
el mismo puerto. Si ese puerto está ocupado, prueba los siguientes hasta dar
con uno libre. El puerto elegido se muestra en un aviso grande al arrancar y en
el título de la pestaña de la terminal.
"""

from __future__ import annotations

import functools
import http.server
import os
import sys
import zlib
from pathlib import Path

HOST = "127.0.0.1"
PORT_MIN = 8800
PORT_MAX = 8999  # inclusive
ROOT = Path(__file__).resolve().parent.parent


def preferred_port() -> int:
    """Puerto estable derivado de la ruta del worktree."""
    key = str(ROOT).lower().encode("utf-8")
    span = PORT_MAX - PORT_MIN + 1
    return PORT_MIN + zlib.crc32(key) % span


def requested_port() -> int | None:
    raw = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("PORT")
    if not raw:
        return None
    try:
        port = int(raw)
    except ValueError:
        sys.exit(f"Puerto no válido: {raw!r}")
    if not 1 <= port <= 65535:
        sys.exit(f"Puerto fuera de rango: {port}")
    return port


class Server(http.server.ThreadingHTTPServer):
    # En Windows, SO_REUSEADDR deja que dos procesos abran el mismo puerto a la
    # vez; se desactiva allí para que un puerto ocupado falle de verdad.
    allow_reuse_address = sys.platform != "win32"
    daemon_threads = True


def bind_server() -> Server:
    handler = functools.partial(
        http.server.SimpleHTTPRequestHandler, directory=str(ROOT)
    )
    fixed = requested_port()
    if fixed is not None:
        try:
            return Server((HOST, fixed), handler)
        except OSError as exc:
            sys.exit(f"No se pudo usar el puerto {fixed}: {exc}")

    # Se intenta abrir el puerto directamente (en vez de comprobar y luego
    # abrir) para que dos worktrees que arrancan a la vez no elijan el mismo.
    start = preferred_port()
    span = PORT_MAX - PORT_MIN + 1
    for offset in range(span):
        port = PORT_MIN + (start - PORT_MIN + offset) % span
        try:
            return Server((HOST, port), handler)
        except OSError:
            continue
    sys.exit(f"No hay puertos libres entre {PORT_MIN} y {PORT_MAX}.")


def main() -> None:
    server = bind_server()
    port = server.server_address[1]
    base = f"http://{HOST}:{port}"

    # Título de la pestaña (secuencia OSC estándar de terminal).
    sys.stdout.write(f"\x1b]0;Servidor :{port}\x07")
    line = "=" * 52
    print(line)
    print(f"  Worktree: {ROOT.name}")
    print(f"  Puerto:   {port}")
    print(f"  Español:  {base}/")
    print(f"  Inglés:   {base}/en/")
    print("  Ctrl+C para detenerlo.")
    print(line, flush=True)

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServidor detenido.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
