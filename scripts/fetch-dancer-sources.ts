// Downloads the Quaternius (CC0) source packs into assets-src/dancers/ (gitignored).
// Build-time only; not part of the app bundle. Run: npm run fetch:dancers
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE_CHARS =
  'https://raw.githubusercontent.com/BoQsc/gpu-marching-cubes/HEAD/models/entities/player/Universal%20Base%20Characters%5BStandard%5D/';
const UAL = 'https://raw.githubusercontent.com/tilakpatell/tilakverse-assets/HEAD/quaternius/universal-animation-library/';

/** Fixed downloads: local file name -> URL. Images referenced by the .gltf files are added after they download. */
export const SOURCES: Record<string, string> = {
  'Superhero_Male_FullBody.gltf': `${BASE_CHARS}Base%20Characters/Godot%20-%20UE/Superhero_Male_FullBody.gltf`,
  'Superhero_Male_FullBody.bin': `${BASE_CHARS}Base%20Characters/Godot%20-%20UE/Superhero_Male_FullBody.bin`,
  'Superhero_Female_FullBody.gltf': `${BASE_CHARS}Base%20Characters/Godot%20-%20UE/Superhero_Female_FullBody.gltf`,
  'Superhero_Female_FullBody.bin': `${BASE_CHARS}Base%20Characters/Godot%20-%20UE/Superhero_Female_FullBody.bin`,
  'License_Standard.txt': `${BASE_CHARS}License_Standard.txt`,
  'UAL1.glb': `${UAL}Unreal-Godot/UAL1.glb`,
  'License_UAL.txt': `${UAL}License.txt`,
};
/** Folder (relative to the base-characters URL) that holds the textures the .gltf files reference. */
export const IMAGE_BASE = `${BASE_CHARS}Base%20Characters/Godot%20-%20UE/`;

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'assets-src', 'dancers');

async function get(url: string): Promise<Response> {
  try {
    return await fetch(url);
  } catch (e) {
    throw new Error(`download failed: ${url} (${e instanceof Error ? e.message : e})`);
  }
}

/** `alt` is tried when `url` gives 404 (the .gltf files name some textures `X_png.png`, the mirror stores `X.png`). */
async function download(name: string, url: string, alt?: string): Promise<void> {
  const dest = join(OUT, name);
  if (existsSync(dest)) {
    console.log(`skip  ${dest} (${statSync(dest).size} bytes)`);
    return;
  }
  let res = await get(url);
  if (res.status === 404 && alt) res = await get(alt);
  if (!res.ok) throw new Error(`download failed: ${url} (HTTP ${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, buf);
  console.log(`saved ${dest} (${buf.length} bytes)`);
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  for (const [name, url] of Object.entries(SOURCES)) await download(name, url);
  for (const gltf of ['Superhero_Male_FullBody.gltf', 'Superhero_Female_FullBody.gltf']) {
    const json = JSON.parse(readFileSync(join(OUT, gltf), 'utf8')) as { images?: { uri?: string }[] };
    for (const img of json.images ?? []) {
      if (!img.uri || img.uri.startsWith('data:')) continue;
      const rel = decodeURIComponent(img.uri);
      await download(rel, IMAGE_BASE + img.uri, IMAGE_BASE + img.uri.replace(/_png\.png$/, '.png'));
    }
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
