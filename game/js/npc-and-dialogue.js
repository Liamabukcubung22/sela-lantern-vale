import { G } from './save-and-state.js';
import { clamp, dist } from './world-data.js';
import { toScreen } from './terrain-render.js';
import { isNight } from './day-night-weather.js';
import { sfx } from './audio-synth.js';
export function updateNpcs(dt) {
const night = isNight();
for (const npc of G.npcs) {
if (npc.x0 === undefined) { npc.x0 = npc.x; npc.y0 = npc.y; }
if (G.escort && npc.id === 'fen') {
const d = dist(npc.x, npc.y, G.player.x, G.player.y);
if (d > 74) {
const speed = Math.min(196, 60 + d * 0.55);
npc.x += ((G.player.x - npc.x) / d) * speed * dt;
npc.y += ((G.player.y - npc.y) / d) * speed * dt;
npc.face = G.player.x >= npc.x ? 1 : -1;
npc.phase += dt * 8;
}
continue;
}
npc.wait -= dt;
if (npc.wait <= 0) {
npc.wait = 2.4 + Math.random() * 3.6;
const r = night ? 26 : 86;
npc.tx = (night ? npc.homeX : npc.x0) + (Math.random() - 0.5) * 2 * r;
npc.ty = (night ? npc.homeY : npc.y0) + (Math.random() - 0.5) * 2 * r * 0.7;
}
const d = dist(npc.x, npc.y, npc.tx, npc.ty);
if (d > 8) {
npc.x += ((npc.tx - npc.x) / d) * 52 * dt;
npc.y += ((npc.ty - npc.y) / d) * 52 * dt;
npc.face = npc.tx >= npc.x ? 1 : -1;
npc.phase += dt * 7.5;
}
}
}
export function nearestNpc(x, y, maxDist = 96) {
let best = null, bestD = maxDist;
for (const npc of G.npcs) {
const d = dist(x, y, npc.x, npc.y);
if (d < bestD) { bestD = d; best = npc; }
}
return best;
}
export function openDialogue(npc, pages, choices) {
G.dialogue = { npc, pages, page: 0, choices: choices || null, choiceSel: 0 };
G.panel = 'dialogue';
sfx.ui();
}
export function advanceDialogue() {
const dlg = G.dialogue;
if (!dlg) return null;
if (dlg.page < dlg.pages.length - 1) { dlg.page++; sfx.ui(); return null; }
const choice = dlg.choices && dlg.choices.length ? dlg.choices[dlg.choiceSel] : { id: 'close' };
G.dialogue = null;
if (G.panel === 'dialogue') G.panel = null;
return choice;
}
const shade = (hex, amount) => {
const n = parseInt(hex.slice(1), 16);
return `rgb(${clamp((n >> 16) + amount, 0, 255)},${clamp(((n >> 8) & 0xff) + amount, 0, 255)},${clamp((n & 0xff) + amount, 0, 255)})`;
};
let markerProvider = null;
export function setMarkerProvider(fn) { markerProvider = fn; }
export function drawNpc(ctx, npc, now) {
const z = G.cam.zoom, p = toScreen(npc.x, npc.y), night = isNight();
const moving = dist(npc.x, npc.y, npc.tx, npc.ty) > 8 || (G.escort && npc.id === 'fen');
const walk = moving ? Math.sin(npc.phase) : 0;
const bob = moving ? Math.abs(Math.cos(npc.phase)) * 2.4 : Math.sin(now * 1.8 + npc.phase);
ctx.save(); ctx.translate(p.x, p.y);
ctx.fillStyle = 'rgba(24,38,30,0.32)';
ctx.beginPath(); ctx.ellipse(2 * z, 5 * z, 17 * z, 6 * z, 0, 0, Math.PI * 2); ctx.fill();
ctx.translate(0, -bob * z); ctx.scale(npc.face * z, z);
ctx.strokeStyle = '#4a4038'; ctx.lineWidth = 7.5; ctx.lineCap = 'round'; ctx.beginPath();
ctx.moveTo(-3, -24); ctx.lineTo(-3 + walk * 11, -2);
ctx.moveTo(4, -24); ctx.lineTo(4 - walk * 11, -2); ctx.stroke();
const grad = ctx.createLinearGradient(0, -54, 0, -18);
grad.addColorStop(0, npc.coat); grad.addColorStop(1, shade(npc.coat, -34));
ctx.fillStyle = grad; ctx.beginPath();
ctx.moveTo(-12, -53); ctx.lineTo(12, -53); ctx.lineTo(15, -19);
ctx.quadraticCurveTo(0, -14, -15, -19); ctx.fill();
ctx.fillStyle = 'rgba(255,240,210,0.9)'; ctx.fillRect(-12, -32, 24, 4);
ctx.strokeStyle = shade(npc.coat, -18); ctx.lineWidth = 7; ctx.beginPath();
ctx.moveTo(-8, -47); ctx.lineTo(-14 - walk * 7, -28);
ctx.moveTo(8, -47); ctx.lineTo(15 + walk * 7, -29); ctx.stroke();
if (night) {
const flicker = 0.85 + 0.15 * Math.sin(now * 9 + npc.x);
const glow = ctx.createRadialGradient(19, -20, 0, 19, -20, 44);
glow.addColorStop(0, `rgba(255,205,110,${0.55 * flicker})`); glow.addColorStop(1, 'rgba(255,205,110,0)');
ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(19, -20, 44, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = '#ffdf9a'; ctx.beginPath(); ctx.roundRect(13, -29, 12, 16, 3); ctx.fill();
ctx.strokeStyle = '#2e2a33'; ctx.lineWidth = 1.8; ctx.strokeRect(13, -29, 12, 16);
}
ctx.fillStyle = npc.skin; ctx.beginPath(); ctx.arc(1, -64, 12, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = npc.hat;
ctx.beginPath(); ctx.ellipse(0, -72, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
ctx.beginPath(); ctx.roundRect(-9, -86, 18, 15, 6); ctx.fill();
ctx.fillStyle = '#2b2118'; ctx.beginPath(); ctx.arc(6.5, -63, 1.8, 0, Math.PI * 2); ctx.fill();
ctx.strokeStyle = '#b56a4a'; ctx.lineWidth = 1.7; ctx.beginPath();
ctx.arc(6, -57.5, 3.2, 0.15 * Math.PI, 0.75 * Math.PI); ctx.stroke();
ctx.restore();
ctx.font = `bold ${15 * Math.max(z, 0.85)}px Georgia, serif`;
ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
const w = ctx.measureText(npc.name).width + 18, ly = p.y - 104 * z;
ctx.fillStyle = 'rgba(24,28,48,0.72)';
ctx.beginPath(); ctx.roundRect(p.x - w / 2, ly - 12, w, 24, 12); ctx.fill();
ctx.fillStyle = '#ffffff'; ctx.fillText(npc.name, p.x, ly + 1);
const marker = markerProvider ? markerProvider(npc) : null;
if (marker) {
ctx.fillStyle = marker === '!' ? '#ffca6a' : '#9fe8b0';
ctx.strokeStyle = 'rgba(16,18,32,0.9)'; ctx.lineWidth = 4;
ctx.font = `bold ${30 * Math.max(z, 0.9)}px Georgia, serif`;
const my = ly - 30 + Math.sin(now * 4.2) * 4;
ctx.strokeText(marker, p.x, my); ctx.fillText(marker, p.x, my);
}
}
