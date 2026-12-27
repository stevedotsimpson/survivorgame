#!/usr/bin/env python3
"""Optional local-only spectator relay; Python 3 standard library, no dependencies."""
import argparse, base64, binascii, hashlib, hmac, json, secrets, threading, time
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
from mimetypes import guess_type

ROOT=Path(__file__).resolve().parent
TOKEN=secrets.token_urlsafe(24)
LOCK=threading.Lock()
PUBLIC={"title":"Tribal Vote","message":"Waiting for the host"}
# The relay stores only a deliberately revealed image. Never serve a private
# upload, keep it on disk, or include image bytes in every viewer poll.
PUBLIC_IMAGE=None
IMAGE_LIMIT=1200000

FILES={"index.html","app.js","styles.css","manifest.json","service-worker.js","icon-192.png","icon-512.png","spectator.html","spectator.js","spectator.css"}
# Extra server-side schema projection. Only public fields can be retained.
def clean(data):
    if not isinstance(data,dict): raise ValueError("snapshot")
    def txt(v): return str(v)[:4000] if isinstance(v,(str,int,float,bool)) else ""
    def arr(v): return v[:100] if isinstance(v,list) else []
    result={k:txt(data[k]) for k in ("title","phase","message","hero","layout") if k in data}
    for k in ("active","jury"):
        if isinstance(data.get(k),int): result[k]=data[k]
    result["detail"]=[txt(x) for x in arr(data.get("detail"))]
    result["roster"]=[{"name":txt(x.get("name")),"members":[txt(y) for y in arr(x.get("members"))]} for x in arr(data.get("roster")) if isinstance(x,dict)]
    result["scores"]=[{"name":txt(x.get("name")),"score":txt(x.get("score"))} for x in arr(data.get("scores")) if isinstance(x,dict)]
    result["tiles"]=[{"label":txt(x.get("label")),"text":txt(x.get("text")),"tone":txt(x.get("tone")) if x.get("tone") in ("0","1","2","3","back") else "", "lines":[txt(y) for y in arr(x.get("lines"))]} for x in arr(data.get("tiles")) if isinstance(x,dict)]
    t=data.get("timer")
    result["timer"]={"deadline":t.get("deadline") if isinstance(t.get("deadline"),(int,float)) else None,"remaining":t.get("remaining") if isinstance(t.get("remaining"),(int,float)) else 0} if isinstance(t,dict) else None
    return result

def reveal_image(data, snapshot):
    if snapshot.get("layout")!="eagle-answer":
        return None
    if snapshot.get("title")!="Eagle Eye":
        raise ValueError("invalid answer reveal")
    value=data.get("answerImage")
    if not isinstance(value,str) or len(value)>1600032:
        raise ValueError("invalid answer image")
    prefix, sep, encoded=value.partition(",")
    mime={"data:image/png;base64":"image/png","data:image/jpeg;base64":"image/jpeg"}.get(prefix)
    if not sep or not mime:
        raise ValueError("invalid image type")
    try:
        raw=base64.b64decode(encoded,validate=True)
    except (ValueError,binascii.Error):
        raise ValueError("invalid answer image")
    if not raw or len(raw)>IMAGE_LIMIT:
        raise ValueError("invalid image size")
    if mime=="image/png" and not raw.startswith(b"\x89PNG\r\n\x1a\n"):
        raise ValueError("invalid PNG")
    if mime=="image/jpeg" and not raw.startswith(b"\xff\xd8\xff"):
        raise ValueError("invalid JPEG")
    digest=hashlib.sha256(raw).hexdigest()
    snapshot["answerImage"]="./api/eagle-answer?v="+digest
    return (digest,mime,raw)

class Handler(BaseHTTPRequestHandler):
    def log_message(self,fmt,*args): pass # don't log the host token in URL
    def send(self,code,body,mime="application/json"):
        self.send_response(code);self.send_header("Content-Type",mime);self.send_header("Cache-Control","no-store");self.send_header("Content-Length",str(len(body)));self.send_header("X-Content-Type-Options","nosniff");self.end_headers();self.wfile.write(body)
    def do_GET(self):
        path=urlsplit(self.path).path
        if path=="/api/public":
            with LOCK: body=json.dumps(PUBLIC,ensure_ascii=False).encode()
            return self.send(200,body)
        if path=="/api/eagle-answer":
            requested=parse_qs(urlsplit(self.path).query).get("v",[""])[0]
            with LOCK: image=PUBLIC_IMAGE
            if image is None or requested!=image[0]:
                return self.send(404,b'{"error":"not found"}')
            return self.send(200,image[2],image[1])
        file=path.lstrip("/") or "index.html"
        if file not in FILES:return self.send(404,b'{"error":"not found"}')
        return self.send(200,(ROOT/file).read_bytes(),guess_type(file)[0] or "application/octet-stream")
    def do_POST(self):
        global PUBLIC,PUBLIC_IMAGE
        if self.path!="/api/public" or not hmac.compare_digest(self.headers.get("X-Host-Token",""),TOKEN):return self.send(403,b'{"error":"forbidden"}')
        try:
            n=int(self.headers.get("Content-Length","0"))
            if n<1 or n>1800000:raise ValueError()
            data=json.loads(self.rfile.read(n))
            snapshot=clean(data)
            if n>100000 and snapshot.get("layout")!="eagle-answer":raise ValueError()
            image=reveal_image(data,snapshot)
        except (ValueError,TypeError,UnicodeError):return self.send(400,b'{"error":"invalid snapshot"}')
        snapshot["updatedAt"]=int(time.time()*1000)
        with LOCK: PUBLIC=snapshot;PUBLIC_IMAGE=image
        return self.send(200,b'{"ok":true}')

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--bind",default="0.0.0.0");p.add_argument("--port",type=int,default=8765);a=p.parse_args()
    print(f"Host tablet: http://SERVER-IP:{a.port}/?host={TOKEN}\nSpectator: http://SERVER-IP:{a.port}/spectator.html\nHome LAN only. Do not forward this port to the internet.",flush=True)
    ThreadingHTTPServer((a.bind,a.port),Handler).serve_forever()
