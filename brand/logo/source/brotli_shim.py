"""Shim: descomprime Brotli con el zlib de Node (sin instalar paquetes)."""
import subprocess
def decompress(data):
    js = "let c=[];process.stdin.on('data',d=>c.push(d)).on('end',()=>process.stdout.write(require('zlib').brotliDecompressSync(Buffer.concat(c))))"
    return subprocess.run(["node", "-e", js], input=data, capture_output=True, check=True).stdout
