"""Kit «ADN play»: letras de Archivo (900 / ancho 112) convertidas a trazos; la D lleva el play como contraforma."""
import os, sys, math
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.boundsPen import BoundsPen

FONT = os.path.join(os.path.dirname(__file__), "archivo-900-112.ttf")
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)

ORANGE, INK, PAPER = "#FF5A00", "#070707", "#F7F4EE"
font = TTFont(FONT)
gs, cmap = font.getGlyphSet(), font.getBestCmap()
CAP = 688            # altura de mayúscula en unidades de la fuente
TRACK = -40          # -0.04em, igual que los titulares del sitio
SPACE = 250

def n(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s

def contours(ch):
    rp = RecordingPen(); gs[cmap[ord(ch)]].draw(rp)
    out, cur = [], []
    for op, args in rp.value:
        cur.append((op, args))
        if op in ("closePath", "endPath"):
            out.append(cur); cur = []
    return out

def area(c):
    pts = [a[-1] for op, a in c if a]
    return sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(pts, pts[1:] + pts[:1])) / 2

def bbox(c):
    pts = [p for op, a in c for p in a]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)

def to_d(c, s, ox, oy):
    """Contorno de la fuente (y hacia arriba) -> path SVG (y hacia abajo), escala s, origen (ox, oy) = esquina sup. izq. de la mayúscula."""
    X = lambda x: ox + x * s
    Y = lambda y: oy + (CAP - y) * s
    d = []
    for op, a in c:
        if op == "moveTo":   d.append(f"M{n(X(a[0][0]))} {n(Y(a[0][1]))}")
        elif op == "lineTo": d.append(f"L{n(X(a[0][0]))} {n(Y(a[0][1]))}")
        elif op == "qCurveTo":
            # descomponer la secuencia TrueType en cuadráticas simples
            pts = list(a)
            if pts[-1] is None:
                pts = pts[:-1]
            on = pts[-1]; offs = pts[:-1]
            for i, p in enumerate(offs):
                end = on if i == len(offs) - 1 else ((p[0] + offs[i + 1][0]) / 2, (p[1] + offs[i + 1][1]) / 2)
                d.append(f"Q{n(X(p[0]))} {n(Y(p[1]))} {n(X(end[0]))} {n(Y(end[1]))}")
        elif op == "curveTo":
            (x1, y1), (x2, y2), (x3, y3) = a
            d.append(f"C{n(X(x1))} {n(Y(y1))} {n(X(x2))} {n(Y(y2))} {n(X(x3))} {n(Y(y3))}")
        elif op == "closePath": d.append("Z")
    return "".join(d)

# ---- D con play: contorno exterior de la D + triángulo equilátero como contraforma ----
dc = contours("D")
outer = max(dc, key=lambda c: abs(area(c)))
inner = min(dc, key=lambda c: abs(area(c)))
ix0, iy0, ix1, iy1 = bbox(inner)
ox0, oy0, ox1, oy1 = bbox(outer)
stem = ix0 - ox0                          # grosor del asta
# El play es más alto que el hueco original: se come parte del arco para leerse a 16-32 px.
tri_h = 384                               # más alto que el hueco original (352): se lee mejor a tamaño pequeño
tri_w = tri_h * math.sqrt(3) / 2
tri_x0 = ix0 - stem * 0.06                # asta izquierda casi intacta
tri_cy = CAP / 2
TRI = [(tri_x0, tri_cy + tri_h / 2), (tri_x0, tri_cy - tri_h / 2), (tri_x0 + tri_w, tri_cy)]
right_wall = ox1 - (tri_x0 + tri_w)
print(f"D: asta {stem:.0f}, hueco {ix1-ix0:.0f}x{iy1-iy0:.0f}, play {tri_w:.0f}x{tri_h:.0f}, pared derecha {right_wall:.0f}")

def tri_d(s, ox, oy, pts=TRI):
    return "M" + "L".join(f"{n(ox + x * s)} {n(oy + (CAP - y) * s)}" for x, y in pts) + "Z"

def glyph(ch):
    return gs[cmap[ord(ch)]]

def word(text, s, ox, oy, play_separate=False):
    """Devuelve (path de letras, path del play, ancho). Con play_separate el triángulo va aparte (para colorearlo)."""
    x, d, p = 0.0, [], []
    for i, ch in enumerate(text):
        if ch == " ":
            x += SPACE; continue
        if ch == "D":
            d.append(to_d(outer, s, ox + x * s, oy))
            (p if play_separate else d).append(tri_d(s, ox + x * s, oy))
        else:
            for c in contours(ch):
                d.append(to_d(c, s, ox + x * s, oy))
        adv = glyph(ch).width
        x += adv + (TRACK if i < len(text) - 1 else 0)
    # quitar el espacio lateral derecho de la última letra para medir el ancho visual
    last = glyph(text[-1]); bp = BoundsPen(gs); last.draw(bp)
    width = (x - last.width + bp.bounds[2])
    first = glyph(text[0]); bp = BoundsPen(gs); first.draw(bp)
    return "".join(d), "".join(p), width, bp.bounds[0]

def svg(body, w, h, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n(w)} {n(h)}" role="img" aria-label="{title}">'
            f"<title>{title}</title>{body}</svg>\n")

def save(name, s):
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as fh:
        fh.write(s)

CIRCLE = "M128 8A120 120 0 1 1 128 248A120 120 0 1 1 128 8Z"

# ---- Símbolo: círculo con ADN calado ----
_, _, wu, lsb = word("ADN", 1, 0, 0)
target_w = 200
s = target_w / (wu - lsb)
cap_px = CAP * s
ox = 128 - target_w / 2 - lsb * s
oy = 128 - cap_px / 2 - 1.5      # centro óptico: un pelo arriba del centro geométrico
letters, _, _, _ = word("ADN", s, ox, oy)
for col, suf in [(ORANGE, ""), (INK, "-black"), (PAPER, "-paper")]:
    save(f"adn-symbol{suf}.svg", svg(f'<path fill="{col}" fill-rule="evenodd" d="{CIRCLE}{letters}"/>', 256, 256, "ADN Music"))
print(f"símbolo: mayúscula {cap_px:.1f}px de 256")

# ---- Símbolo pequeño (≤ 32 px): solo la D con play ----
bpD = BoundsPen(gs); glyph("D").draw(bpD)
dw = bpD.bounds[2] - bpD.bounds[0]
s2 = 132 / CAP
ox2 = 128 - (dw * s2) / 2 - bpD.bounds[0] * s2 + 4   # +4: el play pesa a la derecha, se compensa
oy2 = 128 - 66 - 1.5
small = to_d(outer, s2, ox2, oy2) + tri_d(s2, ox2, oy2)
for col, suf in [(ORANGE, ""), (INK, "-black"), (PAPER, "-paper")]:
    save(f"adn-symbol-small{suf}.svg", svg(f'<path fill="{col}" fill-rule="evenodd" d="{CIRCLE}{small}"/>', 256, 256, "ADN Music"))

# ---- Wordmark horizontal: ADN MUSIC (altura 256, mayúscula 128) ----
H, capH = 256, 128
s3 = capH / CAP
_, _, ww, lsb3 = word("ADN MUSIC", 1, 0, 0)
pad = 64
W = math.ceil((ww - lsb3) * s3 + pad * 2)
ox3, oy3 = pad - lsb3 * s3, (H - capH) / 2
lt, pl, _, _ = word("ADN MUSIC", s3, ox3, oy3, play_separate=True)
one, _, _, _ = word("ADN MUSIC", s3, ox3, oy3)
save("adn-wordmark-black.svg", svg(f'<path fill="{INK}" fill-rule="evenodd" d="{one}"/>', W, H, "ADN Music"))
save("adn-wordmark-paper.svg", svg(f'<path fill="{PAPER}" fill-rule="evenodd" d="{one}"/>', W, H, "ADN Music"))
save("adn-wordmark-orange.svg", svg(f'<path fill="{ORANGE}" fill-rule="evenodd" d="{one}"/>', W, H, "ADN Music"))
# dos colores: letras + play naranja (el play rellena el hueco)
save("adn-wordmark-on-dark.svg", svg(f'<path fill="{PAPER}" fill-rule="evenodd" d="{one}"/><path fill="{ORANGE}" d="{pl}"/>', W, H, "ADN Music"))
save("adn-wordmark-on-light.svg", svg(f'<path fill="{INK}" fill-rule="evenodd" d="{one}"/><path fill="{ORANGE}" d="{pl}"/>', W, H, "ADN Music"))

# ---- Apilado: ADN grande / MUSIC al mismo ancho ----
_, _, wa, la = word("ADN", 1, 0, 0)
_, _, wm, lm = word("MUSIC", 1, 0, 0)
Wst = 512
sa = (Wst - 2 * pad) / (wa - la)
sm = (Wst - 2 * pad) / (wm - lm)
gap = CAP * sa * 0.16
top = pad
la_d, la_p, _, _ = word("ADN", sa, pad - la * sa, top, play_separate=True)
lb_d, _, _, _ = word("MUSIC", sm, pad - lm * sm, top + CAP * sa + gap)
Hst = math.ceil(top + CAP * sa + gap + CAP * sm + pad)
la_one, _, _, _ = word("ADN", sa, pad - la * sa, top)
for col, suf in [(INK, "-black"), (PAPER, "-paper"), (ORANGE, "-orange")]:
    save(f"adn-stacked{suf}.svg", svg(f'<path fill="{col}" fill-rule="evenodd" d="{la_one}{lb_d}"/>', Wst, Hst, "ADN Music"))
save("adn-stacked-on-dark.svg", svg(f'<path fill="{PAPER}" fill-rule="evenodd" d="{la_one}{lb_d}"/><path fill="{ORANGE}" d="{la_p}"/>', Wst, Hst, "ADN Music"))
print("ok", OUT)

# ---- Ícono de app: baldosa naranja a sangre con ADN en papel (zona segura de maskable = círculo del 80 %) ----
tw = 150
st = tw / (wu - lsb)
oxt = 128 - tw / 2 - lsb * st
oyt = 128 - CAP * st / 2 - 1.5
tl, _, _, _ = word("ADN", st, oxt, oyt)
save("adn-app-icon.svg", svg(f'<rect width="256" height="256" fill="{ORANGE}"/><path fill="{PAPER}" d="{tl}"/>'
                             .replace(f'fill="{PAPER}" d=', f'fill="{PAPER}" fill-rule="evenodd" d='), 256, 256, "ADN Music"))

# ---- Trazos para el componente React (wordmark ajustado, sin márgenes) ----
import json
_, _, ww2, l2 = word("ADN MUSIC", 1, 0, 0)
s5 = 100 / CAP                      # mayúscula = 100 unidades
wl, wp, _, _ = word("ADN MUSIC", s5, -l2 * s5, 0, play_separate=True)
wone, _, _, _ = word("ADN MUSIC", s5, -l2 * s5, 0)
ts = (
    "// Generado desde brand/logo (Archivo 900, ancho 112). No editar a mano.\n"
    f"export const SYMBOL_PATH = {json.dumps(CIRCLE + letters)};\n"
    f"export const WORDMARK_PATH = {json.dumps(wone)};\n"
    f"export const WORDMARK_PLAY_PATH = {json.dumps(wp)};\n"
    f"export const WORDMARK_VIEWBOX = \"0 0 {math.ceil((ww2 - l2) * s5)} 100\";\n"
)
with open(os.path.join(OUT, "brand-paths.ts"), "w", encoding="utf-8") as fh:
    fh.write(ts)
