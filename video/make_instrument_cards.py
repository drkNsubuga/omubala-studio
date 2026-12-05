"""
Generates cinematic instrument context cards for the trailer.
Each card: near-black bg, instrument silhouette (drawn in code), name, description.
1920×1080. Saved to assets/instr_*.png.

These stand in for real instrument photos while real photos are not available.
The silhouettes are stylised, not photographic.
"""
from PIL import Image, ImageDraw, ImageFont
import math, os

HERE   = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "assets")
os.makedirs(ASSETS, exist_ok=True)

W, H = 1920, 1080

BG      = (5, 6, 10)
GOLD    = (255, 194, 80)
VIOLET  = (160, 130, 255)
BONE    = (230, 224, 210)
AMBER   = (220, 120, 40)
DIM     = (80, 80, 90)
GLOW    = (100, 60, 180)

def try_font(name, size):
    for p in [os.path.join(HERE,"fonts",name), name, "arialbd.ttf", "DejaVuSans-Bold.ttf"]:
        try: return ImageFont.truetype(p, size)
        except: pass
    return ImageFont.load_default()

cinzel_xl = try_font("cinzel-normal-600.ttf", 110)
cinzel_lg = try_font("cinzel-normal-600.ttf", 52)
cinzel_sm = try_font("cinzel-normal-600.ttf", 28)
fell_md   = try_font("imfell-normal-400.ttf", 42)
fell_sm   = try_font("imfell-normal-400.ttf", 32)

def radial_vignette(img):
    """Add a heavy radial vignette to darken edges."""
    vig = Image.new("RGBA", (W, H), (0,0,0,0))
    d = ImageDraw.Draw(vig)
    for r in range(min(W,H)//2, 0, -4):
        a = int(220 * (1 - r/(min(W,H)/2))**1.6)
        cx, cy = W//2, H//2
        d.ellipse([cx-r, cy-r, cx+r, cy+r], outline=(0,0,0,a), width=5)
    return Image.alpha_composite(img.convert("RGBA"), vig).convert("RGB")

def glow_circle(draw, cx, cy, r, col, steps=20):
    for i in range(steps, 0, -1):
        a = int(255 * (i/steps)**2 * 0.4)
        cr = int(r * (1 + (steps-i)*0.08))
        draw.ellipse([cx-cr, cy-cr, cx+cr, cy+cr], fill=(*col, a))

# ── ENGOMA (log drum) ─────────────────────────────────────────────────────────
def draw_engoma():
    img = Image.new("RGBA", (W, H), (*BG, 255))
    d = ImageDraw.Draw(img, "RGBA")

    # Atmospheric background glow — deep violet from bottom centre
    for r in range(600, 0, -8):
        a = int(90 * (1-(r/600))**1.4)
        d.ellipse([W//2-r, H-r//2-100, W//2+r, H+r//2-100], fill=(*GLOW, a))

    # Draw 3 log drums at different sizes/positions
    drums = [
        (W//2 - 220, H//2 + 60, 60, 220),   # left drum
        (W//2,       H//2 - 20, 72, 260),    # centre (tallest)
        (W//2 + 230, H//2 + 80, 55, 200),    # right drum
    ]
    for cx, cy, rx, height in drums:
        # drum body
        top_y = cy - height//2
        bot_y = cy + height//2
        d.ellipse([cx-rx, top_y-rx//3, cx+rx, top_y+rx//3], fill=AMBER)
        d.rectangle([cx-rx, top_y, cx+rx, bot_y], fill=(100, 55, 20))
        # bottom ellipse
        d.ellipse([cx-rx, bot_y-rx//3, cx+rx, bot_y+rx//3], fill=(80, 40, 15))
        # skin top
        d.ellipse([cx-rx, top_y-rx//3, cx+rx, top_y+rx//3], fill=AMBER)
        # skin glow
        d.ellipse([cx-rx+8, top_y-rx//3+4, cx+rx-8, top_y+rx//3-4],
                  outline=(*GOLD, 180), width=3)

    # Ground shadow
    d.ellipse([W//2-320, H-200, W//2+320, H-100], fill=(20, 10, 5))

    # Atmospheric haze lines
    for i in range(8):
        y = H-180 + i*8
        a = int(60*(1-i/8))
        d.line([(W//2-350, y), (W//2+350, y)], fill=(*AMBER, a), width=1)

    return img

# ── AMADINDA (xylophone) ─────────────────────────────────────────────────────
def draw_amadinda():
    img = Image.new("RGBA", (W, H), (*BG, 255))
    d = ImageDraw.Draw(img, "RGBA")

    # Background glow — amber from centre
    for r in range(500, 0, -6):
        a = int(70*(1-(r/500))**1.5)
        d.ellipse([W//2-r, H//2-r, W//2+r, H//2+r], fill=(*AMBER, a))

    # Frame — two horizontal supports
    frame_y1, frame_y2 = H//2-80, H//2+180
    frame_x1, frame_x2 = W//2-480, W//2+480
    d.rectangle([frame_x1, frame_y1, frame_x2, frame_y1+18], fill=(70, 40, 15))
    d.rectangle([frame_x1, frame_y2-18, frame_x2, frame_y2], fill=(70, 40, 15))

    # Legs
    for lx in [frame_x1+40, frame_x2-40]:
        d.rectangle([lx-12, frame_y2-18, lx+12, frame_y2+120], fill=(55, 30, 12))

    # Bars (22 bars, graduating size)
    n_bars = 22
    bar_w_max, bar_w_min = 54, 28
    bar_h_max, bar_h_min = 160, 90
    gap = 2
    total_w = sum(int(bar_w_max - (bar_w_max-bar_w_min)*i/(n_bars-1)) for i in range(n_bars)) + gap*(n_bars-1)
    bx = W//2 - total_w//2

    for i in range(n_bars):
        bw = int(bar_w_max - (bar_w_max-bar_w_min)*i/(n_bars-1))
        bh = int(bar_h_max - (bar_h_max-bar_h_min)*i/(n_bars-1))
        by = frame_y1 + 20
        # bar colour: ironwood gradient
        bar_col = (
            int(140 + 40*(i/n_bars)),
            int(80  + 20*(i/n_bars)),
            int(20  + 10*(i/n_bars)),
        )
        d.rectangle([bx, by, bx+bw, by+bh], fill=bar_col)
        # highlight
        d.line([(bx+2, by+2), (bx+bw-2, by+2)], fill=(*GOLD, 120), width=2)
        # active glow on middle 3 bars
        if 9 <= i <= 11:
            d.rectangle([bx-2, by-2, bx+bw+2, by+bh+2],
                        outline=(*GOLD, 200), width=2)
        bx += bw + gap

    return img

# ── ADUNGU (arched harp) ─────────────────────────────────────────────────────
def draw_adungu():
    img = Image.new("RGBA", (W, H), (*BG, 255))
    d = ImageDraw.Draw(img, "RGBA")

    # Background glow — violet from harp body
    cx, cy = W//2 + 60, H//2 + 80
    for r in range(400, 0, -6):
        a = int(80*(1-(r/400))**1.6)
        d.ellipse([cx-r, cy-r, cx+r, cy+r], fill=(*VIOLET, a))

    # Resonator (curved gourd body)
    rx, ry = 110, 75
    d.ellipse([cx-rx, cy-ry, cx+rx, cy+ry], fill=(90, 55, 20))
    d.ellipse([cx-rx+8, cy-ry+6, cx+rx-8, cy+ry-6],
              outline=(*GOLD, 150), width=2)

    # Neck — curved arc from body to top
    neck_top_x, neck_top_y = cx - 280, cy - 420
    neck_bot_x, neck_bot_y = cx - 60,  cy - 55

    # Draw the arc as a thick bezier-approximated curve
    pts = []
    for t in [i/40 for i in range(41)]:
        # Cubic bezier: body → control → control → top
        p0x, p0y = neck_bot_x, neck_bot_y
        p1x, p1y = cx - 100, cy - 200
        p2x, p2y = cx - 200, cy - 350
        p3x, p3y = neck_top_x, neck_top_y
        bx_ = (1-t)**3*p0x + 3*(1-t)**2*t*p1x + 3*(1-t)*t**2*p2x + t**3*p3x
        by_ = (1-t)**3*p0y + 3*(1-t)**2*t*p1y + 3*(1-t)*t**2*p2y + t**3*p3y
        pts.append((int(bx_), int(by_)))
    for j in range(len(pts)-1):
        d.line([pts[j], pts[j+1]], fill=(100, 60, 20), width=18)
    for j in range(len(pts)-1):
        d.line([pts[j], pts[j+1]], fill=(140, 90, 35), width=6)

    # Strings (9 strings from neck to resonator)
    n_strings = 9
    for i in range(n_strings):
        t0 = 0.05 + i * 0.09
        # neck attachment
        bx_ = sum(coef * val for coef, val in zip(
            [(1-t0)**3, 3*(1-t0)**2*t0, 3*(1-t0)*t0**2, t0**3],
            [neck_bot_x, cx-100, cx-200, neck_top_x]))
        by_ = sum(coef * val for coef, val in zip(
            [(1-t0)**3, 3*(1-t0)**2*t0, 3*(1-t0)*t0**2, t0**3],
            [neck_bot_y, cy-200, cy-350, neck_top_y]))
        # body attachment (along resonator)
        angle = -0.5 + i * (1.0/n_strings)
        ex = cx + int(rx * math.cos(angle))
        ey = cy + int(ry * math.sin(angle))
        # string glow on first 3
        if i < 3:
            d.line([(int(bx_), int(by_)), (ex, ey)],
                   fill=(*GOLD, 220), width=2)
        else:
            d.line([(int(bx_), int(by_)), (ex, ey)],
                   fill=(*BONE, 140), width=1)

    # Tuning pegs
    for i in range(n_strings):
        t0 = 0.05 + i * 0.09
        bx_ = int(sum(coef*val for coef,val in zip(
            [(1-t0)**3,3*(1-t0)**2*t0,3*(1-t0)*t0**2,t0**3],
            [neck_bot_x,cx-100,cx-200,neck_top_x])))
        by_ = int(sum(coef*val for coef,val in zip(
            [(1-t0)**3,3*(1-t0)**2*t0,3*(1-t0)*t0**2,t0**3],
            [neck_bot_y,cy-200,cy-350,neck_top_y])))
        d.ellipse([bx_-5,by_-5,bx_+5,by_+5], fill=GOLD)

    return img

# ── Compose each card ─────────────────────────────────────────────────────────
CARDS = [
    ("instr_engoma.png",   draw_engoma,   "ENGOMA",    "THE DRUM",
     "Carved from a single log. Stretched goatskin.", "Played at ceremonies, coronations, royal courts."),
    ("instr_amadinda.png", draw_amadinda, "AMADINDA",  "THE XYLOPHONE",
     "Twenty-two iron wood bars. Three players.", "One rhythm no single player can hear alone."),
    ("instr_adungu.png",   draw_adungu,   "ADUNGU",    "THE ARCHED HARP",
     "Nine strings on a bent branch.", "When a musician dies, it is buried with them."),
]

for fname, draw_fn, name, subtitle, line1, line2 in CARDS:
    print(f"  {fname}")
    base = draw_fn()
    img  = radial_vignette(base).convert("RGBA")
    d    = ImageDraw.Draw(img)

    # Horizontal divider line
    lx1, lx2 = 100, 700
    d.line([(lx1, H-280), (lx2, H-280)], fill=(*GOLD, 180), width=2)

    # Instrument name
    d.text((100, H-275), name,     font=cinzel_xl, fill=GOLD)
    d.text((100, H-168), subtitle, font=cinzel_lg, fill=VIOLET)
    d.text((100, H-110), line1,    font=fell_md,   fill=BONE)
    d.text((100, H-66),  line2,    font=fell_sm,   fill=(*DIM, 220))

    # TBC marker top right
    d.text((W-320, 40), "⚠ Names and details TBC", font=cinzel_sm, fill=(*DIM, 160))

    out = os.path.join(ASSETS, fname)
    img.convert("RGB").save(out, "PNG")

print("Instrument cards done.")
