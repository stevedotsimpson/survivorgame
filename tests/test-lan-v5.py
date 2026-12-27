import subprocess, json, re, time, base64, hashlib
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
    assert req("/api/public",{"title":"Hidden Match","message":"Test","hiddenKey":["A"],"hostPin":"2468","ballots":{"player":["target"]},"layout":"hidden","tiles":[{"label":"1","text":"?","tone":"back","hiddenKey":"A"}],"scores":[{"name":"Tribe 1","score":2,"allocations":[8]}]},token)[0]==200
    data=json.loads(req("/api/public")[1])
    assert data["title"]=="Hidden Match" and data["scores"][0]["score"]=="2" and "hiddenKey" not in data and "hostPin" not in data and "allocations" not in data["scores"][0]
    assert data["layout"]=="hidden" and data["tiles"][0]["tone"]=="back" and "hiddenKey" not in data["tiles"][0] and "ballots" not in data
    assert req("/api/public",{"title":"The Mastermind","layout":"award","hero":"Player 1","detail":["8"],"ballots":{"Player 1":["Player 2"]}},token)[0]==200
    data=json.loads(req("/api/public")[1]);assert data["layout"]=="award" and data["hero"]=="Player 1" and "ballots" not in data
    # Test the authorized image path with a tiny generic PNG, not the actual game key.
    encoded="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII="
    raw=base64.b64decode(encoded)
    image="data:image/png;base64,"+encoded
    path="/api/eagle-answer?v="+hashlib.sha256(raw).hexdigest()
    assert req(path)[0]==404
    assert req("/api/public",{"title":"Eagle Eye","answerImage":image},token)[0]==200
    assert "answerImage" not in json.loads(req("/api/public")[1])
    assert req(path)[0]==404
    reveal={"title":"Eagle Eye","layout":"eagle-answer","answerImage":image}
    assert req("/api/public",reveal)[0]==403
    assert req("/api/public",{**reveal,"title":"Hidden Match"},token)[0]==400
    assert req("/api/public",{**reveal,"answerImage":"javascript:alert(1)"},token)[0]==400
    assert req(path)[0]==404
    assert req("/api/public",reveal,token)[0]==200
    data=json.loads(req("/api/public")[1])
    assert data["answerImage"]=="."+path and image not in json.dumps(data)
    assert req(path)==(200,raw)
    with urlopen(url+path) as r:
        assert r.headers["Cache-Control"]=="no-store"
        assert r.headers["Content-Type"]=="image/png"
    assert req("/api/eagle-answer?v=wrong")[0]==404
    # 1.2 MB upper bound, irrespective of encoded request length.
    import zlib, struct
    def chunk(kind,data):
        return struct.pack(">I",len(data))+kind+data+struct.pack(">I",zlib.crc32(kind+data)&0xffffffff)
    # A valid PNG with a large ancillary text chunk exercises the body limit.
    large=raw[:-12]+chunk(b"tEXt",b"test\0"+b"x"*500000)+raw[-12:]
    large_reveal={**reveal,"answerImage":"data:image/png;base64,"+base64.b64encode(large).decode()}
    assert req("/api/public",large_reveal,token)[0]==200
    large_path="/api/eagle-answer?v="+hashlib.sha256(large).hexdigest()
    assert req(large_path)==(200,large)
    assert req(path)[0]==404
    over=raw[:-12]+chunk(b"tEXt",b"test\0"+b"x"*1200000)+raw[-12:]
    assert req("/api/public",{**reveal,"answerImage":"data:image/png;base64,"+base64.b64encode(over).decode()},token)[0]==400
    assert req("/api/public",{"title":"Tribal Council"},token)[0]==200
    assert req(large_path)[0]==404 and req(path)[0]==404
    assert "answerImage" not in json.loads(req("/api/public")[1])
    print("PASS LAN relay authorization, public schema, answer reveal image route, privacy, size limit, no-cache and removal.")
finally: p.terminate();p.wait()
