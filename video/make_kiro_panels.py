"""
Generates 4 Kiro feature panel PNGs for the trailer.
1920×1080, dark background (#07080c), styled text cards.
Output: assets/kiro_spec.png, kiro_hooks.png, kiro_tests.png, kiro_culture.png
"""
from PIL import Image, ImageDraw, ImageFont
import os, textwrap

HERE   = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "assets")
FONTS  = os.path.join(HERE, "fonts")
W, H   = 1920, 1080

BG      = (7, 8, 12)
GOLD    = (255, 194, 111)
VIOLET  = (155, 156, 255)
BONE    = (233, 228, 214)
TEAL    = (143, 227, 210)
DIM     = (100, 100, 110)

def try_font(name, size):
    paths = [
        os.path.join(FONTS, name),
        name,
        "arial.ttf",
        "DejaVuSans.ttf",
    ]
    for p in paths:
        try: return ImageFont.truetype(p, size)
        except: pass
    return ImageFont.load_default()

cinzel_sm  = try_font("cinzel-normal-600.ttf", 28)
cinzel_md  = try_font("cinzel-normal-600.ttf", 52)
cinzel_lg  = try_font("cinzel-normal-600.ttf", 88)
fell_body  = try_font("imfell-normal-400.ttf", 40)

PANELS = [
    ("kiro_spec.png",    TEAL,   "BUILT WITH KIRO",
     "Spec First",
     [
       "5 iterations · requirements.md → design.md → tasks.md",
       "Every design property written as a correctness claim",
       "before a single line of app code.",
       "",
       "requirements.md   design.md   tasks.md",
       "  12 requirements    90 properties    38 tasks",
     ],
     [
       ("  .kiro/specs/omuziki-studio/", DIM),
       ("  ├── requirements.md", BONE),
       ("  ├── design.md", BONE),
       ("  └── tasks.md", BONE),
       ("  .kiro/steering/", DIM),
       ("  ├── tech.md", TEAL),
       ("  ├── product.md", TEAL),
       ("  ├── structure.md", TEAL),
       ("  └── culture-and-ethics.md", GOLD),
     ]),

    ("kiro_hooks.png",   VIOLET, "AGENT HOOKS",
     "6 Hooks · Every Save",
     [],
     [
       ("  test-on-lib-save        →  npm run test", TEAL),
       ("  validate-data-on-save   →  node validate-data.mjs", TEAL),
       ("  a11y-on-svelte-save     →  node check-a11y.mjs", TEAL),
       ("  budget-on-package-change →  build + budget check", TEAL),
       ("  update-docs-on-task-done →  agent: update affected docs", VIOLET),
       ("  devpost-submission-sync  →  Devpost MCP → submission doc", GOLD),
       ("", BONE),
       ("  + 1 custom agent:", DIM),
       ("  cultural-data-reviewer   read-only · grep · fs_read", GOLD),
     ]),

    ("kiro_tests.png",   GOLD,   "PROPERTY-BASED TESTING",
     "468 Tests · 90 Properties",
     [],
     [
       ("  Vitest + fast-check · 100 runs per property", BONE),
       ("", BONE),
       ("  Bugs found by fast-check (not unit tests):", TEAL),
       ("  · voice eviction — 2 voices releasing in same 15 ms window", GOLD),
       ("  · cloth spring denormal — force=0.0 → NaN after 1000 steps", GOLD),
       ("  · loop-layer gap — 46 ms take scheduled 103 ms late", GOLD),
       ("", BONE),
       ("  Test suite: 155 files · 468 passing", VIOLET),
       ("  Properties: p01–p90 · each in *.pNN.test.ts", VIOLET),
     ]),

    ("kiro_culture.png", GOLD,   "STEERING FOR CULTURE",
     "Honest by Default",
     [],
     [
       ("  culture-and-ethics.md  (always-on steering)", GOLD),
       ("", BONE),
       ('  → every name, tuning, rhythm: "status": "TBC"', BONE),
       ("  → no consultant named without written confirmation", BONE),
       ("  → no traditional dance claimed — generic animation", BONE),
       ("  → no analytics, no data leaves the device", BONE),
       ("", BONE),
       ("  cultural-data-reviewer agent:", VIOLET),
       ("  scanned every session · 2 near-misses caught", VIOLET),
     ]),
]

for fname, accent, kicker, title, body_lines, code_lines in PANELS:
    img  = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(img)

    # left accent bar
    draw.rectangle([(72, 160), (84, H - 160)], fill=accent)

    # kicker
    draw.text((110, 168), kicker, font=cinzel_sm, fill=accent)

    # title
    draw.text((110, 210), title, font=cinzel_lg, fill=GOLD)

    # body or code block
    y = 340
    if body_lines:
        for line in body_lines:
            if line:
                draw.text((110, y), line, font=fell_body, fill=BONE)
            y += 56

    if code_lines:
        # dark code box
        box_y0, box_y1 = 340, 340 + len(code_lines) * 56 + 32
        draw.rounded_rectangle([96, box_y0, 1800, box_y1], radius=10,
                                fill=(18, 20, 28))
        cy = box_y0 + 16
        mono = try_font("imfell-normal-400.ttf", 36)
        for line, col in code_lines:
            draw.text((116, cy), line, font=mono, fill=col)
            cy += 56

    # bottom attribution
    draw.text((110, H - 100), "Built with Kiro IDE · Kiroween 2026 · github.com/drkNsubuga/omubala-studio",
              font=cinzel_sm, fill=DIM)

    out = os.path.join(ASSETS, fname)
    img.save(out, "PNG")
    print(f"  {fname}")

print("Kiro panels done.")
