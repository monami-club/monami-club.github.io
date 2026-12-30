#!/usr/bin/env python3
"""Baut die 3D-Bühne der App: assets/vendor/buehne.js. Mit 'bilder' werden zusätzlich die Standbilder assets/img/d/*.webp neu gerechnet.
Einmalig: npm i three gsap esbuild in NODE; für Bilder: playwright, Chrome, Pillow, numpy."""
import subprocess, shutil, sys, base64, functools, threading, http.server
from pathlib import Path
H = Path(__file__).resolve().parent; ROOT = H.parent; NODE = Path('/tmp/v')
for f in ('buehne.js', 'dinge.js'): shutil.copy(H/f, NODE/f)
shutil.copy(ROOT/'website-src/modelle.js', NODE/'modelle.js')
subprocess.run(['npx','esbuild','buehne.js','--bundle','--minify','--format=esm','--target=es2020','--legal-comments=eof',f'--outfile={ROOT}/assets/vendor/buehne.js','--log-level=warning'], cwd=NODE, check=True)
print('buehne.js', (ROOT/'assets/vendor/buehne.js').stat().st_size // 1024, 'KB')
if 'bilder' in sys.argv:
    import numpy as np; from PIL import Image; from playwright.sync_api import sync_playwright
    PX = 960; S = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT)); S.log_message = lambda *a: None
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 8199), S); threading.Thread(target=srv.serve_forever, daemon=True).start()
    out = ROOT/'assets/img/d'; out.mkdir(exist_ok=True); nur = [a for a in sys.argv[2:]]
    OPT = {'handy': dict(dreh=-.45), 'wein': dict(k=.9), 'whisky': dict(k=.86), 'shots': dict(k=.88), 'tee': dict(k=.9), 'soft': dict(k=.94), 'limo': dict(k=.93), 'saft': dict(k=.95), 'alkoholfrei': dict(k=.95), 'skyline': dict(dreh=0, kipp=0), 'turm': dict(dreh=-.35, kipp=.05), 'stern': dict(dreh=-.35, kipp=.05), 'ticket': dict(dreh=-.3, kipp=.1), 'prost': dict(dreh=.1), 'abend': dict(dreh=.05), 'kaffee': dict(kipp=.42, dreh=-.2), 'kuchen': dict(kipp=.34), 'toast': dict(kipp=.36, dreh=.35), 'snacks': dict(kipp=.36), 'geschenk': dict(kipp=.3, dreh=.6, k=.9), 'kohle': dict(kipp=.3), 'ball': dict(dreh=.3)}
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        g = b.new_page(); g.on('pageerror', lambda e: print('FEHLER', e)); g.goto('http://127.0.0.1:8199/datenschutz.html')
        arten = g.evaluate("import('/assets/vendor/buehne.js').then(m => { window.B = m; return m.arten; })")
        for a in arten:
            if a == 'sterne' or (nur and a not in nur): continue
            d = g.evaluate("([a, px, o]) => B.standbild(a, px, o)", [a, PX, OPT.get(a, {})])
            x = np.frombuffer(base64.b64decode(d), np.uint8).reshape(PX, PX, 4)[::-1].astype(np.float32) / 255
            rgb, al = x[..., :3], x[..., 3]                      # Farben sind vormultipliziert, Glas hat Licht ohne Deckung
            A = np.clip(np.maximum(al, rgb.max(-1)), 0, 1); C = np.where(A[..., None] > .003, rgb / np.maximum(A, .003)[..., None], 0)
            im = Image.fromarray((np.dstack([np.clip(C, 0, 1), A]) * 255 + .5).astype(np.uint8), 'RGBA')
            if a == 'skyline': im = im.crop((0, 270, PX, 690)); im.save(out/f'{a}.webp', quality=82, method=6); continue
            im.convert('RGBa').resize((420, 420), Image.LANCZOS).convert('RGBA').save(out/f'{a}.webp', quality=84, method=6)
        b.close()
    print(len(list(out.glob('*.webp'))), 'Bilder', sum(f.stat().st_size for f in out.glob('*.webp')) // 1024, 'KB')
