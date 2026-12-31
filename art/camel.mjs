// Draws the walking camel and its handler as a sprite sheet. Our own artwork: every shape is in this file.
// Usage: node camel.mjs <out dir>   (needs sharp)
import { createRequire } from 'node:module';
const sharp = createRequire(process.env.SHARP_FROM ?? import.meta.url)('sharp');
const N = 24, W = 360, H = 236, G = 222, TAU = Math.PI * 2, out = process.argv[2];
const f = (n) => n.toFixed(2);
const ease = (t) => t * t * (3 - 2 * t);
/** Foot path: slides back on the ground, then lifts and swings forward. */
function foot(ph, x, stride, lift, duty = .64) {
  ph = ((ph % 1) + 1) % 1;
  if (ph < duty) return [x + stride * (.5 - ph / duty), G, 0];
  const t = (ph - duty) / (1 - duty);
  return [x + stride * (ease(t) - .5), G - lift * Math.sin(Math.PI * t), Math.sin(Math.PI * t)];
}
/** Two-part leg. bend = 1 puts the joint forward, -1 backward. */
function joint([hx, hy], [fx, fy], a, b, bend) {
  const dx = fx - hx, dy = fy - hy, d = Math.min(Math.hypot(dx, dy), a + b - .2), u = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(a * a - u * u, 0));
  const ux = dx / Math.hypot(dx, dy), uy = dy / Math.hypot(dx, dy);
  return [hx + ux * u + uy * h * bend, hy + uy * u - ux * h * bend];
}
/** A limb that gets thinner: widths at the top, the joint and the end. */
function limb(p, q, r, w0, w1, w2, fill) {
  const part = (a, b, u, v) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / l / 2, y = (b[0] - a[0]) / l / 2; return `<path d="M${f(a[0] + x * u)} ${f(a[1] + y * u)}L${f(b[0] + x * v)} ${f(b[1] + y * v)}L${f(b[0] - x * v)} ${f(b[1] - y * v)}L${f(a[0] - x * u)} ${f(a[1] - y * u)}z" fill="${fill}"/>`; };
  return part(p, q, w0, w1) + part(q, r, w1 * .86, w2) + `<circle cx="${f(q[0])}" cy="${f(q[1])}" r="${w1 * .52}" fill="${fill}"/>`;
}
function camelLeg(ph, x, y, front, far) {
  const c = far ? '#5b3a41' : '#b57a5a', F = foot(ph, x + (front ? 3 : -5), 58, front ? 11 : 9), ankle = [F[0] - 1 - F[2] * 4, F[1] - 8];
  const j = joint([x, y], ankle, front ? 45 : 47, front ? 45.5 : 49, front ? 1 : -1), b = front ? .3 + F[2] * .7 : .75;
  const k = [(x + ankle[0]) / 2 * (1 - b) + j[0] * b, (y + ankle[1]) / 2 * (1 - b) + j[1] * b];
  return limb([x, y], k, ankle, front ? 20 : 30, front ? 10.5 : 11, 6.8, c) + `<path d="M${f(ankle[0] - 3.4)} ${f(ankle[1] - 1)}L${f(F[0] - 6)} ${f(F[1])}h13q0-5-7-8z" fill="${far ? '#4a2f38' : '#7d5142'}" transform="rotate(${f(F[2] * 24)} ${f(ankle[0])} ${f(ankle[1])})"/>`
    + (far ? '' : `<path d="M${f(ankle[0] - 4)} ${f(ankle[1] - 4)}h8" stroke="#ffcf5b" stroke-width="2.4"/>`);
}
function frame(i) {
  const p = i / N, a = TAU * p, bob = 1.7 * Math.sin(a * 2 + .6), nod = 3.2 * Math.sin(a * 2 - .7), sway = Math.sin(a * 2 - .9), m = 1.6 * Math.cos(a * 2);
  const hx = 243 + nod * .8, hy = 58 + bob + nod;
  // the handler, a step ahead
  const mx = 312, my = G - 60 + m, sw = Math.sin(a);
  const manLeg = (ph, far) => { const F = foot(ph, mx, 46, 7, .6), an = [F[0] - 1.5, F[1] - 4], h = [mx + (far ? 1 : -1), my + 1], j = joint(h, an, 29, 28.5, 1), k = [(j[0] * 2 + (h[0] + an[0]) / 2) / 3, (j[1] * 2 + (h[1] + an[1]) / 2) / 3];
    return limb(h, k, an, 13, 10.5, 6.5, far ? '#a9909c' : '#ead9cf') + `<path d="M${f(F[0] - 5.5)} ${f(F[1])}h13.5q2-3.4-1-4.4l-5.4.6-2.6-2.4h-3.6z" fill="${far ? '#5a2430' : '#8d2f35'}" transform="rotate(${f(F[2] * 16)} ${f(an[0])} ${f(an[1])})"/>`; };
  const hand = [mx - 21, my - 23 + m * .4], front = [mx + 11 + sw * 7, my - 6 - Math.abs(sw) * 2];
  const rope = `<path d="M${f(hx + 27)} ${f(hy + 10)}Q${f((hx + hand[0]) / 2 + 14)} ${f(hy + 62 + sway * 2)} ${f(hand[0])} ${f(hand[1])}" fill="none" stroke="#f2c76a" stroke-width="1.8"/>`;
  const tassels = [84, 96, 108, 120, 132, 144].map((x, j) => `<g transform="translate(${x} ${f(133 + bob + (j == 0 || j == 5 ? -3 : 0))}) rotate(${f(sway * 9 + j)})"><path d="M0 0v7" stroke="#ffd15b" stroke-width="1.6"/><path d="M-2.6 6h5.2l1 8h-7.2z" fill="${j % 2 ? '#ffd15b' : '#e8573f'}"/></g>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2}" height="${H * 2}" viewBox="0 0 ${W} ${H}"><defs>
<linearGradient id="fur" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc78e"/><stop offset=".42" stop-color="#d08f62"/><stop offset="1" stop-color="#8c5a50"/></linearGradient>
<linearGradient id="leg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#94624f"/><stop offset="1" stop-color="#a8745a"/></linearGradient>
<linearGradient id="neck" x1="0" y1="0" x2="1" y2=".5"><stop offset="0" stop-color="#eeb07a"/><stop offset="1" stop-color="#a56d56"/></linearGradient>
<linearGradient id="rug" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8412f"/><stop offset="1" stop-color="#94263a"/></linearGradient>
<linearGradient id="kurta" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff0dc"/><stop offset="1" stop-color="#c3a9b3"/></linearGradient>
<linearGradient id="pag" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb52e"/><stop offset="1" stop-color="#d8502c"/></linearGradient>
<radialGradient id="sh"><stop offset="0" stop-color="#0d0718" stop-opacity=".6"/><stop offset="1" stop-color="#0d0718" stop-opacity="0"/></radialGradient></defs>
<ellipse cx="128" cy="${G + 2}" rx="112" ry="9" fill="url(#sh)"/><ellipse cx="${mx}" cy="${G + 2}" rx="32" ry="6" fill="url(#sh)"/>
${camelLeg(p + .5, 172, 132 + bob, true, true)}${camelLeg(p + .62, 74, 130 + bob, false, true)}
<g transform="translate(0 ${f(bob)})"><path d="M54 106Q${f(42 + sway * 4)} 128 ${f(47 + sway * 7)} 150" stroke="#8a5a4b" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M${f(47 + sway * 7)} 147l-4 13 8-1z" fill="#4c2f35"/></g>
<path d="M160 ${f(100 + bob)}C178 ${f(96 + bob)} 184 ${f(118 + bob)} 199 ${f(112 + bob)}C214 ${f(105 + bob)} 216 ${f(76 + bob)} ${f(hx - 12)} ${f(hy + 1)}L${f(hx + 5)} ${f(hy + 14)}C230 ${f(98 + bob)} 230 ${f(132 + bob)} 204 ${f(141 + bob)}C190 ${f(146 + bob)} 176 ${f(150 + bob)} 164 ${f(148 + bob)}z" fill="url(#neck)"/>
<g transform="translate(0 ${f(bob)})"><path d="M50 118C48 98 60 88 78 86C90 84 96 50 113 47C131 45 136 82 152 88C172 93 186 100 188 118C189 138 176 152 154 151C130 150 112 156 88 149C66 146 52 138 50 118z" fill="url(#fur)"/><path d="M60 96C70 87 82 88 88 78" stroke="#ffd3a0" stroke-opacity=".55" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>
${camelLeg(p, 164, 134 + bob, true, false)}${camelLeg(p + .12, 70, 126 + bob, false, false)}
<g transform="translate(0 ${f(bob)})"><path d="M82 86Q92 82 96 66L132 66Q138 82 148 88L149 132Q115 142 80 130z" fill="url(#rug)"/><path d="M81 122Q115 134 149 124" stroke="#ffd15b" stroke-width="4" fill="none"/><path d="M82 92Q115 102 148 93" stroke="#1f7a6f" stroke-width="5" fill="none"/><path d="M82 98Q115 108 148 99" stroke="#fff1de" stroke-width="1.6" fill="none"/>
${[92, 104, 116, 128, 140].map((x, j) => `<path d="M${x} ${109 + (j % 4 ? 2 : 0)}l4.4 5-4.4 5-4.4-5z" fill="#ffd15b"/>`).join('')}
<path d="M88 68Q90 46 100 44Q113 52 128 43Q138 45 139 68Q113 78 88 68z" fill="#1f6b64"/><path d="M92 61Q113 70 136 60" stroke="#ffd15b" stroke-width="3" fill="none"/><circle cx="99" cy="42" r="4.4" fill="#ffd15b"/><circle cx="129" cy="41" r="4.4" fill="#ffd15b"/>
<path d="M150 100Q178 112 190 128" stroke="#d8412f" stroke-width="3" fill="none"/></g>${tassels}
<g transform="translate(${f(hx)} ${f(hy)}) rotate(${f(nod * 1.6)})"><path d="M-11-12l-2-11 8 7z" fill="#a06b52"/><path d="M-14 2C-13-14 0-17 10-13C20-10 29-5 33 1C36 7 33 13 26 14C18 15 13 12 6 15C-3 19-12 14-14 2z" fill="url(#fur)"/><path d="M22 10q6 1.6 11-2" stroke="#5a363a" stroke-width="1.5" fill="none"/><path d="M4-7q4-3 8 0" stroke="#3a2228" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M15-12L12 14M-10-9Q0 0 12 1" stroke="#e8573f" stroke-width="2.6" fill="none"/><circle cx="14" cy="1" r="2.6" fill="#ffd15b"/><circle cx="-4" cy="-17" r="3.8" fill="#e8573f"/><circle cx="2" cy="-18" r="3" fill="#ffd15b"/></g>
${[0, 1, 2, 3, 4].map((j) => { const t = j / 4, x = 196 + t * 24, y = 112 + 28 * Math.sin(Math.PI * (.35 + t * .5)) - t * 22 + bob; return `<circle cx="${f(x + sway * .8)}" cy="${f(y)}" r="${j == 2 ? 4.6 : 3.4}" fill="${j % 2 ? '#e8573f' : '#ffd15b'}"/>`; }).join('')}
${rope}${manLeg(p + .56, true)}
<path d="M${f(mx + 2)} ${f(my - 40)}Q${f(mx + 14)} ${f(my - 24)} ${f(front[0])} ${f(front[1])}" stroke="#b79ea9" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="${f(front[0])}" cy="${f(front[1] + 2)}" r="3.4" fill="#7d4a3d"/>
${manLeg(p + .06, false)}
<path d="M${mx - 9} ${f(my - 45)}Q${mx} ${f(my - 50)} ${mx + 9} ${f(my - 45)}L${mx + 9} ${f(my - 12)}Q${f(mx + 19 + sw * 3)} ${f(my + 8)} ${f(mx + 17 + sw * 4)} ${f(my + 20)}Q${mx} ${f(my + 27)} ${f(mx - 19 + sw * 3)} ${f(my + 20)}Q${f(mx - 16)} ${f(my + 4)} ${mx - 10} ${f(my - 12)}z" fill="url(#kurta)"/>
<path d="M${f(mx - 18 + sw * 3)} ${f(my + 17)}Q${mx} ${f(my + 24)} ${f(mx + 17 + sw * 4)} ${f(my + 17)}" stroke="#d8412f" stroke-width="2.6" fill="none"/><path d="M${mx - 10} ${f(my - 12)}Q${mx} ${f(my - 8)} ${mx + 10} ${f(my - 13)}" stroke="#d8412f" stroke-width="6.5" fill="none"/><path d="M${mx - 6} ${f(my - 9)}q-5 9-2 ${f(17 + sway * 2)}" stroke="#d8412f" stroke-width="4" fill="none"/><path d="M${mx + 3} ${f(my - 46)}L${mx - 7} ${f(my - 15)}" stroke="#1f7a6f" stroke-width="3"/>
<path d="M${mx - 5} ${f(my - 41)}Q${mx - 20} ${f(my - 34)} ${f(hand[0])} ${f(hand[1])}" stroke="#f3e2d2" stroke-width="7.4" fill="none" stroke-linecap="round"/><circle cx="${f(hand[0])}" cy="${f(hand[1])}" r="3.5" fill="#8d5545"/>
<path d="M${mx - 3} ${f(my - 55)}h7v10h-7z" fill="#7d4a3d"/><path d="M${mx - 7} ${f(my - 66)}q0 14 8 14 8 0 8-8l2.4-1.6-2.4-4z" fill="#955c48"/><path d="M${mx + 3} ${f(my - 57)}q5-2.6 8.6.6 2-.2 3-2.6" stroke="#22131c" stroke-width="2.3" fill="none" stroke-linecap="round"/><circle cx="${mx + 5}" cy="${f(my - 62)}" r="1.1" fill="#22131c"/>
<path d="M${mx - 9} ${f(my - 71)}Q${f(mx - 24)} ${f(my - 62)} ${f(mx - 17 + sway * 3)} ${f(my - 42)}l7-2Q${f(mx - 14)} ${f(my - 58)} ${mx - 5} ${f(my - 66)}z" fill="#d8502c"/>
<path d="M${mx - 12} ${f(my - 66)}Q${mx - 15} ${f(my - 80)} ${mx} ${f(my - 82)}Q${mx + 15} ${f(my - 81)} ${mx + 12} ${f(my - 67)}Q${mx} ${f(my - 61)} ${mx - 12} ${f(my - 66)}z" fill="url(#pag)"/><path d="M${mx - 12} ${f(my - 70)}Q${mx} ${f(my - 82)} ${mx + 11} ${f(my - 76)}M${mx - 11} ${f(my - 66)}Q${mx + 2} ${f(my - 76)} ${mx + 13} ${f(my - 71)}" stroke="#b83a28" stroke-width="1.8" fill="none"/><path d="M${mx + 4} ${f(my - 81)}q4-9 9-7-1 6-6 9z" fill="#ffd15b"/>
</svg>`;
}
const cells = await Promise.all([...Array(N)].map(async (_, i) => ({ input: await sharp(Buffer.from(frame(i))).png().toBuffer(), left: (i % 6) * W * 2, top: (i / 6 | 0) * H * 2 })));
const sheet = await sharp({ create: { width: W * 12, height: H * 8, channels: 4, background: '#0000' } }).composite(cells).png().toBuffer();
// Dusk: everything gets a little of the purple evening air
const dusk = await sharp(sheet).composite([{ input: { create: { width: W * 12, height: H * 8, channels: 4, background: { r: 62, g: 34, b: 78, alpha: .1 } } }, blend: 'atop' }]).png().toBuffer();
await sharp(dusk).resize(W * 6 * .75).webp({ quality: 68, alphaQuality: 75, effort: 6 }).toFile(`${out}/camel-1620.webp`);
await sharp({ create: { width: 1440, height: 944, channels: 3, background: '#5a3a4e' } }).composite([0, 6, 12, 18].map((i, k) => ({ input: cells[i].input, left: (k % 2) * 720, top: (k >> 1) * 472 }))).png().toFile(`${out}/preview.png`);
