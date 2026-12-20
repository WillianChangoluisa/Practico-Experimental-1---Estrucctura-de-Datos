import json
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT_DIR = Path(__file__).resolve().parent
DATA_DIR = ROOT_DIR / ".agenda-data"
DATA_FILE = DATA_DIR / "contacts.json"
MAX_REQUEST_SIZE = 1_000_000
CATEGORIES = {"Familia", "Trabajo", "Favoritos", "Desconocidos", "EMERGENCIA"}
SAVE_LOCK = threading.Lock()


def is_valid_matrix(matrix):
    if not isinstance(matrix, list):
        return False

    identifiers = set()
    for row in matrix:
        if (
            not isinstance(row, list)
            or len(row) != 7
            or not isinstance(row[0], str)
            or not isinstance(row[1], str)
            or not isinstance(row[2], str)
            or not isinstance(row[3], str)
            or not isinstance(row[4], str)
            or row[4] not in CATEGORIES
            or type(row[5]) is not int
            or not isinstance(row[6], bool)
            or row[0] in identifiers
        ):
            return False
        identifiers.add(row[0])
    return True


class AgendaHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = unquote(urlsplit(self.path).path)
        if path == "/api/contacts":
            try:
                initialized = DATA_FILE.exists()
                matrix = json.loads(DATA_FILE.read_text(encoding="utf-8")) if initialized else []
            except OSError:
                self.send_json(500, {"error": "No se pudo leer el archivo persistente de contactos."})
                return
            except json.JSONDecodeError:
                self.send_json(500, {"error": "El archivo persistente de contactos no contiene JSON válido."})
                return
            if not is_valid_matrix(matrix):
                self.send_json(500, {"error": "El archivo persistente de contactos tiene un formato inválido."})
                return
            self.send_json(200, {"initialized": initialized, "contacts": matrix})
            return
        if path.startswith("/.agenda-data"):
            self.send_error(404)
            return
        super().do_GET()

    def do_PUT(self):
        if unquote(urlsplit(self.path).path) != "/api/contacts":
            self.send_error(404)
            return

        try:
            content_length = int(self.headers.get("Content-Length", ""))
        except ValueError:
            self.send_json(400, {"error": "Falta el tamaño del contenido."})
            return
        if content_length < 0 or content_length > MAX_REQUEST_SIZE:
            self.send_json(413, {"error": "El archivo de contactos supera el tamaño permitido."})
            return

        try:
            matrix = json.loads(self.rfile.read(content_length).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self.send_json(400, {"error": "El contenido de contactos no es JSON válido."})
            return
        if not is_valid_matrix(matrix):
            self.send_json(400, {"error": "La matriz de contactos tiene un formato inválido."})
            return

        try:
            with SAVE_LOCK:
                DATA_DIR.mkdir(parents=True, exist_ok=True)
                temporary_file = DATA_FILE.with_suffix(".tmp")
                temporary_file.write_text(
                    json.dumps(matrix, ensure_ascii=False, indent=2),
                    encoding="utf-8",
                )
                temporary_file.replace(DATA_FILE)
        except OSError:
            self.send_json(500, {"error": "No se pudieron guardar los contactos en el disco."})
            return
        self.send_json(200, {"saved": len(matrix)})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8765"))
    server = ThreadingHTTPServer(("127.0.0.1", port), AgendaHandler)
    print(f"Agenda disponible en http://127.0.0.1:{port}/")
    try:
        server.serve_forever()
    finally:
        server.server_close()
