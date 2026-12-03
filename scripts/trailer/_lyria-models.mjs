const KEY = process.env.GOOGLE_AI_STUDIO_API_KEY;
for (const m of ['lyria-3.5', 'lyria-3-clip-preview', 'lyria-3-pro-preview']) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}?key=${KEY}`);
  const j = await r.json();
  console.log(m, '→', r.status, JSON.stringify(j.supportedGenerationMethods ?? j.error?.message));
}
