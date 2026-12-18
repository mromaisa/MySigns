"""Stands in for Supabase Auth and Storage during integration tests. Never use outside tests."""
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
USERS = {"tok-parent": {"id": "11111111-1111-1111-1111-111111111111", "email": "parent@test.dev"},
         "tok-teacher": {"id": "22222222-2222-2222-2222-222222222222", "email": "teacher@test.dev"}}
class H(BaseHTTPRequestHandler):
    def send(self, code, body=b"{}"):
        self.send_response(code); self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        u = USERS.get(self.headers.get("Authorization", "").removeprefix("Bearer "))
        self.send(200, json.dumps(u).encode()) if u and self.path == "/auth/v1/user" else self.send(401)
    def do_POST(self):
        self.rfile.read(int(self.headers.get("Content-Length") or 0))
        self.send(200, b'{"signedURL": "/object/sign/sign-videos/x?token=t"}' if "/object/sign/" in self.path else b"{}")
    def do_DELETE(self): self.send(200)
    def log_message(self, *a): pass
ThreadingHTTPServer(("127.0.0.1", 9999), H).serve_forever()
