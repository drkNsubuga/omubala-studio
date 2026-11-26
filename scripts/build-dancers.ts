// Build-time asset pipeline for the Quaternius dancers (Requirement 16). Not part of the app bundle.
// Run: npm run build:dancers [-- --list] [-- --jpeg]
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import type { Node, Transform } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, resample, textureCompress } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = join(ROOT, 'assets-src', 'dancers');
const OUT_DIR = join(ROOT, 'public', 'models');
const DATA = join(ROOT, 'data', 'dancers.json');
export const MAX_TOTAL_BYTES = 3 * 1024 * 1024; // Req 16.5
const MAX_TEXTURE_PX = 512; // Req 16.3

interface ClipPlan {
  out: string;
  source: string;
  file?: string; // optional animation file for this clip, defaults to `animations`
  role: 'idle' | 'step' | 'dance';
  intensity: number;
}
interface DancerData {
  status: string;
  characters: Record<'male' | 'female', { source: string; baseColor: string }>;
  animations: string;
  clips: ClipPlan[];
  accessories: Record<'male' | 'female', string[]>;
  characterHeight: number;
}

function fail(message: string): never {
  console.error(`build-dancers: ${message}`);
  process.exit(1);
}

async function makeIO(): Promise<NodeIO> {
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  return new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
}

const rel = (p: string): string => resolve(ROOT, p);

function triangles(doc: Document): number {
  let n = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const idx = prim.getIndices();
      const count = idx ? idx.getCount() : (prim.getAttribute('POSITION')?.getCount() ?? 0);
      n += Math.floor(count / 3);
    }
  }
  return n;
}

function clipDuration(anim: ReturnType<Document['getRoot']>['listAnimations'] extends () => (infer A)[] ? A : never): number {
  let max = 0;
  for (const s of anim.listSamplers()) {
    const t = s.getInput();
    if (t) max = Math.max(max, t.getMax([])[0] ?? 0);
  }
  return max;
}

// ---------------------------------------------------------------------------
// --list
// ---------------------------------------------------------------------------

async function list(io: NodeIO): Promise<void> {
  const files = readdirSync(SRC_DIR).filter((f) => /\.(gltf|glb)$/i.test(f));
  if (files.length === 0) fail(`no .gltf/.glb files in ${SRC_DIR} (run npm run fetch:dancers)`);
  for (const f of files) {
    const doc = await io.read(join(SRC_DIR, f));
    const root = doc.getRoot();
    console.log(`\n=== ${f} ===`);
    console.log(`triangles: ${triangles(doc)}`);
    const anims = root.listAnimations();
    console.log(`animations (${anims.length}):`);
    for (const a of anims) console.log(`  ${a.getName()}  ${clipDuration(a).toFixed(2)}s`);
    const nodes = root.listNodes();
    console.log(`nodes (${nodes.length}):`);
    for (const n of nodes) {
      const bits = [n.getName()];
      if (n.getMesh()) bits.push(`[mesh ${n.getMesh()!.getName()}]`);
      if (n.getSkin()) bits.push('[skin]');
      console.log(`  ${bits.join(' ')}`);
    }
    console.log(`meshes (${root.listMeshes().length}):`);
    for (const m of root.listMeshes()) {
      const mats = m.listPrimitives().map((p) => p.getMaterial()?.getName() ?? '(none)');
      console.log(`  ${m.getName()} -> materials ${mats.join(', ')}`);
    }
    console.log(`materials (${root.listMaterials().length}):`);
    for (const mt of root.listMaterials()) {
      const tex = mt.getBaseColorTexture();
      console.log(`  ${mt.getName()}  baseColorTexture=${tex ? tex.getURI() || tex.getName() : '(none)'}`);
    }
    console.log(`textures (${root.listTextures().length}):`);
    for (const t of root.listTextures()) console.log(`  ${t.getURI() || t.getName()}`);
  }
}

// ---------------------------------------------------------------------------
// build
// ---------------------------------------------------------------------------

function isSkinMaterial(name: string, uri: string): boolean {
  const s = `${name} ${uri}`;
  return /superhero|body|skin/i.test(s) && !/hair|eye|lash|brow/i.test(s);
}

function removeNodeTree(node: Node): void {
  for (const child of node.listChildren()) removeNodeTree(child);
  node.setMesh(null);
  node.dispose();
}

async function buildCharacter(
  io: NodeIO,
  sex: 'male' | 'female',
  data: DancerData,
  format: 'webp' | 'jpeg',
): Promise<{ bytes: Uint8Array; triangles: number; joints: string[]; removed: string[]; names: string[] }> {
  const cfg = data.characters[sex];
  const doc = await io.read(rel(cfg.source));
  const root = doc.getRoot();
  for (const a of root.listAnimations()) a.dispose();

  // Accessories (Req 16.7).
  const removed: string[] = [];
  for (const name of data.accessories[sex]) {
    const nodes = root.listNodes().filter((n) => n.getName() === name);
    if (nodes.length === 0) fail(`accessory node "${name}" not found in ${cfg.source}`);
    for (const n of nodes) removeNodeTree(n);
    removed.push(name);
  }

  const baseColorPath = rel(cfg.baseColor);
  if (!existsSync(baseColorPath)) fail(`base colour file missing: ${cfg.baseColor}`);
  const skinTex = doc
    .createTexture(`skin-${sex}`)
    .setImage(new Uint8Array(readFileSync(baseColorPath)))
    .setMimeType('image/png');

  for (const mat of root.listMaterials()) {
    const uri = mat.getBaseColorTexture()?.getURI() ?? '';
    mat.setNormalTexture(null);
    mat.setMetallicRoughnessTexture(null);
    mat.setOcclusionTexture(null);
    mat.setEmissiveTexture(null);
    mat.setMetallicFactor(0).setRoughnessFactor(0.9);
    if (isSkinMaterial(mat.getName(), uri)) mat.setBaseColorTexture(skinTex);
  }

  const encoder = sharp as unknown as Parameters<typeof textureCompress>[0]['encoder'];
  await doc.transform(
    prune(),
    textureCompress({ encoder, targetFormat: format, resize: [MAX_TEXTURE_PX, MAX_TEXTURE_PX] }),
    dedup(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );

  const joints: string[] = [];
  for (const skin of root.listSkins()) for (const j of skin.listJoints()) joints.push(j.getName());
  const names = root.listMaterials().map((m) => m.getName());
  const bytes = await io.writeBinary(doc);
  return { bytes, triangles: triangles(doc), joints, removed, names };
}

async function buildAnimations(
  io: NodeIO,
  data: DancerData,
): Promise<{ bytes: Uint8Array; clips: { name: string; duration: number }[]; targets: Set<string> }> {
  // One output document: the skeleton of the main animation file plus the planned clips.
  const mainPath = rel(data.animations);
  if (!existsSync(mainPath)) fail(`animation file missing: ${data.animations}`);
  const doc = await io.read(mainPath);
  const root = doc.getRoot();

  const byName = (d: Document, name: string) => d.getRoot().listAnimations().find((a) => a.getName() === name);
  const keep = new Set<ReturnType<typeof byName>>();
  const extraDocs = new Map<string, Document>();

  for (const plan of data.clips) {
    let anim: ReturnType<typeof byName>;
    if (plan.file && rel(plan.file) !== mainPath) {
      const p = rel(plan.file);
      if (!existsSync(p)) fail(`animation file missing for clip "${plan.out}": ${plan.file}`);
      let other = extraDocs.get(p);
      if (!other) {
        other = await io.read(p);
        extraDocs.set(p, other);
      }
      const src = byName(other, plan.source);
      if (!src) fail(`no source clip for role "${plan.role}" (clip "${plan.out}"): "${plan.source}" not in ${plan.file}`);
      // Copy the clip into the main document by mapping channel targets to nodes of the same name.
      anim = doc.createAnimation(plan.out);
      const nodeByName = new Map(root.listNodes().map((n) => [n.getName(), n]));
      for (const ch of src.listChannels()) {
        const target = ch.getTargetNode();
        const node = target ? nodeByName.get(target.getName()) : undefined;
        const s = ch.getSampler();
        if (!node || !s) continue;
        const input = doc.createAccessor().setType('SCALAR').setArray((s.getInput()!.getArray() as Float32Array).slice());
        const sOut = s.getOutput()!;
        const output = doc.createAccessor().setType(sOut.getType()).setArray((sOut.getArray() as Float32Array).slice());
        const sampler = doc
          .createAnimationSampler()
          .setInput(input)
          .setOutput(output)
          .setInterpolation(s.getInterpolation());
        const channel = doc
          .createAnimationChannel()
          .setTargetNode(node)
          .setTargetPath(ch.getTargetPath()!)
          .setSampler(sampler);
        anim.addSampler(sampler).addChannel(channel);
      }
    } else {
      anim = byName(doc, plan.source);
      if (!anim) fail(`no source clip for role "${plan.role}" (clip "${plan.out}"): "${plan.source}" not in ${data.animations}`);
      anim.setName(plan.out);
    }
    keep.add(anim);
  }
  for (const a of root.listAnimations()) {
    if (keep.has(a)) continue;
    // Dispose channels and samplers too, otherwise their accessors survive prune.
    for (const ch of a.listChannels()) ch.dispose();
    for (const s of a.listSamplers()) s.dispose();
    a.dispose();
  }

  // Skeleton only: nodes stay (channels target nodes by name), geometry and look go.
  for (const n of root.listNodes()) {
    n.setMesh(null);
    n.setSkin(null);
  }
  for (const m of root.listMeshes()) m.dispose();
  for (const s of root.listSkins()) s.dispose();
  for (const m of root.listMaterials()) m.dispose();
  for (const t of root.listTextures()) t.dispose();

  // Sweep accessors left over from dropped clips (only parent is the root).
  const sweep = (): void => {
    for (const acc of root.listAccessors()) {
      if (acc.listParents().every((p) => p.propertyType === 'Root')) acc.dispose();
    }
  };
  sweep();
  await doc.transform(prune({ keepLeaves: true }), resample());
  sweep();
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }) as Transform);

  const targets = new Set<string>();
  for (const a of root.listAnimations()) for (const ch of a.listChannels()) targets.add(ch.getTargetNode()?.getName() ?? '');
  const clips = root.listAnimations().map((a) => ({ name: a.getName(), duration: clipDuration(a) }));
  return { bytes: await io.writeBinary(doc), clips, targets };
}

async function main(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  const io = await makeIO();

  if (args.has('--list')) {
    await list(io);
    return;
  }

  // dancers.ts imports '../dancer' without an extension; let Node resolve it to .ts for this process.
  registerHooks({
    resolve(specifier, context, nextResolve) {
      try {
        return nextResolve(specifier, context);
      } catch (e) {
        if (specifier.startsWith('.') && !/\.[a-z]+$/i.test(specifier)) return nextResolve(`${specifier}.ts`, context);
        throw e;
      }
    },
  });
  const { validateDancerData } = (await import(
    pathToFileURL(join(ROOT, 'src', 'lib', 'stage', 'dancers.ts')).href
  )) as { validateDancerData: (j: unknown) => { ok: true } | { ok: false; reason: string } };

  if (!existsSync(DATA)) fail(`${DATA} not found`);
  const data = JSON.parse(readFileSync(DATA, 'utf8')) as DancerData;
  const valid = validateDancerData(data);
  if (!valid.ok) fail(`data/dancers.json invalid: ${valid.reason}`);

  if (!existsSync(join(OUT_DIR, 'LICENSE-quaternius.txt'))) {
    fail('public/models/LICENSE-quaternius.txt is missing (create it from the source licence files with an attribution header)');
  }

  const format = args.has('--jpeg') ? 'jpeg' : 'webp';
  mkdirSync(OUT_DIR, { recursive: true });

  const anim = await buildAnimations(io, data);

  const outputs: { file: string; bytes: Uint8Array }[] = [];
  for (const sex of ['male', 'female'] as const) {
    const c = await buildCharacter(io, sex, data, format);
    console.log(`${sex}: ${c.triangles} triangles, removed accessories: [${c.removed.join(', ')}], materials: ${c.names.join(', ')}`);
    for (const j of c.joints) {
      if (!anim.targets.has(j)) fail(`rig mismatch: ${sex} joint "${j}" is not targeted by any kept clip`);
    }
    outputs.push({ file: `dancer-${sex}.glb`, bytes: c.bytes });
  }
  outputs.push({ file: 'dancers-anims.glb', bytes: anim.bytes });

  for (const o of outputs) writeFileSync(join(OUT_DIR, o.file), o.bytes);
  console.log('clips:');
  for (const c of anim.clips) console.log(`  ${c.name}  ${c.duration.toFixed(2)}s`);

  let total = 0;
  let largest = outputs[0];
  for (const o of outputs) {
    const size = statSync(join(OUT_DIR, o.file)).size;
    total += size;
    if (size > statSync(join(OUT_DIR, largest.file)).size) largest = o;
    console.log(`${o.file}: ${size} bytes`);
  }
  console.log(`total: ${total} bytes (limit ${MAX_TOTAL_BYTES})`);
  if (total > MAX_TOTAL_BYTES) fail(`total ${total} bytes exceeds ${MAX_TOTAL_BYTES}; largest file is ${largest.file}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? (e.stack ?? e.message) : e);
  process.exit(1);
});
