// Stage fit screenshots (stage-fit-all-devices, Requirement 4). Run `npm run build` first, then `npm run screenshots`.
// One Chromium with software WebGL, viewports one after another. For each viewport two scenarios:
//   max:  three instruments + the full dancer group (worst case)
//   lead: one instrument + the two lead dancers
// Each shot also reports the largest |NDC| the real meshes reached (canvas data-fit); > 1 means off screen.
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'docs', 'screenshots');
const PORT = 4175;
const VIEWPORTS = [
  [360, 740],
  [740, 360],
  [768, 1024],
  [1280, 800],
  [2560, 1080],
];
const SCENARIOS = [
  { id: 'max', dancers: { mode: 'group', who: 'both' }, add: ['xylophone', 'adungu'] },
  { id: 'lead', dancers: { mode: 'lead', who: 'both' }, add: [] },
];
const RENDER_TIMEOUT = 30000;
const SETTLE_MS = 6000; // let the dancers wander and turn so the fit check sees their reach

const INIT = (settings) => `(() => {
  const set = (k, v) => { try { Object.defineProperty(navigator, k, { get: () => v }); } catch (_) {} };
  set('hardwareConcurrency', 8);
  set('deviceMemory', 8);
  globalThis.__omubalaFitCheck = true;
  try { if (!sessionStorage.getItem('seeded')) { localStorage.clear(); localStorage.setItem('omuziki.settings.v1', ${JSON.stringify(JSON.stringify(settings))}); sessionStorage.setItem('seeded', '1'); } } catch (_) {}
})();`;

async function main() {
  if (!existsSync(join(ROOT, 'dist', 'index.html'))) {
    console.error('dist/ not found. Run `npm run build` first.');
    process.exit(1);
  }
  mkdirSync(OUT, { recursive: true });
  const { preview } = await import('vite');
  const server = await preview({ root: ROOT, preview: { port: PORT, strictPort: true, host: '127.0.0.1' }, logLevel: 'error' });
  const url = server.resolvedUrls?.local[0] ?? `http://127.0.0.1:${PORT}/`;
  const origin = new URL(url).origin;
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox'],
  });
  let failed = 0;
  const rows = [];
  try {
    for (const [w, h] of VIEWPORTS) {
      for (const sc of SCENARIOS) {
        const phone = Math.min(w, h) < 600;
        const context = await browser.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone, serviceWorkers: 'block' });
        const page = await context.newPage();
        // Local preview only: nothing else may be fetched.
        await page.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
        const name = `stage-${w}x${h}-${sc.id}`;
        try {
          await page.addInitScript(INIT({ dancers: sc.dancers, singers: false, notation: 'letters' }));
          await page.goto(url, { waitUntil: 'load' });
          const tap = page.getByRole('button', { name: 'Tap to start', exact: true }).first();
          if (await tap.isVisible().catch(() => false)) await tap.click();
          for (const id of sc.add) {
            const b = page.locator(`[data-instrument="${id}"]`).first();
            if (phone) await b.tap();
            else await b.click();
            await page.waitForTimeout(500);
          }
          await page.waitForFunction(() => document.querySelector('canvas')?.dataset.rendered === 'true', null, { timeout: RENDER_TIMEOUT });
          await page.waitForFunction(() => document.querySelector('canvas')?.dataset.dancers === 'ready', null, { timeout: RENDER_TIMEOUT }).catch(() => {});
          await page.waitForTimeout(SETTLE_MS);
          const fit = await page.evaluate(() => {
            const c = document.querySelector('canvas');
            return { fit: c?.dataset.fit ? JSON.parse(c.dataset.fit) : null, dancers: c?.dataset.dancers ?? 'none' };
          });
          await page.screenshot({ path: join(OUT, `${name}.jpg`), type: 'jpeg', quality: 70 });
          const ok = fit.fit && fit.fit.x <= 1 && fit.fit.y <= 1;
          if (!ok) failed++;
          rows.push(`${name}: maxNdc x=${fit.fit?.x ?? '?'} y=${fit.fit?.y ?? '?'} instruments=${fit.fit?.n} dancers=${fit.fit?.d} share w=${fit.fit?.iw} h=${fit.fit?.ih} ${ok ? 'OK' : 'OFF-SCREEN'}`);
        } catch (e) {
          failed++;
          rows.push(`${name}: FAILED ${e instanceof Error ? e.message.split('\n')[0] : String(e)}`);
        } finally {
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
    await server.close();
  }
  for (const r of rows) console.log(r);
  if (failed) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : String(e));
  process.exit(1);
});
