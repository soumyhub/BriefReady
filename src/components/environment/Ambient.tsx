"use client";
import { useEffect, useRef } from "react";
import { isLite } from "./Pace";
import { VIEWS, type View, type ViewName } from "../haveli/views";

const FRAMES = 24, CELL_W = 270, CELL_H = 177, COLUMNS = 6;
/** The feet travel this share of the picture's width in one walking cycle, so they do not slide. */
const STEP = 91 / 360, CYCLE = 1.7;
const random = (seed: number) => () => { seed = (Math.imul(seed ^ (seed >>> 15), 2246822507) + 0x9e3779b9) | 0; return ((seed ^ (seed >>> 13)) >>> 0) / 4294967296; };

/** A small meteor shower comes every METEOR_GAP seconds: a few thin, faint lines in the open sky. */
const METEOR_GAP = 12, METEOR_TIME = 1.1;

function painter(view: View, camel: HTMLImageElement | null, mist: HTMLImageElement | null, few: boolean) {
  const r = random(11), [sx, sy, ex, ey] = view.sky;
  const stars = Array.from({ length: few ? 14 : 34 }, () => ({ x: sx + r() * (ex - sx), y: sy + r() * r() * (ey - sy), s: 0.6 + r() * 1.1, p: r() * 6.3, v: 0.5 + r() }));
  const dust = Array.from({ length: few ? 8 : 26 }, () => ({ x: r() * view.w, y: view.h * (0.35 + r() * 0.6), s: 1 + r() * 1.6, p: r(), v: 0.02 + r() * 0.03 }));
  const flies = Array.from({ length: few ? 4 : 9 }, () => ({ x: view.w * (0.05 + r() * 0.9), y: view.h * (0.7 + r() * 0.22), p: r() * 6.3 }));
  return (c: CanvasRenderingContext2D, t: number, burst: number) => {
    c.clearRect(0, 0, view.w, view.h);
    c.fillStyle = "#fff1de";
    for (const s of stars) { c.globalAlpha = 0.18 + 0.55 * (0.5 + 0.5 * Math.sin(t * s.v + s.p)); c.beginPath(); c.arc(s.x, s.y, s.s, 0, 7); c.fill(); }

    const shower = Math.floor(t / METEOR_GAP), luck = random(shower * 7919 + 3), [ml, mt, mr, mb] = view.sky;
    for (let i = 0, n = few ? 2 : 3 + Math.floor(luck() * 3); i < n; i++) {
      const k = (t % METEOR_GAP - 3 - i * 0.45 - luck() * 0.5) / METEOR_TIME, x = ml + (0.25 + luck() * 0.75) * (mr - ml), y = mt + luck() * 0.45 * (mb - mt), long = (0.16 + luck() * 0.14) * Math.min(mr - ml, 760);
      if (k <= 0 || k >= 1) continue;
      const hx = x - k * long * 2.1, hy = y + k * long * 1.05, tail = long * 0.62 * Math.min(1, k * 3), g = c.createLinearGradient(hx, hy, hx + tail, hy - tail / 2);
      g.addColorStop(0, "#fffaf0"); g.addColorStop(1, "#cfd6ff00");
      c.globalAlpha = 0.5 * Math.sin(k * Math.PI); c.strokeStyle = g; c.lineWidth = 1.5; c.lineCap = "round";
      c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + tail, hy - tail / 2); c.stroke();
    }

    c.globalAlpha = 1;
    view.flags.forEach(([top, bottom, tip], i) => {
      const n = 10, len = tip[0] - top[0], wave = (k: number) => Math.sin(t * 3.4 - k * 4.4 + i * 1.7) * len * 0.09 * k + Math.sin(t * 1.1 + i) * len * 0.05 * k;
      const edge = (a: number[], k: number) => [a[0] + (tip[0] - a[0]) * k, a[1] + (tip[1] - a[1]) * k + wave(k)] as const;
      c.beginPath(); c.moveTo(top[0], top[1]);
      for (let k = 1; k <= n; k++) c.lineTo(...edge(top, k / n));
      for (let k = n; k >= 0; k--) c.lineTo(...edge(bottom, k / n));
      const g = c.createLinearGradient(top[0], 0, tip[0], 0), shift = 0.5 + 0.5 * Math.sin(t * 3.4 + i);
      g.addColorStop(0, "#c5301f"); g.addColorStop(0.25 + shift * 0.4, "#ee5437"); g.addColorStop(1, "#b52a22");
      c.fillStyle = g; c.fill();
    });

    if (view.camel && camel) {
      const { y, size, from, to, hide, start } = view.camel, h = (size * CELL_H) / CELL_W;
      const speed = (size * STEP) / CYCLE, lap = to - from + size * 1.6, x = from + ((t * speed + start * lap) % lap);
      const f = Math.floor((t / CYCLE) * FRAMES) % FRAMES;
      c.save(); c.beginPath(); c.rect(-size, 0, hide + size, view.h); c.clip();
      c.drawImage(camel, (f % COLUMNS) * CELL_W, Math.floor(f / COLUMNS) * CELL_H, CELL_W, CELL_H, x, y - h * 0.94, size, h);
      c.restore();
    }

    // December mist, pushed along by gusts of wind. Two strips at different speeds look deep.
    if (mist) for (const [share, high, speed, alpha] of few ? MIST.slice(1) : MIST) {
      const h = view.h * high, w = Math.max(view.w * 1.15, h * 4), gust = Math.sin(t * 0.21 + speed) * 46 + Math.sin(t * 0.57) * 12;
      const x = -((t * speed + gust + w * 4) % w);
      c.globalAlpha = alpha * (0.82 + 0.18 * Math.sin(t * 0.33 + speed));
      for (let k = 0; k < 2; k++) c.drawImage(mist, x + k * w, view.h * share, w + 1, h);
    }

    c.globalCompositeOperation = "lighter";
    const glow = (x: number, y: number, s: number, a: number) => { c.globalAlpha = Math.max(0, Math.min(1, a)); c.drawImage(spark(), x - s, y - s, s * 2, s * 2); };
    if (view.lamp) for (let i = 0; i < view.lamps; i++) { const [x, ly] = view.lamp(i); glow(x, ly, 9, 0.28 + 0.2 * Math.sin(t * (5 + (i % 5)) + i * 2.3) * Math.sin(t * 1.7 + i)); }
    for (const d of dust) { const k = (t * d.v + d.p) % 1; glow(d.x + Math.sin(k * 6 + d.p * 9) * 18 - k * 40, d.y - k * 110, d.s * 2.4, Math.sin(k * Math.PI) * 0.42); }
    for (const f of flies) glow(f.x + Math.sin(t * 0.31 + f.p) * 60, f.y + Math.sin(t * 0.47 + f.p * 2) * 22, 6, Math.max(0, Math.sin(t * 0.9 + f.p * 3)) ** 3 * 0.9);
    // The finished brief: warm sparks rise from the roof, once
    if (burst > 0 && burst < 5) for (let i = 0; i < 70; i++) {
      const a = i * 2.4, k = burst / 5, w = view.windows[i % (view.windows.length || 1)];
      if (w) glow(w.x + Math.cos(a) * 60 + Math.sin(k * 5 + i) * 26, w.y - (90 + (i % 9) * 46) * Math.sqrt(k), 3 + (i % 4) * 1.6, (1 - k) * 0.9);
    }
    c.globalCompositeOperation = "source-over"; c.globalAlpha = 1;
  };
}

/** Top edge and height as a share of the picture, speed in pixels a second, strength. */
const MIST = [[0.5, 0.34, 15, 0.3], [0.64, 0.42, 30, 0.42]] as const;

let dot: HTMLCanvasElement | undefined;
function spark() {
  if (dot) return dot;
  dot = document.createElement("canvas"); dot.width = dot.height = 32;
  const c = dot.getContext("2d")!, g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, "#fff2c4"); g.addColorStop(0.25, "#ffc65acc"); g.addColorStop(1, "#ff9a2a00");
  c.fillStyle = g; c.fillRect(0, 0, 32, 32);
  return dot;
}

/**
 * The living evening: flags, stars, meteors, mist, lamps, dust, fireflies and the camel, on one canvas.
 * It draws 25 times a second, stops when it is out of sight, and shows one still picture for reduced motion.
 */
export function Ambient({ view: name, celebrate = false, className = "" }: { view: ViewName; celebrate?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const party = useRef(celebrate);
  useEffect(() => { party.current = celebrate; }, [celebrate]);
  useEffect(() => {
    const canvas = ref.current!, c = canvas.getContext("2d");
    if (!c) return;
    const view: View = VIEWS[name], still = matchMedia("(prefers-reduced-motion: reduce)");
    let seen = false, frame = 0, last = 0, clock = 0, since = -1, slow = 0;
    let few = innerWidth < 700 || (navigator.hardwareConcurrency ?? 8) <= 4;
    let paint = painter(view, null, null, few), image: HTMLImageElement | null = null, mist: HTMLImageElement | null = null;
    const redo = () => { paint = painter(view, image?.complete ? image : null, mist?.complete ? mist : null, few); };
    const size = () => {
      const width = Math.min(1440, canvas.clientWidth * Math.min(devicePixelRatio, 1.25));
      if (!width) return;
      canvas.width = width; canvas.height = (width * view.h) / view.w;
      c.setTransform(width / view.w, 0, 0, width / view.w, 0, 0);
      paint(c, clock, -1);
    };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const gap = now - last;
      if (gap < (isLite() ? 62 : 40)) return;
      last = now; clock += Math.min(gap, 100) / 1000;
      if (party.current && since < 0) since = clock; else if (!party.current) since = -1;
      const start = performance.now();
      paint(c, clock, since < 0 ? -1 : clock - since);
      // A slow device keeps the camel and the flags, with fewer sparks
      if (!few && performance.now() - start > 9 && ++slow > 20) { few = true; redo(); }
    };
    const run = () => {
      cancelAnimationFrame(frame);
      if (seen && !document.hidden && !still.matches) frame = requestAnimationFrame(tick); else paint(c, clock, -1);
    };
    const look = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !mist) load(); run(); });
    const load = () => {
      const done = () => { redo(); run(); };
      mist = new Image(); mist.onload = done; mist.src = "/scene/mist-1024.webp";
      if (view.camel) { image = new Image(); image.onload = done; image.src = "/scene/camel-1620.webp"; }
    };
    const resize = new ResizeObserver(size);
    look.observe(canvas); resize.observe(canvas);
    document.addEventListener("visibilitychange", run); still.addEventListener("change", run);
    return () => { cancelAnimationFrame(frame); look.disconnect(); resize.disconnect(); document.removeEventListener("visibilitychange", run); still.removeEventListener("change", run); };
  }, [name]);
  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none ${className}`} />;
}
