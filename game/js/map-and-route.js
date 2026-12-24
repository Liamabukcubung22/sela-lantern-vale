import { G, VIEW, panel, outlinedText, toast, fogRevealed } from './save-and-state.js';
import {
WORLD, REGIONS, ROAD_PATHS, ROAD_NODES, LANDMARKS, LANTERNS, HOUSES,
QUEST_STEPS, riverX, RIVER_HALF, clamp, dist,
} from './world-data.js';
import { sfx } from './audio-synth.js';
export function computeRoute(fromX, fromY, toX, toY) {
const nearestNode = (x, y) => {
let best = 0, bestD = 1e18;
ROAD_NODES.forEach((node, i) => {
const d = dist(x, y, node.x, node.y);
if (d < bestD) { bestD = d; best = i; }
});
return best;
};
const start = nearestNode(fromX, fromY), goal = nearestNode(toX, toY);
const distTo = new Array(ROAD_NODES.length).fill(Infinity);
const prev = new Array(ROAD_NODES.length).fill(-1), done = new Set();
distTo[start] = 0;
while (done.size < ROAD_NODES.length) {
let u = -1, best = Infinity;
for (let i = 0; i < ROAD_NODES.length; i++) {
if (!done.has(i) && distTo[i] < best) { best = distTo[i]; u = i; }
}
if (u === -1 || u === goal) break;
done.add(u);
for (const link of ROAD_NODES[u].links) {
if (distTo[u] + link.w < distTo[link.to]) {
distTo[link.to] = distTo[u] + link.w; prev[link.to] = u;
}
}
}
const nodes = [];
for (let cur = goal; cur !== -1; cur = prev[cur]) {
nodes.unshift(ROAD_NODES[cur]);
if (cur === start) break;
}
return [{ x: fromX, y: fromY }, ...nodes, { x: toX, y: toY }];
}
export function currentObjective() {
if (G.waypoint) return { x: G.waypoint.x, y: G.waypoint.y, label: 'Waypoint' };
const step = QUEST_STEPS[Math.min(G.quest, QUEST_STEPS.length - 1)];
return { x: step.x, y: step.y, label: step.title };
}
let routeRefreshT = 0;
export function updateRoute(dt) {
routeRefreshT -= dt;
if (routeRefreshT > 0) return;
routeRefreshT = 0.8;
G.routeTarget = currentObjective();
G.route = computeRoute(G.player.x, G.player.y, G.routeTarget.x, G.routeTarget.y);
}
export function routeDistance() {
let total = 0;
for (let i = 0; i + 1 < G.route.length; i++) {
total += dist(G.route[i].x, G.route[i].y, G.route[i + 1].x, G.route[i + 1].y);
}
return Math.round(total / 10) * 10;
}
const PARCHMENT = { highlands: '#a8b88a', orchard: '#c2cc92', town: '#cdd29a', quarry: '#d3b48e', marsh: '#9db8a2', meadow: '#bcc794' };
function drawWorldMini(ctx, x, y, w, h, o = {}) {
const sx = (wx) => x + (wx / WORLD.w) * w, sy = (wy) => y + (wy / WORLD.h) * h;
ctx.save();
ctx.beginPath(); ctx.roundRect(x, y, w, h, o.radius || 12); ctx.clip();
ctx.fillStyle = o.parchment ? '#e8d8ae' : '#5d7d4a'; ctx.fillRect(x, y, w, h);
for (const region of [...REGIONS].reverse()) {
ctx.fillStyle = o.parchment ? PARCHMENT[region.id] : region.ground;
ctx.globalAlpha = o.parchment ? 0.85 : 0.95;
ctx.beginPath();
ctx.roundRect(sx(region.x), sy(region.y), (region.w / WORLD.w) * w, (region.h / WORLD.h) * h, 18);
ctx.fill();
}
ctx.globalAlpha = 1;
ctx.strokeStyle = o.parchment ? '#6a9ec2' : '#4a90c2';
ctx.lineWidth = Math.max(3, (RIVER_HALF * 2 / WORLD.w) * w);
ctx.lineCap = 'round'; ctx.beginPath();
for (let wy = 0; wy <= WORLD.h; wy += 90) {
if (wy === 0) ctx.moveTo(sx(riverX(wy)), sy(wy)); else ctx.lineTo(sx(riverX(wy)), sy(wy));
}
ctx.stroke();
ctx.strokeStyle = o.parchment ? '#b89a68' : '#d3b57e';
ctx.lineWidth = o.parchment ? 4.5 : 3; ctx.lineJoin = 'round';
for (const path of ROAD_PATHS) {
ctx.beginPath();
path.forEach(([wx, wy], i) => { if (i === 0) ctx.moveTo(sx(wx), sy(wy)); else ctx.lineTo(sx(wx), sy(wy)); });
ctx.stroke();
}
if (o.parchment) {
ctx.fillStyle = '#8a6a44';
for (const house of HOUSES) ctx.fillRect(sx(house.x) - 3, sy(house.y) - 3, 6, 6);
}
if (G.route.length > 1) {
for (const [colour, width] of [['rgba(24,28,48,0.85)', o.parchment ? 7 : 5], ['#ffffff', o.parchment ? 4.4 : 3.2]]) {
ctx.strokeStyle = colour; ctx.lineWidth = width;
ctx.setLineDash([1, o.parchment ? 13 : 10]); ctx.lineCap = 'round'; ctx.beginPath();
G.route.forEach((pt, i) => { if (i === 0) ctx.moveTo(sx(pt.x), sy(pt.y)); else ctx.lineTo(sx(pt.x), sy(pt.y)); });
ctx.stroke();
}
ctx.setLineDash([]);
}
LANTERNS.forEach((lantern, i) => {
const lit = G.lit[i];
ctx.fillStyle = lit ? '#ffca6a' : 'rgba(90,95,110,0.75)';
ctx.beginPath(); ctx.arc(sx(lantern.x), sy(lantern.y), lit ? (o.parchment ? 4.4 : 3.2) : 2.4, 0, Math.PI * 2); ctx.fill();
if (lit) {
ctx.strokeStyle = 'rgba(255,180,80,0.65)'; ctx.lineWidth = 1.6;
ctx.beginPath(); ctx.arc(sx(lantern.x), sy(lantern.y), o.parchment ? 8 : 6, 0, Math.PI * 2); ctx.stroke();
}
});
if (o.fog) {
const cellW = (90 / WORLD.w) * w, cellH = (90 / WORLD.h) * h;
ctx.fillStyle = 'rgba(74,72,88,0.82)';
for (let cx = 0; cx < WORLD.w / 90; cx++) {
for (let cy = 0; cy < WORLD.h / 90; cy++) {
if (!G.fog.has(`${cx},${cy}`)) ctx.fillRect(x + cx * cellW - 0.5, y + cy * cellH - 0.5, cellW + 1, cellH + 1);
}
}
}
for (const lm of LANDMARKS) {
if (o.parchment && !G.discovered.has(lm.id) && !fogRevealed(lm.x, lm.y)) continue;
drawLandmarkIcon(ctx, lm.icon, sx(lm.x), sy(lm.y), o.parchment ? 1.15 : 0.8);
if (o.parchment) {
outlinedText(ctx, lm.name, sx(lm.x), sy(lm.y) + 24, {
font: 'bold 15.5px Georgia, serif', align: 'center',
fill: '#3a2f1e', stroke: 'rgba(248,238,210,0.92)', lineWidth: 3.5,
});
}
}
const target = G.routeTarget || currentObjective();
drawObjectivePin(ctx, sx(target.x), sy(target.y), o.parchment ? 1.25 : 1);
if (G.waypoint) {
ctx.strokeStyle = '#c65b7c'; ctx.lineWidth = 3;
ctx.beginPath(); ctx.arc(sx(G.waypoint.x), sy(G.waypoint.y), 11, 0, Math.PI * 2); ctx.stroke();
}
const angle = G.mounted === 'cart' ? G.cart.angle : G.mounted === 'boat' ? G.boat.angle
: Math.atan2(G.player.vy, G.player.vx) || -Math.PI / 2;
ctx.save(); ctx.translate(sx(G.player.x), sy(G.player.y)); ctx.rotate(angle);
ctx.fillStyle = '#ffffff'; ctx.strokeStyle = 'rgba(16,18,32,0.9)'; ctx.lineWidth = 2;
ctx.beginPath();
ctx.moveTo(11, 0); ctx.lineTo(-8, -7); ctx.lineTo(-4, 0); ctx.lineTo(-8, 7);
ctx.fill(); ctx.stroke(); ctx.restore();
ctx.restore();
ctx.strokeStyle = o.parchment ? '#8a6a44' : 'rgba(255,217,138,0.85)';
ctx.lineWidth = o.parchment ? 4 : 2.6;
ctx.beginPath(); ctx.roundRect(x, y, w, h, o.radius || 12); ctx.stroke();
}
export function drawObjectivePin(ctx, x, y, s = 1) {
ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
ctx.fillStyle = '#ffca6a'; ctx.strokeStyle = 'rgba(16,18,32,0.9)'; ctx.lineWidth = 2;
ctx.beginPath();
ctx.moveTo(0, 4); ctx.lineTo(-9, -14); ctx.quadraticCurveTo(0, -22, 9, -14);
ctx.fill(); ctx.stroke();
ctx.fillStyle = '#7a4a1e'; ctx.beginPath(); ctx.arc(0, -13, 3.6, 0, Math.PI * 2); ctx.fill();
ctx.restore();
}
function drawLandmarkIcon(ctx, icon, x, y, s) {
ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
ctx.fillStyle = '#3a2f4a'; ctx.strokeStyle = '#3a2f4a'; ctx.lineWidth = 2.4;
if (icon === 'tower') {
ctx.beginPath(); ctx.moveTo(-6, 10); ctx.lineTo(-3.5, -12); ctx.lineTo(3.5, -12); ctx.lineTo(6, 10); ctx.fill();
ctx.fillStyle = '#ffca6a'; ctx.beginPath(); ctx.arc(0, -15, 4.6, 0, Math.PI * 2); ctx.fill();
} else if (icon === 'arch') {
ctx.fillRect(-13, -9, 26, 4);
for (const dx of [-11, -4, 3, 10]) ctx.fillRect(dx, -5, 3.4, 13);
} else if (icon === 'mill') {
ctx.beginPath(); ctx.moveTo(-5, 10); ctx.lineTo(-2.5, -8); ctx.lineTo(2.5, -8); ctx.lineTo(5, 10); ctx.fill();
ctx.beginPath();
for (let i = 0; i < 4; i++) {
const a = i * Math.PI / 2 + 0.6;
ctx.moveTo(0, -10); ctx.lineTo(Math.cos(a) * 11, -10 + Math.sin(a) * 11);
}
ctx.stroke();
} else if (icon === 'bell') {
ctx.beginPath(); ctx.arc(0, -2, 8, Math.PI, 0); ctx.lineTo(10, 8); ctx.lineTo(-10, 8); ctx.fill();
ctx.beginPath(); ctx.arc(0, 11, 2.6, 0, Math.PI * 2); ctx.fill();
} else if (icon === 'chimney') {
for (const [dx, h] of [[-8, 15], [0, 20], [8, 17]]) ctx.fillRect(dx - 3, 10 - h, 6, h);
ctx.fillStyle = '#e86a2e'; ctx.beginPath(); ctx.arc(0, -12, 3, 0, Math.PI * 2); ctx.fill();
} else if (icon === 'rock') {
ctx.beginPath(); ctx.ellipse(0, 4, 14, 8, -0.1, Math.PI, 0); ctx.fill();
} else if (icon === 'circle') {
for (let i = 0; i < 5; i++) {
const a = (i / 5) * Math.PI * 2;
ctx.fillRect(Math.cos(a) * 9 - 2, Math.sin(a) * 6 - 6, 4, 11);
}
} else if (icon === 'gate') {
ctx.fillRect(-11, -11, 4.5, 21); ctx.fillRect(6.5, -11, 4.5, 21); ctx.fillRect(-13, -14, 26, 4);
}
ctx.restore();
}
export const MINIMAP = { x: VIEW.w - 252, y: 104, w: 232, h: 168 };
export function drawMinimap(ctx) {
const { x, y, w, h } = MINIMAP;
ctx.fillStyle = 'rgba(16,20,38,0.55)';
ctx.beginPath(); ctx.roundRect(x - 7, y - 7, w + 14, h + 14, 16); ctx.fill();
drawWorldMini(ctx, x, y, w, h, { radius: 10 });
outlinedText(ctx, 'N', x + w / 2, y - 18, { font: 'bold 17px Georgia, serif', align: 'center', fill: '#ffd98a' });
ctx.fillStyle = '#ffd98a'; ctx.beginPath();
ctx.moveTo(x + w / 2, y - 6); ctx.lineTo(x + w / 2 - 5, y + 3); ctx.lineTo(x + w / 2 + 5, y + 3); ctx.fill();
}
export const FULLMAP = { x: 130, y: 108, w: 1020, h: 540 };
export function drawFullMap(ctx) {
const { x, y, w, h } = FULLMAP;
ctx.fillStyle = 'rgba(10,12,26,0.62)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
panel(ctx, x - 22, y - 58, w + 44, h + 118, 'rgba(40,34,28,0.97)');
outlinedText(ctx, 'The Lantern Vale', x, y - 30, { font: 'bold 31px Georgia, serif', fill: '#ffd98a' });
outlinedText(ctx, 'Click: set waypoint · click a gold great-lantern: fast travel · right-click: clear · M/Esc close',
x + w, y - 30, { font: '15.5px Georgia, serif', align: 'right', fill: '#e8dcc0' });
drawWorldMini(ctx, x, y, w, h, { parchment: true, fog: true, radius: 14 });
for (const [name, wx, wy] of [
['PINEFALL HIGHLANDS', 760, 300], ['SUNKEN ORCHARD', 2720, 330],
['LANTERN TOWN', 700, 2050], ['EMBER QUARRY', 2920, 1160], ['REEDWATER MARSH', 2850, 2350],
]) {
outlinedText(ctx, name, x + (wx / WORLD.w) * w, y + (wy / WORLD.h) * h, {
font: 'bold 17px Georgia, serif', align: 'center',
fill: 'rgba(74,58,36,0.95)', stroke: 'rgba(248,238,210,0.85)', lineWidth: 3.5,
});
}
outlinedText(ctx,
`Route-lanterns lit ${G.lit.filter(Boolean).length}/${LANTERNS.length} · Landmarks found ${G.discovered.size}/8 · Gold dots are lit lanterns, white dots trace your road route`,
x + w / 2, y + h + 34, { font: '16.5px Georgia, serif', align: 'center', fill: '#e8dcc0' });
}
export function handleMapClick(mx, my, rightButton) {
const { x, y, w, h } = FULLMAP;
if (mx < x || mx > x + w || my < y || my > y + h) return;
if (rightButton) { G.waypoint = null; toast('Waypoint cleared'); routeRefreshT = 0; return; }
const wx = ((mx - x) / w) * WORLD.w, wy = ((my - y) / h) * WORLD.h;
for (const lantern of LANTERNS) {
if (lantern.tag === 'great' && G.lit[lantern.id] && dist(wx, wy, lantern.x, lantern.y) < 130) {
G.player.x = lantern.x + 46; G.player.y = lantern.y + 34;
G.mounted = 'none'; G.cam.x = G.player.x; G.cam.y = G.player.y; G.panel = null;
toast('The great lanterns carry you across the vale', '#ffd98a');
sfx.bell(); routeRefreshT = 0;
return;
}
}
G.waypoint = { x: clamp(wx, 80, WORLD.w - 80), y: clamp(wy, 110, WORLD.h - 80) };
toast('Waypoint set — follow the white dotted route', '#ffd98a');
sfx.ui(); routeRefreshT = 0;
}
export function drawCompass(ctx, now) {
const cx = VIEW.w / 2, y = 40, w = 430;
ctx.fillStyle = 'rgba(16,20,38,0.62)';
ctx.beginPath(); ctx.roundRect(cx - w / 2, y - 21, w, 42, 21); ctx.fill();
ctx.strokeStyle = 'rgba(255,217,138,0.7)'; ctx.lineWidth = 2; ctx.stroke();
const target = G.routeTarget || currentObjective();
const bearing = Math.atan2(target.x - G.player.x, -(target.y - G.player.y));
ctx.save();
ctx.beginPath(); ctx.roundRect(cx - w / 2 + 4, y - 19, w - 8, 38, 19); ctx.clip();
for (const [label, angle] of [['N', 0], ['NE', Math.PI / 4], ['E', Math.PI / 2], ['SE', 3 * Math.PI / 4],
['S', Math.PI], ['SW', -3 * Math.PI / 4], ['W', -Math.PI / 2], ['NW', -Math.PI / 4]]) {
let rel = angle - bearing;
while (rel > Math.PI) rel -= Math.PI * 2;
while (rel < -Math.PI) rel += Math.PI * 2;
const px = cx + (rel / Math.PI) * (w / 2);
if (px < cx - w / 2 + 16 || px > cx + w / 2 - 16) continue;
outlinedText(ctx, label, px, y + 1, {
font: `bold ${label.length === 1 ? 19 : 14}px Georgia, serif`,
align: 'center', fill: label === 'N' ? '#ffd98a' : '#e8ecfa',
});
}
ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.6; ctx.beginPath();
for (let i = -8; i <= 8; i++) {
ctx.moveTo(cx + i * (w / 16), y + 11); ctx.lineTo(cx + i * (w / 16), y + 16);
}
ctx.stroke(); ctx.restore();
ctx.save(); ctx.translate(cx, y - 4);
const pulse = 1 + Math.sin(now * 4) * 0.14; ctx.scale(pulse, pulse);
drawObjectivePin(ctx, 0, 8, 0.95); ctx.restore();
outlinedText(ctx, `${Math.round(dist(G.player.x, G.player.y, target.x, target.y) / 10) * 10} m`,
cx, y + 34, { font: 'bold 15px Georgia, serif', align: 'center', fill: '#ffe9b0' });
}
export function drawEdgeMarker(ctx, now) {
const target = G.routeTarget || currentObjective(), z = G.cam.zoom;
const sx = (target.x - G.cam.x) * z + VIEW.w / 2;
const sy = (target.y - G.cam.y) * z + (VIEW.h + VIEW.horizon) / 2;
if (sx > 60 && sx < VIEW.w - 60 && sy > VIEW.horizon + 50 && sy < VIEW.h - 60) {
drawObjectivePin(ctx, sx, sy - 66 + Math.sin(now * 3.6) * 6, 1.3);
return;
}
const angle = Math.atan2(sy - (VIEW.h + VIEW.horizon) / 2, sx - VIEW.w / 2);
const ex = clamp(sx, 56, VIEW.w - 56), ey = clamp(sy, VIEW.horizon + 52, VIEW.h - 64);
ctx.save(); ctx.translate(ex, ey); ctx.rotate(angle);
ctx.fillStyle = '#ffca6a'; ctx.strokeStyle = 'rgba(16,18,32,0.9)'; ctx.lineWidth = 2.2;
ctx.beginPath();
ctx.moveTo(20, 0); ctx.lineTo(-8, -12); ctx.lineTo(-3, 0); ctx.lineTo(-8, 12);
ctx.fill(); ctx.stroke(); ctx.restore();
drawObjectivePin(ctx, ex, ey - 26 + Math.sin(now * 3.6) * 3, 1.05);
}
