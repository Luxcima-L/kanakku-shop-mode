#!/usr/bin/env python3
"""Kanakku receiver: accepts the mic's TCP stream and saves WAV clips.

Stream format: raw 16 kHz, 16-bit little-endian mono PCM.
Run:  python3 receiver.py            (listens on port 5005)
Clips go to ./clips/, one file per CLIP_SECONDS. A live loudness bar shows
the mic is hearing you.
"""
import argparse
import datetime as dt
import math
import os
import socket
import struct
import wave

RATE = 16000
SAMPLE_BYTES = 2


def local_ip() -> str:
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def rms(chunk: bytes) -> float:
    n = len(chunk) // SAMPLE_BYTES
    if n == 0:
        return 0.0
    samples = struct.unpack(f"<{n}h", chunk[: n * SAMPLE_BYTES])
    return math.sqrt(sum(s * s for s in samples) / n)


class ClipWriter:
    def __init__(self, outdir: str, clip_seconds: int):
        self.outdir = outdir
        self.max_bytes = clip_seconds * RATE * SAMPLE_BYTES
        self.wav = None
        self.written = 0
        os.makedirs(outdir, exist_ok=True)

    def write(self, data: bytes):
        while data:
            if self.wav is None:
                name = dt.datetime.now().strftime("%Y%m%d-%H%M%S") + ".wav"
                self.path = os.path.join(self.outdir, name)
                self.wav = wave.open(self.path, "wb")
                self.wav.setnchannels(1)
                self.wav.setsampwidth(SAMPLE_BYTES)
                self.wav.setframerate(RATE)
                self.written = 0
            room = self.max_bytes - self.written
            part, data = data[:room], data[room:]
            self.wav.writeframes(part)
            self.written += len(part)
            if self.written >= self.max_bytes:
                self.close()

    def close(self):
        if self.wav is not None:
            self.wav.close()
            print(f"\nsaved {self.path}")
            self.wav = None


def serve(port: int, outdir: str, clip_seconds: int):
    srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.bind(("0.0.0.0", port))
    srv.listen(1)
    print(f"Listening on {local_ip()}:{port}  (put this IP in the sketch's RECEIVER_IP)")
    while True:
        conn, addr = srv.accept()
        print(f"mic connected from {addr[0]}")
        writer = ClipWriter(outdir, clip_seconds)
        pending = b""
        received = 0
        try:
            while True:
                data = conn.recv(4096)
                if not data:
                    break
                received += len(data)
                writer.write(data)
                pending += data
                if len(pending) >= RATE * SAMPLE_BYTES // 10:  # every ~100 ms
                    level = rms(pending)
                    bar = "#" * min(50, int(level / 300))
                    secs = received / (RATE * SAMPLE_BYTES)
                    print(f"\rconnected {secs:7.1f}s total  loudness {level:6.0f} {bar:<50}", end="", flush=True)
                    pending = b""
        finally:
            writer.close()
            conn.close()
            print("\nmic disconnected")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=5005)
    ap.add_argument("--out", default=os.path.join(os.path.dirname(__file__), "clips"))
    ap.add_argument("--clip-seconds", type=int, default=30)
    a = ap.parse_args()
    try:
        serve(a.port, a.out, a.clip_seconds)
    except KeyboardInterrupt:
        print("\nstopped")
