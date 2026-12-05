# Demo video automation

The demo pipeline turns `docs/demo-story.json` into the demo video, vertical cut, GIFs and stills in `dist-media/`. Nothing here ships in the app. The only network call is to the TTS provider, which receives the voice-over text of each Scene.

## npm scripts

| Script | What it does |
|---|---|
| `npm run demo:lint` | Validates the story file and lints the voice-over script. Needs no external tools. |
| `npm run demo:tts` | Synthesises voice-over for each Scene and stores it in `.demo-cache`. Unchanged text is not re-synthesised. |
| `npm run demo:shots` | Records the Automated_Shots with Playwright and writes `assets-src/shots.json`. |
| `npm run demo:stills` | Captures the phone-stage still and generates the banner locally. |
| `npm run demo:build` | Assembles the video, captions, vertical cut, GIFs and stills with ffmpeg. |
| `npm run demo:check` | Measures the outputs (size, frame rate, loudness, true peak) against the limits for each file. |
| `npm run demo:all` | Runs lint, cached TTS, Playwright shots, still generation, assembly and media checks in order. |
| `npm run demo:release` | Same as `demo:all --release`. Fails if any shot is missing or any Scene would show a "Shot pending" card. |

## Environment variables

| Variable | Meaning |
|---|---|
| `DEMO_TTS_PROVIDER` | `edge` (default, free, no key), `elevenlabs` or `piper`. |
| `DEMO_VOICE_ID` | Overrides the provider's default voice. Edge default is `en-GB-RyanNeural`; `en-KE-ChilembaNeural` is an East African English option. |
| `DEMO_TTS_FALLBACK` | Set to `piper` to use Piper after a cloud failure. |
| `ELEVENLABS_API_KEY` | ElevenLabs free-tier key. Required when the provider is `elevenlabs`. Never logged or written. |
| `PIPER_MODEL` | Path to the Piper `.onnx` voice. Required when Piper is used. |
| `PIPER_BIN` | Piper executable. Defaults to `piper`. |

## Prerequisites

- ffmpeg 4.4 or later, built with libass (for burned-in captions). ffprobe must be on the path too.
- `npx playwright install chromium`
- `npm run build` before `demo:all`, so shots and stills run against the built app.
- Internet access for the default Edge voice (no account or key), plus ffmpeg to convert its audio. ElevenLabs or a local Piper install are optional. Only `demo:tts` and `demo:build` need these.

`npm run test` and `npx tsc -p scripts/demo` need none of the above.

## Generated stills

The phone-stage image is captured from an emulated 360 x 640 viewport, not a real phone. Both files are generated locally by `demo:stills`, which runs automatically as part of `demo:all`.

- `screenshot-stage-phone.png`: app stage with three active instruments.
- `banner.png`: app logo and title card.

## Lowest-cost workflow

Run `npm run build`, then `npm run demo:all`. The default Edge voice is free and keyless; unchanged narration is read from `.demo-cache`, while footage, captions, stills, the vertical cut and checks are generated locally. No paid video-generation API or stock footage is needed. Review `dist-media/demo-master.mp4` before uploading it publicly; upload and publishing remain manual.

For a release check, run `npm run demo:release` after the app build. It fails if any shot is missing or any scene would show a placeholder. To choose the East African English voice in PowerShell, run `$env:DEMO_VOICE_ID='en-KE-ChilembaNeural'` before `npm run demo:all`.

## Audio capture decision

Audio is captured inside the page. A Playwright `page.addInitScript` wraps `window.AudioContext` so each context also gets a `MediaStreamAudioDestinationNode`, and patches `AudioNode.prototype.connect` so anything connected to `ctx.destination` also feeds that node. A `MediaRecorder` on its stream records the sound. The engine's master gain is not exposed on `window`, and exposing it would need production code, so the hook lives only in the test driver. Nothing is added to `src/`.

## Known gaps

- The vertical crop regions in the shot definitions are empty. The vertical cut currently centres a 9:16 crop on the full frame.
- Loudness and true peak are unmeasured until `demo:check` runs. Targets are -15 to -13 LUFS and at most -1 dBTP.
- The live app URL used in the end card and text is still to be confirmed.
- Frame rate is normalised to 30 fps in the assembler. Source clips at other rates are converted, which `demo:check` verifies only after the build.
