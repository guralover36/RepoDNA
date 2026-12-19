"""Serve only the compiled app on loopback with the Windows Python runtime."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
import webbrowser

class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".wasm": "application/wasm"}

    def list_directory(self, path):
        self.send_error(404)

if __name__ == "__main__":
    root = Path(__file__).resolve().parent / "dist"
    with ThreadingHTTPServer(("127.0.0.1", 4391), partial(Handler, directory=root)) as server:
        url = "http://127.0.0.1:4391/"
        print("RepoDNA is running at", url, "Press Ctrl+C to stop.", flush=True)
        if "--no-browser" not in sys.argv:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
