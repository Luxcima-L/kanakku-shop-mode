#!/usr/bin/env python3
"""Laptop stand-in for the Kanakku app server. Same HTTP API as ../PROTOCOL.md.

  POST /api/device/audio   15 s raw PCM chunk from a device -> clips/<device-id>/<time>-<seq>.wav
  GET  /api/devices        JSON list of devices seen: name, battery, signal, last seen
  GET  /live               waveform viewer: newest chunk per device, refreshes itself
  GET  /clip/<id>          newest WAV for that device

Run:  python3 device_server.py        (port 5080, key "kanakku-dev")
"""
import json
import os
import re
import socket
import threading
import time
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(os.environ.get("PORT", "5080"))
KEY = os.environ.get("KANAKKU_DEVICE_KEY", "kanakku-dev")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "clips")
devices = {}
LIVE_PORT = 5081
live = {}  # device id -> {"buf": bytearray of the last ~10 s PCM, "pos": total bytes ever received}
live_lock = threading.Lock()
LIVE_KEEP = 16000 * 2 * 10


def live_listener():
    """UDP live tap from devices: 12-byte id + int16 PCM, 32 ms per packet."""
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    sock.bind(("0.0.0.0", LIVE_PORT))
    while True:
        pkt, _ = sock.recvfrom(2048)
        if len(pkt) <= 12:
            continue
        dev = re.sub(r"[^A-Za-z0-9-]", "", pkt[:12].decode("ascii", "ignore")) or "unknown"
        with live_lock:
            L = live.setdefault(dev, {"buf": bytearray(), "pos": 0})
            L["buf"] += pkt[12:]
            L["pos"] += len(pkt) - 12
            del L["buf"][:-LIVE_KEEP]


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"  # keep-alive, like Vercel
    timeout = 30  # drop dead device connections instead of hanging a thread forever

    def _json(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        length = int(self.headers.get("Content-Length", "0"))
        audio = self.rfile.read(length) if length else b""  # read first so keep-alive stays in sync
        if self.path != "/api/device/audio":
            return self._json(404, {"ok": False, "error": "not found"})
        if self.headers.get("X-Device-Key") != KEY:
            return self._json(401, {"ok": False, "error": "bad device key"})
        h = self.headers
        dev = re.sub(r"[^A-Za-z0-9-]", "", h.get("X-Device-Id", "unknown")) or "unknown"
        seq = int(h.get("X-Chunk-Seq", "0"))
        rate = int(h.get("X-Sample-Rate", "16000"))
        folder = os.path.join(OUT, dev)
        os.makedirs(folder, exist_ok=True)
        path = os.path.join(folder, f"{time.strftime('%H%M%S')}-{seq:05d}.wav")
        with wave.open(path, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(rate)
            w.writeframes(audio)
        devices[dev] = {
            "id": dev,
            "name": h.get("X-Device-Name"),
            "board": h.get("X-Board"),
            "fw": h.get("X-Fw"),
            "battery_pct": int(h.get("X-Battery-Pct", "-1")),
            "battery_mv": int(h.get("X-Battery-Mv", "-1")),
            "rssi": int(h.get("X-Rssi", "0")),
            "last_seq": seq,
            "dropped_bytes": int(h.get("X-Dropped-Bytes", "0")),
            "last_seen": time.time(),
            "last_clip": path,
        }
        d = devices[dev]
        print(f"{time.strftime('%H:%M:%S')} {d['name']} ({dev}) chunk {seq} {len(audio)/rate/2:.1f}s "
              f"bat {d['battery_pct']}% rssi {d['rssi']} dropped {d['dropped_bytes']}B -> {os.path.relpath(path)}",
              flush=True)
        self._json(200, {"ok": True, "seq": seq})

    def do_GET(self):
        if self.path == "/api/devices":
            now = time.time()
            out = [dict(d, online=now - d["last_seen"] < 40) for d in devices.values()]
            return self._json(200, out)
        m = re.fullmatch(r"/live/pcm/([A-Za-z0-9-]+)\?since=(\d+)", self.path)
        if m:
            with live_lock:
                L = live.get(m.group(1), {"buf": b"", "pos": 0})
                since = int(m.group(2))
                n = min(L["pos"] - since, len(L["buf"])) if since else min(len(L["buf"]), 16000)
                body = bytes(L["buf"][len(L["buf"]) - max(n, 0):]) if n > 0 else b""
                pos = L["pos"]
            self.send_response(200)
            self.send_header("Content-Type", "application/octet-stream")
            self.send_header("X-Pos", str(pos))
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            return self.wfile.write(body)
        if self.path == "/api/live":
            with live_lock:
                return self._json(200, sorted(live))
        if self.path == "/live":
            body = LIVE_HTML.encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            return self.wfile.write(body)
        m = re.fullmatch(r"/clip/([A-Za-z0-9-]+)(\?.*)?", self.path)
        if m and m.group(1) in devices:
            with open(devices[m.group(1)]["last_clip"], "rb") as f:
                body = f.read()
            self.send_response(200)
            self.send_header("Content-Type", "audio/wav")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            return self.wfile.write(body)
        self._json(404, {"ok": False, "error": "not found"})

    def log_message(self, *args):
        pass


LIVE_HTML = r"""<!doctype html><meta charset=utf-8><title>Kanakku live</title>
<style>body{font:14px system-ui;background:#111;color:#ddd;margin:20px}canvas{width:100%;background:#1b1b1b;border-radius:8px}
.dev{margin-bottom:28px}.meta{margin:6px 0;color:#9a9}button{background:#2a6;border:0;color:#fff;padding:5px 12px;border-radius:5px;cursor:pointer}
.big{font-size:22px;font-weight:600}</style>
<h2>Kanakku live audio</h2>
<div class=meta>Top: realtime (last 5 s, under 0.2 s delay). Bottom: newest 15 s chunk the server saved. Dashed line = voice level that turns green bright.</div>
<div id=root></div><script>
const ctx=new AudioContext(),seen={},rt={};
function card(id,name){let el=document.getElementById(id);if(el)return el;
  el=document.createElement('div');el.className='dev';el.id=id;
  el.innerHTML=`<b>${name} (${id})</b> <span class=big></span> <button class=listen>Listen live</button> <button class=play>Play last chunk</button><div class=meta></div>
  <canvas class=rt width=1500 height=200></canvas><div class=meta>last saved chunk</div><canvas class=chunk width=1500 height=120></canvas>`;
  document.getElementById('root').append(el);
  el.querySelector('.play').onclick=()=>{if(el.buf){ctx.resume();const s=ctx.createBufferSource();s.buffer=el.buf;s.connect(ctx.destination);s.start()}};
  el.querySelector('.listen').onclick=e=>{ctx.resume();const r=rt[id];r.listen=!r.listen;r.next=0;e.target.textContent=r.listen?'Stop listening':'Listen live'};
  return el}
async function poll(){
  const devs=await (await fetch('/api/devices')).json();const names={};
  for(const d of devs){names[d.id]=d.name;const el=card(d.id,d.name);
    el.querySelector('.meta').textContent=`${d.online?'online':'OFFLINE'} · chunk ${d.last_seq} · battery ${d.battery_pct}% · wifi ${d.rssi} dBm · dropped ${d.dropped_bytes} B`;
    if(seen[d.id]!==d.last_clip){seen[d.id]=d.last_clip;
      const ab=await (await fetch('/clip/'+d.id+'?'+Date.now())).arrayBuffer();
      el.buf=await ctx.decodeAudioData(ab);drawChunk(el.querySelector('.chunk'),el.buf.getChannelData(0))}}
  for(const id of await (await fetch('/api/live')).json()){card(id,names[id]||'device');rt[id]=rt[id]||{pos:0,data:new Float32Array(80000),last:0}}}
async function stream(){
  for(const id in rt){const r=rt[id];
    const res=await fetch(`/live/pcm/${id}?since=${r.pos}`);const pos=+res.headers.get('X-Pos');
    const b=new Int16Array(await res.arrayBuffer());r.pos=pos;
    if(b.length){r.last=Date.now();const f=Float32Array.from(b,v=>v/32768);
      r.data.copyWithin(0,f.length);r.data.set(f,r.data.length-f.length);
      if(r.listen){const ab=ctx.createBuffer(1,f.length,16000);ab.copyToChannel(f,0);const s=ctx.createBufferSource();s.buffer=ab;s.connect(ctx.destination);
        r.next=Math.max(r.next,ctx.currentTime+0.15);s.start(r.next);r.next+=ab.duration}}
    drawRt(id)}
  setTimeout(stream,60)}
function drawRt(id){const r=rt[id],el=document.getElementById(id),c=el.querySelector('.rt'),g=c.getContext('2d'),W=c.width,H=c.height,x=r.data,step=x.length/W;
  g.clearRect(0,0,W,H);const live=Date.now()-r.last<1000;
  g.strokeStyle=live?'#4af':'#555';g.beginPath();
  for(let i=0;i<W;i++){let lo=0,hi=0;for(let j=Math.floor(i*step);j<Math.floor((i+1)*step);j++){const v=x[j];if(v<lo)lo=v;if(v>hi)hi=v}
    g.moveTo(i,H/2-hi*H/2);g.lineTo(i,H/2-lo*H/2+1)}g.stroke();
  let s=0;for(let j=x.length-1600;j<x.length;j++)s+=x[j]*x[j];const rms=Math.sqrt(s/1600)*32768;
  const t=900/32768*H/2;g.setLineDash([4,4]);g.strokeStyle='#777';g.beginPath();g.moveTo(0,H/2-t);g.lineTo(W,H/2-t);g.moveTo(0,H/2+t);g.lineTo(W,H/2+t);g.stroke();g.setLineDash([]);
  const big=el.querySelector('.big');big.textContent=live?(rms>900?'🟢 voice':'· quiet')+` (level ${Math.round(rms)})`:'no live stream';big.style.color=rms>900&&live?'#3d6':'#888'}
function drawChunk(c,x){const g=c.getContext('2d'),W=c.width,H=c.height,step=Math.floor(x.length/W);g.clearRect(0,0,W,H);g.strokeStyle='#4af';g.beginPath();
  for(let i=0;i<W;i++){let lo=0,hi=0;for(let j=i*step;j<(i+1)*step;j++){const v=x[j];if(v<lo)lo=v;if(v>hi)hi=v}g.moveTo(i,H/2-hi*H/2);g.lineTo(i,H/2-lo*H/2+1)}g.stroke()}
poll();setInterval(poll,2000);stream();
</script>"""


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


if __name__ == "__main__":
    print(f"Kanakku device server on http://{lan_ip()}:{PORT}/api/device/audio  (key {KEY!r})", flush=True)
    threading.Thread(target=live_listener, daemon=True).start()
    print(f"Live view: http://localhost:{PORT}/live  (UDP live tap on port {LIVE_PORT})", flush=True)
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
