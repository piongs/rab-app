# -*- coding: utf-8 -*-
import json
from http.server import BaseHTTPRequestHandler
from _master_data import MASTER_DATA, SATUAN_LIST


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        payload = {
            "items": MASTER_DATA,
            "satuan_list": SATUAN_LIST,
        }
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")

        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "public, max-age=3600")
        self.end_headers()
        self.wfile.write(body)
