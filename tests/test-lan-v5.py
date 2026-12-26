import subprocess, json, re, time
from urllib.request import Request,urlopen
from urllib.error import HTTPError,URLError
p=subprocess.Popen(["python","-u",str(__import__("pathlib").Path(__file__).resolve().parent.parent/"lan_server.py"),"--bind","127.0.0.1","--port","18766"],stdout=subprocess.PIPE,text=True)
try:
    line=p.stdout.readline(); token=re.search(r'host=(\S+)',line).group(1)
    url="http://127.0.0.1:18766"
    def req(path, data=None, token=None):
        headers={"Content-Type":"application/json"}
        if token:headers["X-Host-Token"]=token
        try:
            with urlopen(Request(url+path,data=json.dumps(data).encode() if data is not None else None,headers=headers),timeout=2) as r:return r.status,r.read()
        except HTTPError as e:return e.code,e.read()
    for _ in range(20):
        try: 
            if req("/")[0]==200: break
        except URLError: time.sleep(.05)
    assert req("/spectator.html")[0]==200
    assert req("/lan_server.py")[0]==404
    assert req("/api/public",{"title":"test"})[0]==403
    assert req("/api/public",{"title":"Hidden Match","message":"Test","hiddenKey":["A"],"hostPin":"2468","scores":[{"name":"Tribe 1","score":2,"allocations":[8]}]},token)[0]==200
    data=json.loads(req("/api/public")[1])
    assert data["title"]=="Hidden Match" and data["scores"][0]["score"]=="2" and "hiddenKey" not in data and "hostPin" not in data and "allocations" not in data["scores"][0]
    print("PASS LAN relay HTTP, read-only viewer route, authenticated publishing, public schema filtering.")
finally: p.terminate();p.wait()
