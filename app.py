"""Kapital — lokalni interfejs, bez eksternih zavisnosti."""
import json
import engine
import sys
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from model import Inputs, NAMES, ASSETS, HISTORY, asdict, parse, simulate, matrix, thresholds, portfolio, replace

ROOT=Path(__file__).resolve().parent/'web'


def calculate(data):
    p=parse(data.get('inputs',{}))
    op=data.get('op','overview')
    if op=='overview':
        return dict(plans=[simulate(p,k,detail=True) for k in NAMES],rate=portfolio(p))
    if op=='thresholds':return thresholds(replace(p,asset=0))
    if op=='combo':return [simulate(p,k,'combo') for k in NAMES]
    return matrix(p,op)


class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass

    def send(self,body,mime='application/json',code=200):
        self.send_response(code)
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def allowed(self):
        host=f'127.0.0.1:{self.server.server_port}'
        return self.headers.get('Host')==host and self.headers.get('Origin','http://'+host)=='http://'+host

    def do_GET(self):
        if not self.allowed():return self.send_error(403)
        if self.path=='/lab-config':
            return self.send(json.dumps(dict(assets=engine.ASSETS,defaults=engine.DEFAULTS)).encode())
        if self.path=='/config':
            return self.send(json.dumps(dict(defaults=asdict(Inputs()),names=NAMES,assets=ASSETS,history=HISTORY)).encode())
        routes={'/theme.js':('theme.js','text/javascript'),'/':('lab.html','text/html'),'/lab.js':('lab.js','text/javascript'),'/housing':('index.html','text/html'),'/style.css':('style.css','text/css'),'/ui.js':('ui.js','text/javascript')}
        if self.path not in routes:return self.send_error(404)
        file,mime=routes[self.path]
        self.send((ROOT/file).read_bytes(),mime)

    def do_POST(self):
        if not self.allowed() or self.path not in ('/compute','/simulate') or self.headers.get_content_type()!='application/json':
            return self.send_error(403)
        try:
            size=int(self.headers.get('Content-Length',0))
            if not 0<size<=16384:raise ValueError('Neispravna veličina zahteva.')
            data=json.loads(self.rfile.read(size))
            if not isinstance(data,dict): raise ValueError('Neispravan zahtev.')
            result=engine.compute(data) if self.path=='/simulate' else calculate(data)
            self.send(json.dumps(result,allow_nan=False).encode())
        except (ValueError,ArithmeticError,TypeError) as exc:
            self.send(json.dumps({'error':str(exc)}).encode(),code=400)


if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),Handler) as srv:
        url=f'http://127.0.0.1:{srv.server_port}/'
        print('Kapital |',url,'| Ctrl+C za kraj',flush=True)
        if '--no-browser' not in sys.argv:webbrowser.open(url)
        try:srv.serve_forever()
        except KeyboardInterrupt:pass
