/**
 * Downloads real instrument photos from Wikimedia Commons (CC0 / CC-BY-SA 4.0).
 * Saves to clips/ as source images for the trailer.
 *
 * Attribution embedded in trailer end card:
 *   "Adungu photo: William Haun, CC BY-SA 4.0, Wikimedia Commons"
 *   "Amadinda photo: Douglaseru, CC BY-SA 4.0, Wikimedia Commons"
 *   "Ennanga: Met Museum, CC0, Wikimedia Commons"
 */
import { createWriteStream, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, URL as NodeURL } from 'node:url';
import { pipeline } from 'node:stream/promises';

const HERE  = dirname(fileURLToPath(import.meta.url));
const CLIPS = join(HERE, 'clips');
mkdirSync(CLIPS, { recursive: true });

// Use Wikimedia REST API to get real download URLs — avoids thumb URL guessing
async function wikiUrl(filename) {
  const encoded = encodeURIComponent(filename.replace(/ /g,'_'));
  const api = `https://en.wikipedia.org/w/api.php?action=query&titles=File:${encoded}&prop=imageinfo&iiprop=url&format=json&origin=*`;
  const r = await fetch(api, { headers:{ 'User-Agent':'OmubalaStudioTrailer/1.0' } });
  const j = await r.json();
  const pages = Object.values(j.query.pages);
  return pages[0]?.imageinfo?.[0]?.url ?? null;
}

// Resolve URLs dynamically then download
const PHOTOS = [
  {
    id:    'instr_adungu_real.jpg',
    file:  'Three Adungu Harps.jpg',
    label: 'Three adungu harps, northwestern Uganda',
    credit:'William Haun, CC BY-SA 4.0, Wikimedia Commons',
  },
  {
    id:    'instr_xylophone_real.jpg',
    file:  'Xylophone - Madinda.jpg',
    label: 'Amadinda/Madinda xylophone',
    credit:'Douglaseru, CC BY-SA 4.0, Wikimedia Commons',
  },
  {
    id:    'instr_ennanga_real.jpg',
    file:  'Ennanga, 19th century, instrument of the Ganda people.png',
    label: 'Ennanga (arched harp), 19th century, Ganda people',
    credit:'Metropolitan Museum of Art, CC0, Wikimedia Commons',
  },
  {
    id:    'instr_drum_real.jpg',
    file:  'Playing the adungu 02.jpg',   // fallback — adungu being played
    label: 'Adungu being played, Uganda',
    credit:'Wikimedia Commons, CC BY-SA',
  },
];

for (const photo of PHOTOS) {
  const out = join(CLIPS, photo.id);
  if (existsSync(out)) { console.log(`skip (cached): ${photo.id}`); continue; }

  // Resolve the real download URL via Wikipedia API
  const url = await wikiUrl(photo.file);
  if (!url) { console.warn(`  ✗ Could not resolve URL for: ${photo.file}`); continue; }

  console.log(`Downloading: ${photo.id}`);
  console.log(`  ${url}`);

  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': 'OmubalaStudioTrailer/1.0 (kiroween2026; educational use)' },
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    await pipeline(r.body, createWriteStream(out));
    console.log(`  ✓ ${photo.credit}`);
  } catch (e) {
    console.warn(`  ✗ Failed: ${e.message}`);
  }
}

console.log('\nPhotos done. Files in:', CLIPS);
console.log('\nATTRIBUTION (include in trailer end card and repo):');
for (const p of PHOTOS) console.log(`  • ${p.label}: ${p.credit}`);
