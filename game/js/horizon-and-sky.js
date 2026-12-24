import { G, VIEW } from './save-and-state.js';
import { LANDMARKS, clamp, makeRng } from './world-data.js';
import { skyPalette, sunHeight, darkness } from './day-night-weather.js';
const STARS = (() => {
const rng = makeRng(20261225);
return Array.from({ length: 150 }, () => ({ x: rng(), y: rng() * 0.85, r: 0.7 + rng() * 1.5, tw: rng() * 6.28 }));
})();
const CLOUDS = (() => {
const rng = makeRng(5150);
return Array.from({ length: 12 }, () => ({ x: rng() * 1.4, y: 0.08 + rng() * 0.5, s: 0.6 + rng() * 1.1, v: 2 + rng() * 4 }));
})();
function silhouette(ctx, kind, x, baseY, s, colour) {
ctx.fillStyle = colour; ctx.strokeStyle = colour;
const rect = (dx, dy, w, h) => ctx.fillRect(x + dx * s, baseY + dy * s, w * s, h * s);
const poly = (pts) => {
ctx.beginPath();
pts.forEach(([dx, dy], i) => { if (i === 0) ctx.moveTo(x + dx * s, baseY + dy * s); else ctx.lineTo(x + dx * s, baseY + dy * s); });
ctx.fill();
};
if (kind === 'tower') {
poly([[-15, 0], [-9, -86], [9, -86], [15, 0]]);
rect(-13, -104, 26, 20);
poly([[-16, -104], [0, -126], [16, -104]]);
} else if (kind === 'arch') {
rect(-58, -46, 116, 9);
for (let i = 0; i < 5; i++) rect(-54 + i * 26, -38, 9, 38);
} else if (kind === 'mill') {
poly([[-14, 0], [-8, -62], [8, -62], [14, 0]]);
ctx.lineWidth = 5 * s; ctx.beginPath();
for (let i = 0; i < 4; i++) {
const a = i * Math.PI / 2 + 0.5;
ctx.moveTo(x, baseY - 66 * s);
ctx.lineTo(x + Math.cos(a) * 38 * s, baseY - 66 * s + Math.sin(a) * 38 * s);
}
ctx.stroke();
} else if (kind === 'chimney') {
for (let i = 0; i < 3; i++) rect(-33 + i * 26, -(52 + i * 13), 14, 52 + i * 13);
} else if (kind === 'bell') {
rect(-30, -58, 8, 58); rect(22, -58, 8, 58); rect(-36, -66, 72, 9);
ctx.beginPath(); ctx.arc(x, baseY - 34 * s, 17 * s, Math.PI, 0);
ctx.lineTo(x + 20 * s, baseY - 14 * s); ctx.lineTo(x - 20 * s, baseY - 14 * s); ctx.fill();
} else if (kind === 'rock') {
ctx.beginPath(); ctx.ellipse(x, baseY - 12 * s, 52 * s, 26 * s, -0.12, Math.PI, 0); ctx.fill();
poly([[44, -18], [68, -44], [62, -8]]);
} else if (kind === 'circle') {
for (let i = 0; i < 5; i++) rect(-47 + i * 21, -(30 + (i % 2) * 12), 10, 30 + (i % 2) * 12);
} else if (kind === 'gate') {
rect(-40, -52, 11, 52); rect(29, -52, 11, 52); rect(-44, -60, 88, 10);
ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.arc(x, baseY - 66 * s, 13 * s, 0, Math.PI * 2); ctx.stroke();
}
}
export function drawSkyAndHorizon(ctx, now) {
const pal = skyPalette(), dark = darkness();
const grad = ctx.createLinearGradient(0, 0, 0, VIEW.horizon + 46);
grad.addColorStop(0, pal.top); grad.addColorStop(0.62, pal.mid); grad.addColorStop(1, pal.glow);
ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW.w, VIEW.horizon + 46);
if (dark > 0.12) {
for (const star of STARS) {
ctx.fillStyle = `rgba(255,250,225,${clamp(dark, 0, 0.8) * (0.55 + 0.45 * Math.sin(now * 2 + star.tw))})`;
ctx.beginPath(); ctx.arc(star.x * VIEW.w, star.y * VIEW.horizon, star.r, 0, Math.PI * 2); ctx.fill();
}
}
const sunX = VIEW.w * (0.12 + 0.76 * clamp((G.time - 0.25) / 0.5, -0.2, 1.2));
const sunY = VIEW.horizon - Math.sin(clamp((G.time - 0.25) * Math.PI, -0.4, Math.PI + 0.4)) * 58 - 6;
if (sunHeight() > -0.22) {
const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 74);
glow.addColorStop(0, 'rgba(255,226,150,0.85)'); glow.addColorStop(1, 'rgba(255,226,150,0)');
ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sunX, sunY, 74, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(sunX, sunY, 17, 0, Math.PI * 2); ctx.fill();
}
if (dark > 0.25) {
const moonX = VIEW.w * (0.85 - 0.6 * ((G.time + 0.25) % 1));
ctx.fillStyle = `rgba(245,242,220,${clamp(dark, 0, 0.9)})`;
ctx.beginPath(); ctx.arc(moonX, 30, 13, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = pal.top;
ctx.beginPath(); ctx.arc(moonX + 6, 27, 11, 0, Math.PI * 2); ctx.fill();
}
for (const cloud of CLOUDS) {
const speed = G.weather === 'wind' ? cloud.v * 4 : cloud.v;
const x = (((cloud.x + now * speed / 9000) % 1.35) - 0.17) * VIEW.w, y = 12 + cloud.y * 52;
ctx.fillStyle = G.weather === 'rain' ? 'rgba(90,105,135,0.75)'
: `rgba(255,255,255,${0.5 * (1 - dark * 0.7)})`;
for (const [ox, oy, r] of [[0, 0, 26], [-24, 5, 18], [25, 5, 20], [2, -9, 19]]) {
ctx.beginPath();
ctx.ellipse(x + ox * cloud.s, y + oy * cloud.s, r * cloud.s, r * 0.52 * cloud.s, 0, 0, Math.PI * 2);
ctx.fill();
}
}
const camX = G.cam.x;
ctx.fillStyle = dark > 0.4 ? 'rgba(38,52,84,0.95)' : 'rgba(94,128,110,0.85)';
ctx.beginPath(); ctx.moveTo(0, VIEW.horizon + 8);
for (let x = 0; x <= VIEW.w; x += 64) {
const wx = camX * 0.22 + x;
ctx.lineTo(x, VIEW.horizon - 16 - 15 * Math.abs(Math.sin(wx / 310)) - 7 * Math.sin(wx / 127));
}
ctx.lineTo(VIEW.w, VIEW.horizon + 8); ctx.fill();
const silColour = dark > 0.4 ? 'rgba(22,30,58,0.96)' : 'rgba(66,92,86,0.92)';
for (const lm of LANDMARKS) {
const x = VIEW.w / 2 + ((lm.x - camX) / 3600) * VIEW.w * 1.15;
if (x < -90 || x > VIEW.w + 90) continue;
silhouette(ctx, lm.icon, x, VIEW.horizon + 6, lm.id === 'tower' ? 0.92 : 0.72, silColour);
if (lm.id === 'tower' && (G.finale || dark > 0.3)) {
const glow = ctx.createRadialGradient(x, VIEW.horizon - 82, 0, x, VIEW.horizon - 82, 44);
glow.addColorStop(0, `rgba(255,205,110,${0.75 * (0.75 + 0.25 * Math.sin(now * 7))})`);
glow.addColorStop(1, 'rgba(255,205,110,0)');
ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, VIEW.horizon - 82, 44, 0, Math.PI * 2); ctx.fill();
}
}
ctx.fillStyle = dark > 0.4 ? 'rgba(26,42,52,0.97)' : 'rgba(58,96,66,0.95)';
for (let x = -20; x < VIEW.w + 20; x += 34) {
const h = 20 + 13 * Math.abs(Math.sin((camX * 0.45 + x) / 173));
ctx.beginPath();
ctx.moveTo(x, VIEW.horizon + 10); ctx.lineTo(x + 13, VIEW.horizon + 10 - h);
ctx.lineTo(x + 26, VIEW.horizon + 10); ctx.fill();
}
}
