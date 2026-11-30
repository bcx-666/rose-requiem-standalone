"""Loopback-only integration fixture. All model responses are local test data."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import json
ROOT=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT),**kwargs)
    def log_message(self,*args):pass
    def do_GET(self):
        if self.path == '/mock/v1/models':
            data=json.dumps({'data':[{'id':'local-integration-test','object':'model'}]}).encode()
            self.send_response(200);self.send_header('Content-Type','application/json');self.end_headers();self.wfile.write(data)
        else:super().do_GET()
    def do_POST(self):
        if self.path != '/mock/v1/chat/completions':self.send_error(404);return
        body=json.loads(self.rfile.read(int(self.headers.get('Content-Length','0'))))
        self.send_response(200)
        if body.get('stream'):
            self.send_header('Content-Type','text/event-stream');self.end_headers()
            for event in [{'choices':[{'index':0,'delta':{'role':'assistant','content':'本地联调回复：消息已收到，保存链路正常。'},'finish_reason':None}]},{'choices':[{'index':0,'delta':{},'finish_reason':'stop'}],'usage':{'prompt_tokens':12,'completion_tokens':18,'total_tokens':30}}]:
                self.wfile.write(('data: '+json.dumps(event,ensure_ascii=False)+'\n\n').encode())
            self.wfile.write(b'data: [DONE]\n\n')
        else:
            self.send_header('Content-Type','application/json');self.end_headers()
            self.wfile.write(json.dumps({'choices':[{'message':{'role':'assistant','content':'本地联调回复：消息已收到，保存链路正常。'},'finish_reason':'stop'}],'usage':{'prompt_tokens':12,'completion_tokens':18,'total_tokens':30}},ensure_ascii=False).encode())
if __name__=='__main__':ThreadingHTTPServer(('127.0.0.1',18877),Handler).serve_forever()
