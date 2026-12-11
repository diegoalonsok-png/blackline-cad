"""Loopback-only service. TLS and public ingress belong to the dedicated Caddy proxy."""
import hmac
import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer
from agent import dispatch

class Handler(BaseHTTPRequestHandler):
    server_version = "BlacklineRank"
    sys_version = ""
    def log_message(self, *args):
        pass
    def setup(self):
        super().setup()
        self.connection.settimeout(3)
    def reply(self, status, body):
        data = json.dumps(body, allow_nan=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store, private")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)
    def do_POST(self):
        if self.path != "/rank":
            return self.reply(404, {"error": "not found"})
        token = os.environ.get("SEARCH_AGENT_TOKEN", "")
        auth = self.headers.get("Authorization", "")
        if len(token) < 32 or not hmac.compare_digest(auth.encode(), ("Bearer " + token).encode()):
            return self.reply(403, {"error": "denied"})
        try:
            n = int(self.headers.get("Content-Length", "0"))
            if not 0 < n <= 16384 or self.headers.get("Transfer-Encoding"):
                return self.reply(413, {"error": "invalid length"})
            if self.headers.get("Content-Type", "").split(";")[0] != "application/json":
                return self.reply(415, {"error": "content type"})
            payload = json.loads(self.rfile.read(n))
            return self.reply(200, dispatch(payload))
        except (ValueError, TypeError, OverflowError, OSError):
            return self.reply(400, {"error": "invalid request"})
    def do_GET(self):
        return self.reply(405, {"error": "POST required"})

if __name__ == "__main__":
    if len(os.environ.get("SEARCH_AGENT_TOKEN", "")) < 32:
        raise SystemExit("Set SEARCH_AGENT_TOKEN to a random secret of at least 32 characters")
    HTTPServer(("127.0.0.1", 8765), Handler).serve_forever()
