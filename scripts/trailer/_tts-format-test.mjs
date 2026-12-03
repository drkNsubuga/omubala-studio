import { writeFileSync } from 'node:fs';
const KEY = process.env.GOOGLE_AI_STUDIO_API_KEY;
const text = 'For generations... the drums called us together.';

const body = {
  contents: [{ parts: [{ text: `TTS with a warm, deep, resonant East African Kenyan-accented voice, slow and proud like a film trailer: ${text}` }] }],
  generationConfig: {
    responseModalities: ['AUDIO'],
    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Charon' } } },
  },
};

const r = await fetch(
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=' + KEY,
  { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
);
console.log('status:', r.status);
const j = await r.json().catch(() => ({}));
const audio = j.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData;
if (audio) {
  const buf = Buffer.from(audio.data, 'base64');
  writeFileSync('.demo-cache/trailer-v2/_fmt_test.wav', buf);
  console.log('✓', buf.length, 'bytes, mime:', audio.mimeType, '→ approx', (buf.length / 48000).toFixed(1), 's (24k mono)');
} else console.log(JSON.stringify(j).slice(0, 300));
