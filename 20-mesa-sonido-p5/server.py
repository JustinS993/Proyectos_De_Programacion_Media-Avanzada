"""Servidor local de desarrollo para la mesa de sonido."""

from __future__ import annotations

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PROJECT_DIRECTORY = Path(__file__).resolve().parent


def main() -> None:
    parser = argparse.ArgumentParser(description="Sirve la mesa de sonido en el navegador.")
    parser.add_argument("--host", default="127.0.0.1", help="Dirección local (por defecto: 127.0.0.1).")
    parser.add_argument("--port", type=int, default=8000, help="Puerto HTTP (por defecto: 8000).")
    args = parser.parse_args()

    handler = partial(SimpleHTTPRequestHandler, directory=str(PROJECT_DIRECTORY))
    with ThreadingHTTPServer((args.host, args.port), handler) as server:
        print(f"Mesa de sonido disponible en http://{args.host}:{args.port}")
        print("Presiona Ctrl+C para detener el servidor.")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nServidor detenido.")


if __name__ == "__main__":
    main()
