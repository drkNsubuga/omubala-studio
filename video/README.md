# Omubala Studio — Trailer Pipeline

Cinematic ~2:30 trailer for Kiroween 2026. Modelled on the Nine Lives `compose2.mjs` pipeline.

## Structure

```
video/
  lines.json        narrator script (17 lines, all stage-direction tagged)
  vo.mjs            ElevenLabs TTS → vo/<id>.mp3  (Ugandan-accent voice)
  scenes.mjs        Playwright screen-capture → clips/<name>.mp4
  compose.mjs       ffmpeg compositor → dist-media/OmubalaStudio_trailer.mp4
  regenerate.ps1    one-shot PowerShell runner
  vo/               generated MP3s (gitignored)
  clips/            captured footage (gitignored)
  build/            intermediate segments (gitignored)
  assets/           static overlays (phone_frame.png, desktop_frame.png,
                    vignette.png, phone_mask.png, letterbox_lower.png,
                    sfx_hit.mp3, sfx_whoosh.mp3, sfx_bell.mp3,
                    kiro_spec.png, kiro_hooks.png, kiro_tests.png,
                    kiro_culture.png)
  fonts/            cinzel-normal-600.ttf, im-fell-english.ttf
  music/            dark_ambient.mp3, upbeat_groove.mp3, warm_close.mp3
                    (all CC0 or CC-BY 4.0 — see MUSIC_CREDITS.md)
```

## Three-act structure

| Act | Duration | Content |
|-----|----------|---------|
| **1 — Hook + Problem** | ~40 s | Dark cold open (drum tap + glow), stat cards (50 students / one phone), the question |
| **2 — Title + Demo** | ~90 s | Omubala Studio title card, 5 demo beats (play, stage, learn, record, TBC honesty) |
| **3 — Kiro + Close** | ~40 s | 4 Kiro feature cards, warm close with live URL |

## Voice

ElevenLabs eleven_v3. Voice priority:
1. **AmaraUg** — Ugandan English, female, warm (requires ElevenLabs Starter plan)
2. **Solomon** — East African English, male, authoritative
3. Any voice with `african` or `ugandan` label
4. First available voice (fallback)

Set `VO_VOICE=<voice_id>` to override.

## Prerequisites

```powershell
npm install       # @elevenlabs/elevenlabs-js, playwright
npx playwright install chromium
npm run build     # app must be built before scenes.mjs runs
# ffmpeg + ffprobe on PATH (ffmpeg.org)
$env:ELEVENLABS_API_KEY = "sk-..."
```

## Run

```powershell
# Full pipeline
./regenerate.ps1

# Or step by step:
node vo.mjs                    # generate all voice-overs
node scenes.mjs                # capture all clips (needs built app)
node compose.mjs               # assemble trailer

# Regenerate a single VO line:
node vo.mjs h01

# Capture a specific scene:
node scenes.mjs hook dancers
```

Output: `../dist-media/OmubalaStudio_trailer.mp4`

Review it, then upload as a **public** YouTube video and paste the URL into the Devpost submission to replace the placeholder.

## Music credits

See `MUSIC_CREDITS.md`. All tracks CC0 or CC-BY 4.0. No third-party trademarks.
No copyrighted music — per Devpost rules.

## Assets needed

Place these in `assets/` before running `compose.mjs`:

| File | What it is |
|------|-----------|
| `phone_frame.png` | Phone chrome overlay, 1920×1080, transparent interior |
| `phone_mask.png` | B&W mask for the phone screen area |
| `desktop_frame.png` | Laptop chrome overlay |
| `letterbox_lower.png` | Lower-third gradient bar |
| `vignette.png` | Full-frame radial vignette |
| `sfx_hit.mp3` | Percussion hit SFX (CC0) |
| `sfx_whoosh.mp3` | Transition whoosh SFX (CC0) |
| `sfx_bell.mp3` | Soft bell / tone (CC0) |
| `kiro_spec.png` | Screenshot: .kiro/specs directory |
| `kiro_hooks.png` | Screenshot: hooks list |
| `kiro_tests.png` | Screenshot: test run passing |
| `kiro_culture.png` | Screenshot: culture-and-ethics.md or reviewer agent |

The Nine Lives `assets/` folder has equivalents you can adapt (`phone_left.png`, `mask.png`, `vignette.png`, `boom_hit.mp3`, `whoosh.mp3`).
