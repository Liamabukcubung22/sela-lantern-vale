import { G, VIEW, toast } from './save-and-state.js';
import { clamp, lerp } from './world-data.js';
export const DAY_SECONDS = 360;
export const sunHeight = () => Math.sin((G.time - 0.25) * Math.PI * 2);
export const darkness = () => clamp(0.4 - sunHeight() * 0.62, 0, 0.78);
export const isNight = () => darkness() > 0.45;
export function clockLabel() {
const total = G.time * 24, hours = Math.floor(total);
const label = [[4.5, 'Deep night'], [6.5, 'Dawn'], [10.5, 'Morning'], [14.5, 'Midday'],
[17.5, 'Afternoon'], [19.5, 'Golden hour'], [21, 'Dusk'], [24, 'Night']]
.find(([until]) => total < until)[1];
return { text: `${String(hours).padStart(2, '0')}:${String(Math.floor((total - hours) * 60)).padStart(2, '0')}`, label };
}
const SKY_KEYS = [
[0.0, '#101735', '#1d2a52', '#31406e'], [0.22, '#1c2a55', '#3a4a7d', '#7d6a8e'],
[0.27, '#4a6fa5', '#c98a6b', '#ffd98a'], [0.36, '#5f9fd6', '#9fd0ee', '#e8f4f8'],
[0.5, '#4f97d8', '#a5d8f2', '#eef8fc'], [0.66, '#5f9fd6', '#a8cfe8', '#f2e8c8'],
[0.74, '#5a6fae', '#d98a5f', '#ffbe78'], [0.79, '#2c3560', '#7d5a7d', '#e88a5f'],
[0.86, '#141c3d', '#26335c', '#3d4a7d'], [1.0, '#101735', '#1d2a52', '#31406e'],
];
const mixHex = (a, b, t) => {
const ca = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
const cb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
return `rgb(${ca.map((v, i) => Math.round(lerp(v, cb[i], t))).join(',')})`;
};
export function skyPalette() {
for (let i = 0; i + 1 < SKY_KEYS.length; i++) {
const [t0, top0, mid0, glow0] = SKY_KEYS[i], [t1, top1, mid1, glow1] = SKY_KEYS[i + 1];
if (G.time >= t0 && G.time <= t1) {
const k = (G.time - t0) / Math.max(0.0001, t1 - t0);
return { top: mixHex(top0, top1, k), mid: mixHex(mid0, mid1, k), glow: mixHex(glow0, glow1, k) };
}
}
return { top: '#4f97d8', mid: '#a5d8f2', glow: '#eef8fc' };
}
export const goldenGrade = () => {
const h = sunHeight();
return clamp(1 - Math.abs(h) * 2.6, 0, 1) * (h > -0.25 ? 1 : 0);
};
const WEATHERS = ['clear', 'clear', 'wind', 'rain', 'clear', 'mist'];
let weatherIndex = 0;
export function updateDayNight(dt) {
const before = G.time;
G.time += dt / DAY_SECONDS;
if (G.time >= 1) { G.time -= 1; G.day++; toast(`Day ${G.day} in the Lantern Vale`, '#ffd98a'); }
if (before < 0.75 && G.time >= 0.75) toast('Dusk — light the route-lanterns', '#ffb37d');
if (before < 0.27 && G.time >= 0.27) toast('Dawn breaks over the vale', '#ffe9b0');
G.weatherT -= dt;
if (G.weatherT <= 0) {
weatherIndex = (weatherIndex + 1 + Math.floor(Math.random() * 2)) % WEATHERS.length;
G.weather = WEATHERS[weatherIndex];
G.weatherT = 55 + Math.random() * 65;
if (G.weather === 'rain') toast('Rain sweeps the vale', '#a8cfe8');
if (G.weather === 'wind') toast('A fair wind fills the sails', '#cfe8c8');
if (G.weather === 'mist') toast('Mist gathers on the marsh', '#cfd8e8');
}
if (G.player && G.mode === 'play') {
G.player.oil = clamp(G.player.oil - dt * (isNight() ? 0.55 : 0.08), 0, 100);
}
}
const drops = Array.from({ length: 170 }, () => ({ x: Math.random(), y: Math.random(), v: 0.55 + Math.random() * 0.6 }));
const mistBlobs = Array.from({ length: 26 }, (_, i) => ({
x: (i * 0.173) % 1, y: 0.35 + ((i * 0.291) % 0.6), r: 90 + (i % 5) * 46, drift: 4 + (i % 4) * 3,
}));
export function drawWeather(ctx, now) {
if (G.weather === 'rain') {
ctx.strokeStyle = 'rgba(190,220,245,0.55)'; ctx.lineWidth = 1.6; ctx.beginPath();
for (const d of drops) {
const x = ((d.x + now * 0.03) % 1) * VIEW.w, y = ((d.y + now * d.v) % 1) * VIEW.h;
ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 15);
}
ctx.stroke();
ctx.fillStyle = 'rgba(120,160,200,0.10)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}
if (G.weather === 'mist' || G.weather === 'rain') {
const inMarsh = G.player && G.player.x > 2000 && G.player.y > 1650;
const alpha = G.weather === 'mist' ? (inMarsh ? 0.17 : 0.08) : 0.06;
for (const b of mistBlobs) {
const x = (((b.x + now * b.drift / 4000) % 1.2) - 0.1) * VIEW.w, y = b.y * VIEW.h;
const grad = ctx.createRadialGradient(x, y, 0, x, y, b.r);
grad.addColorStop(0, `rgba(225,235,245,${alpha})`); grad.addColorStop(1, 'rgba(225,235,245,0)');
ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(x, y, b.r, 0, Math.PI * 2); ctx.fill();
}
}
if (G.weather === 'wind') {
ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2;
for (let i = 0; i < 7; i++) {
const y = 130 + i * 82 + Math.sin(now * 1.7 + i) * 9;
const x = ((now * 190 + i * 260) % (VIEW.w + 320)) - 160;
ctx.beginPath(); ctx.moveTo(x, y);
ctx.quadraticCurveTo(x + 55, y - 13, x + 115, y); ctx.stroke();
}
}
}
export const windBoost = () => (G.weather === 'wind' ? 1.28 : G.weather === 'rain' ? 0.92 : 1);
