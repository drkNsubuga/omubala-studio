<script lang="ts">
  import { onMount } from 'svelte';
  import { dictionary, t } from '../i18n';
  import type { Engine } from '../audio/engine';
  import {
    advancePhase,
    dancerFrame,
    FIGURE_FRACTION,
    silhouetteShapes,
    type DancerFrame,
    type Pose,
  } from '../dancer';

  interface Props {
    engine: Engine | null;
    /** Increments on every played Target; restarts the loop after a fade-out. */
    hits: number;
    reducedMotion: boolean;
    tr?: (key: string) => string;
  }
  let { engine, hits, reducedMotion, tr = (k: string) => t(dictionary, 'en', k) }: Props = $props();

  // Silhouette_Dancer: filled, rounded figure; no face, costume, mask or symbols.
  const MAX_DPR = 1.5;
  const POLL_MS = 250;

  let canvas: HTMLCanvasElement;
  let raf = 0;
  let phase = 0;
  let last = 0;
  let drawnBrightness = -1;

  function compute(): DancerFrame | null {
    if (!engine) return null;
    const now = performance.now();
    const g = engine.getGroove(now);
    return dancerFrame({
      phase,
      energy: g.energy,
      msSinceHit: engine.msSinceLastHit(now),
      reducedMotion,
    });
  }

  function draw(f: DancerFrame) {
    const c = canvas.getContext('2d');
    if (!c) return;
    const w = canvas.width;
    const h = canvas.height;
    c.clearRect(0, 0, w, h);
    drawnBrightness = f.brightness;
    if (f.alpha <= 0 || f.brightness <= 0) return;

    const p: Pose = f.pose;
    const fig = h * FIGURE_FRACTION;
    // Brightness is applied once to the whole canvas so overlapping shapes stay one flat colour.
    canvas.style.opacity = String(Math.min(1, f.brightness));

    c.save();
    // Faint radial glow behind the figure.
    const grad = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, fig * 0.7);
    grad.addColorStop(0, 'rgba(150, 110, 255, 0.18)');
    grad.addColorStop(1, 'rgba(150, 110, 255, 0)');
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);

    // Filled rounded body: one colour, soft glow, no face, clothing or symbols.
    c.strokeStyle = 'rgb(222, 212, 255)';
    c.shadowColor = 'rgb(150, 110, 255)';
    c.shadowBlur = fig * 0.08;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const s of silhouetteShapes(p, w, h)) {
      c.lineWidth = s.width;
      c.beginPath();
      c.moveTo(s.x1, s.y1);
      c.lineTo(s.x2, s.y2);
      c.stroke();
    }
    c.restore();
  }

  function paint() {
    const f = compute();
    if (f) draw(f);
    else if (canvas) canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
  }

  // Animated mode: rAF loop only while alpha > 0.
  function frame(now: number) {
    raf = 0;
    const f = compute();
    if (!f || reducedMotion) return;
    const g = engine!.getGroove(now);
    phase = advancePhase(phase, g.bpm, last ? now - last : 0);
    last = now;
    draw(dancerFrame({ phase, energy: g.energy, msSinceHit: engine!.msSinceLastHit(now), reducedMotion }));
    if (f.alpha > 0) raf = requestAnimationFrame(frame);
    else last = 0;
  }

  function startLoop() {
    if (raf || reducedMotion || !engine) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  }

  // A new hit wakes the loop after a fade-out.
  $effect(() => {
    void hits;
    startLoop();
  });

  // Reduced motion: still pose, redraw only when brightness changes.
  $effect(() => {
    if (!reducedMotion || !engine) return;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    drawnBrightness = -1;
    const poll = () => {
      const f = compute();
      if (f && f.brightness !== drawnBrightness) draw(f);
    };
    poll();
    const id = setInterval(poll, POLL_MS);
    return () => clearInterval(id);
  });

  onMount(() => {
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      canvas.width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      canvas.height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
      drawnBrightness = -1;
      paint();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    return () => {
      ro.disconnect();
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };
  });
</script>

<canvas bind:this={canvas} class="ghost" aria-hidden="true"></canvas>

<style>
  .ghost {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 0;
  }
</style>
