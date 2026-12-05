// Produces the two Manual_Shots (assets-src/manual/*.png) from the built app with Playwright.
// The phone shot is an EMULATED phone (viewport, touch, 3x scale), not a real device capture.
// Nothing here touches src/. Run `npm run build` first, then `npm run demo:stills`.
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import type { Browser, Page } from 'playwright';
import { MANUAL_SHOTS } from './shot-manifest';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PORT = 4174;
const MAX_BYTES = 300 * 1024;
const TITLE = 'Omubala Studio';
const SUBTITLE = 'A phone can become the instrument.'; // same as THUMBNAIL_SUBTITLE in assembler.ts

const DEVICE_HINTS = `(() => {
  const set = (k, v) => { try { Object.defineProperty(navigator, k, { get: () => v }); } catch (_) {} };
  set('hardwareConcurrency', 8);
  set('deviceMemory', 8);
})();`;

const shotPath = (id: string): string => {
  const m = MANUAL_SHOTS.find((s) => s.id === id);
  if (!m) throw new Error(`manual shot "${id}" not in MANUAL_SHOTS`);
  return join(ROOT, m.path);
};

/** Re-encodes a PNG with a palette, shrinking colours until it fits the budget. */
export async function compressPng(input: Buffer, maxBytes = MAX_BYTES): Promise<Buffer> {
  let out = input;
  for (const colours of [256, 192, 128, 96, 64, 48, 32]) {
    out = await sharp(input).png({ palette: true, colours, effort: 10, dither: 0.6, compressionLevel: 9 }).toBuffer();
    if (out.length <= maxBytes) return out;
  }
  throw new Error(`could not compress PNG below ${maxBytes} bytes (got ${out.length})`);
}

async function startPreview(): Promise<{ url: string; close: () => Promise<void> }> {
  const { preview } = await import('vite');
  const server = await preview({ root: ROOT, preview: { port: PORT, strictPort: true, host: '127.0.0.1' }, logLevel: 'error' });
  return { url: server.resolvedUrls?.local[0] ?? `http://127.0.0.1:${PORT}/`, close: () => server.close() };
}

async function optionalClick(page: Page, name: string): Promise<void> {
  const prompt = page.getByRole('button', { name, exact: true }).first();
  try {
    await prompt.waitFor({ state: 'visible', timeout: 1000 });
  } catch {
    return;
  }
  await prompt.click();
  await prompt.waitFor({ state: 'hidden' });
}

async function phoneShot(browser: Browser, url: string): Promise<Buffer> {
  const context = await browser.newContext({
    viewport: { width: 360, height: 640 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  try {
    await page.addInitScript(DEVICE_HINTS);
    await page.goto(url, { waitUntil: 'load' });
    await page.evaluate(async () => {
      localStorage.clear();
      sessionStorage.clear();
      const dbs = (await indexedDB.databases?.()) ?? [];
      for (const d of dbs) if (d.name) indexedDB.deleteDatabase(d.name);
    });
    await page.reload({ waitUntil: 'load' });
    await optionalClick(page, 'Tap to start');
    await page.waitForTimeout(2500);

    // Dancers on (full group, background singers), as the hook shot does.
    await page.getByRole('button', { name: 'Settings', exact: true }).first().click();
    await page.locator('#settings-panel').getByRole('button', { name: 'Full group', exact: true }).click();
    const singers = page.locator('#settings-panel').getByRole('checkbox', { name: 'Background singers', exact: true });
    if (!(await singers.isChecked())) await singers.click();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);

    // Drums are active at start; add two more.
    for (const id of ['xylophone', 'adungu']) {
      await page.locator(`[data-instrument="${id}"]`).first().tap();
      await page.waitForTimeout(400);
    }
    // Play a few notes on each instrument so the Stage glows.
    for (const code of ['Digit1', 'Digit2', 'Digit3', 'KeyQ', 'KeyW', 'KeyA', 'KeyS', 'Digit1', 'Digit2', 'KeyQ']) {
      await page.keyboard.down(code);
      await page.waitForTimeout(60);
      await page.keyboard.up(code);
      await page.waitForTimeout(160);
    }
    await page.waitForTimeout(600);
    return await page.screenshot({ type: 'png' });
  } finally {
    await context.close();
  }
}

async function bannerShot(browser: Browser, backdrop: Buffer | null): Promise<Buffer> {
  const logo = readFileSync(join(ROOT, 'public', 'icon-512.png')).toString('base64');
  let bg = '';
  if (backdrop) {
    const blurred = await sharp(backdrop).resize(1280, 640, { fit: 'cover', position: 'centre' }).blur(14).modulate({ brightness: 0.45 }).jpeg({ quality: 70 }).toBuffer();
    bg = `url(data:image/jpeg;base64,${blurred.toString('base64')}) center/cover`;
  }
  const html = `<!doctype html><meta charset="utf-8"><style>
:root{--bg:#0b0a14;--bg-elev:#15132a;--fg:#ece9f7;--fg-dim:#9a95b8;--accent:#7ee0c3;--accent-hit:#ffc857}
html,body{margin:0;width:1280px;height:640px;overflow:hidden}
body{background:radial-gradient(ellipse at 50% 55%,rgba(126,224,195,.22),transparent 60%),radial-gradient(ellipse at 50% 100%,rgba(255,200,87,.16),transparent 55%),var(--bg);
font-family:system-ui,sans-serif;color:var(--fg);display:flex;align-items:center;justify-content:center;position:relative}
.bg{position:absolute;inset:0;background:${bg || 'none'};opacity:.55}
.veil{position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(11,10,20,.25),rgba(11,10,20,.85))}
.card{position:relative;display:flex;align-items:center;gap:48px}
img{width:200px;height:200px;border-radius:44px;box-shadow:0 0 40px 8px rgba(126,224,195,.35),0 0 90px 20px rgba(255,200,87,.2)}
h1{margin:0;font-size:96px;line-height:1;letter-spacing:1px;text-shadow:0 0 24px rgba(126,224,195,.55)}
p{margin:20px 0 0;font-size:38px;color:var(--accent-hit);text-shadow:0 0 14px rgba(255,200,87,.4)}
</style><div class="bg"></div><div class="veil"></div>
<div class="card"><img src="data:image/png;base64,${logo}" alt=""><div><h1>${TITLE}</h1><p>${SUBTITLE}</p></div></div>`;
  const context = await browser.newContext({ viewport: { width: 1280, height: 640 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  try {
    await page.setContent(html, { waitUntil: 'load' });
    return await page.screenshot({ type: 'png' });
  } finally {
    await context.close();
  }
}

async function save(path: string, png: Buffer): Promise<void> {
  mkdirSync(dirname(path), { recursive: true });
  const small = await compressPng(png);
  await sharp(small).toFile(path);
  const meta = await sharp(path).metadata();
  console.log(`${path.slice(ROOT.length + 1)}: ${meta.width}x${meta.height}, ${(statSync(path).size / 1024).toFixed(1)} KB`);
}

async function main(): Promise<void> {
  if (!existsSync(join(ROOT, 'dist', 'index.html'))) {
    console.error('dist/ not found. Run `npm run build` first.');
    process.exit(1);
  }
  const { chromium } = await import('playwright');
  const preview = await startPreview();
  const browser = await chromium.launch({
    args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  try {
    const phone = await phoneShot(browser, preview.url);
    await save(shotPath('screenshot-stage-phone'), phone);
    const banner = await bannerShot(browser, phone);
    await save(shotPath('banner'), banner);
  } finally {
    await browser.close();
    await preview.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
