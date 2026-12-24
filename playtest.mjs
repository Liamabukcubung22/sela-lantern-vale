// playtest.mjs — headless playtest over CDP against the shipped game.
// Serves game/ locally, drives keyboard/mouse, plays the main quest to
// the finale, and checks cart, boat, combat, shop, craft, map, save/load
// and the day cycle. Run: node playtest.mjs   (CHROME=/path optional)

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME
  || `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`;
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const server = createServer(async (req, res) => {
  const path = req.url === '/' ? '/index.html' : req.url.split('?')[0];
  try {
    const body = await readFile(join(root, 'game', path));
    res.writeHead(200, { 'content-type': MIME[extname(path)] || 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const debugPort = 19000 + Math.floor(Math.random() * 2000);
const chrome = spawn(CHROME, [
  '--disable-gpu', '--no-sandbox', '--window-size=1280,720',
  `--remote-debugging-port=${debugPort}`, 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let ws;
for (let i = 0; i < 60 && !ws; i++) {
  try {
    const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json();
    const page = targets.find((t) => t.type === 'page');
    if (page) ws = new WebSocket(page.webSocketDebuggerUrl);
  } catch { /* chrome still starting */ }
  if (!ws) await sleep(250);
}
if (!ws) { console.error('FAIL: chrome did not start'); process.exit(1); }
await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));
let nextId = 1;
const pending = new Map();
const consoleErrors = [];
ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  if (msg.method === 'Runtime.exceptionThrown') {
    consoleErrors.push(msg.params.exceptionDetails.text || 'exception');
  }
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    consoleErrors.push(msg.params.args.map((a) => a.value || a.description).join(' '));
  }
});
const send = (method, params = {}) => new Promise((resolve) => {
  const id = nextId++;
  pending.set(id, resolve);
  ws.send(JSON.stringify({ id, method, params }));
});
async function evaluate(expression) {
  const msg = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  const result = msg.result && msg.result.result;
  if (msg.result && msg.result.exceptionDetails) {
    throw new Error(`evaluate failed: ${expression.slice(0, 90)} :: ${JSON.stringify(msg.result.exceptionDetails).slice(0, 300)}`);
  }
  return result ? result.value : undefined;
}
let passed = 0;
function check(name, condition, extra = '') {
  if (condition) { passed++; console.log(`ok ${passed} - ${name}`); }
  else { console.error(`FAIL - ${name} ${extra}`); process.exitCode = 1; }
}
const key = async (k, ms = 90) => {
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k)}}))`);
  await sleep(ms);
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keyup',{key:${JSON.stringify(k)}}))`);
  await sleep(40);
};
const holdKey = async (k, ms) => {
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(k)}}))`);
  await sleep(ms);
  await evaluate(`window.dispatchEvent(new KeyboardEvent('keyup',{key:${JSON.stringify(k)}}))`);
  await sleep(60);
};
const state = (expr) => evaluate(`(() => { const G = window.__vale; return ${expr}; })()`);
const teleport = async (x, y) => {
  await evaluate(`(() => { const G = window.__vale; G.player.x = ${x}; G.player.y = ${y}; G.player.vx = 0; G.player.vy = 0; G.cam.x = ${x}; G.cam.y = ${y}; })()`);
  await sleep(160);
};

try {
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/index.html` });
  await sleep(1600);
  check('title screen loads', await state(`G.mode === 'title'`));
  await key('Enter', 200);
  check('new game starts in Lantern Town', await state(`G.mode === 'play' && G.quest === 0`));
  const startX = await state(`G.player.x`);
  await holdKey('d', 650);
  check('WASD movement moves Sela', (await state(`G.player.x`)) > startX + 40);
  await holdKey('Shift', 10);
  await key(' ', 200);
  check('hop does not crash', await state(`G.mode === 'play'`));

  // Main quest 0: talk to Maera, accept.
  await teleport(640, 1760);
  await key('e', 250);
  check('dialogue opens with Maera', await state(`G.panel === 'dialogue'`));
  for (let i = 0; i < 6 && (await state(`G.panel === 'dialogue'`)); i++) await key('e', 220);
  check('quest advances to town lanterns', await state(`G.quest === 1`));

  // Light five town lanterns by walking to each and pressing E.
  for (let n = 0; n < 5; n++) {
    const pos = await evaluate(`(async () => {
      const { LANTERNS } = await import('./js/world-data.js');
      const G = window.__vale;
      const l = LANTERNS.find((x) => x.tag === 'town' && !G.lit[x.id]);
      return l ? [l.x, l.y] : null;
    })()`);
    await teleport(pos[0] + 30, pos[1] + 30);
    await key('e', 220);
    if (await state(`G.panel === 'dialogue'`)) {
      for (let i = 0; i < 6 && (await state(`G.panel === 'dialogue'`)); i++) await key('e', 180);
      await teleport(pos[0] + 30, pos[1] + 30);
      await key('e', 220);
    }
  }
  check('five town lanterns lit, quest advances', await state(`G.quest === 2`));

  // Cart parts, then Tilo repairs the cart.
  for (const [x, y] of [[1085, 1610], [825, 1020], [790, 2055]]) await teleport(x, y);
  check('three cart parts collected', await state(`G.partsFound.size === 3`));
  await teleport(585, 1990);
  await key('e', 250);
  for (let i = 0; i < 6 && (await state(`G.panel === 'dialogue'`)); i++) await key('e', 220);
  check('wind-cart repaired, quest crosses the vale', await state(`G.cart.repaired && G.quest === 3`));

  // Ride the cart east on the road.
  await teleport(965, 1890);
  await key('e', 250);
  check('mount wind-cart', await state(`G.mounted === 'cart'`));
  await holdKey('d', 900);
  check('cart drives', await state(`G.cart.speed > 80 || G.player.x > 1030`));
  await key('e', 250);
  check('dismount cart', await state(`G.mounted === 'none'`));

  // Sunken Bell, aqueduct lanterns, Great Lantern finale.
  await teleport(2450, 2050);
  await sleep(300);
  check('reaching the Sunken Bell advances quest', await state(`G.quest === 4`));
  for (const x of [1290, 1430, 1570, 1710]) {
    await teleport(x + 24, 772);
    await key('e', 220);
  }
  check('aqueduct line lit, quest to the tower', await state(`G.quest === 5`));
  await teleport(1800, 500);
  await key('e', 400);
  check('Great Lantern lit, festival screen', await state(`G.finale && G.mode === 'done'`));
  await key('Enter', 250);
  check('keep wandering after finale', await state(`G.mode === 'play'`));

  // Boat across the river.
  await teleport(2265, 2010);
  await key('e', 250);
  check('mount reed boat', await state(`G.mounted === 'boat'`));
  const boatStartX = await state(`G.boat.x`);
  await holdKey('a', 1400);
  check('boat poles west', (await state(`G.boat.x`)) < boatStartX - 60,
    `boat.x=${await state(`G.boat.x`)} start=${boatStartX}`);
  await evaluate(`(() => { const G = window.__vale; G.boat.x = 1740; G.boat.y = 2055; G.player.x = 1740; G.player.y = 2051; })()`);
  await sleep(150);
  await key('e', 250);
  check('step ashore from boat', await state(`G.mounted === 'none'`));

  // Combat: swing at a rockling, take a hit, respawn at a lantern.
  await evaluate(`(() => {
    const G = window.__vale;
    G.enemies.push({ kind: 'rockling', x: G.player.x + 70, y: G.player.y, homeX: G.player.x, homeY: G.player.y, zoneR: 300, vx: 0, vy: 0, hp: 4, t: 2, flash: 0, face: -1, seed: 1 });
    G.player.aim = 0;
  })()`);
  await sleep(120);
  const hpBefore = await state(`G.enemies[G.enemies.length - 1].hp`);
  await evaluate(`(() => {
    const c = document.getElementById('game');
    const r = c.getBoundingClientRect();
    c.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: r.left + r.width * 0.75, clientY: r.top + r.height * 0.55, bubbles: true }));
  })()`);
  await sleep(300);
  check('staff swing damages enemy or knocks it back',
    await state(`G.enemies.length === 0 || G.enemies[G.enemies.length - 1].hp < ${hpBefore} || Math.abs(G.enemies[G.enemies.length - 1].vx) > 5`));
  await evaluate(`(() => { const G = window.__vale; G.player.hp = 1; G.hurtT = 0; G.player.hopT = 0;
    G.enemies.push({ kind: 'wisp', x: G.player.x + 10, y: G.player.y, homeX: G.player.x, homeY: G.player.y, zoneR: 300, vx: 0, vy: 0, hp: 2, t: 2, flash: 0, face: -1, seed: 2 }); })()`);
  await sleep(700);
  check('defeat wakes at a lit lantern with full hearts', await state(`G.player.hp === G.player.maxHp`));

  // Shop, craft, inventory, map waypoint, journal, pause.
  await teleport(855, 1745);
  await key('e', 300);
  const panel1 = await state(`G.panel`);
  if (panel1 === 'dialogue') {
    // Bram: choose "Browse" (second-to-last choice) then confirm.
    await evaluate(`(() => { const G = window.__vale; G.dialogue.page = G.dialogue.pages.length - 1;
      G.dialogue.choiceSel = G.dialogue.choices.findIndex((c) => c.id === 'open-shop'); })()`);
    await key('e', 300);
  }
  check('shop panel opens', await state(`G.panel === 'shop'`));
  const coinsBefore = await state(`G.player.coins`);
  await key('Enter', 250);
  check('buying spends coins', (await state(`G.player.coins`)) < coinsBefore);
  await key('Escape', 200);
  await evaluate(`(() => { window.__vale.inv.reed = 4; })()`);
  await teleport(745, 1860);
  await key('e', 300);
  check('campfire crafting opens', await state(`G.panel === 'craft'`));
  const oilBefore = await state(`G.inv.oil`);
  await key('Enter', 250);
  check('crafting makes lantern oil', (await state(`G.inv.oil`)) > oilBefore);
  await key('Escape', 200);
  await key('i', 200);
  check('inventory opens', await state(`G.panel === 'inventory'`));
  await key('Escape', 150);
  await key('m', 250);
  check('full map opens', await state(`G.panel === 'map'`));
  await evaluate(`(() => {
    const c = document.getElementById('game');
    const r = c.getBoundingClientRect();
    c.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: r.left + r.width * 0.7, clientY: r.top + r.height * 0.4, bubbles: true }));
  })()`);
  await sleep(250);
  check('map click sets waypoint', await state(`!!G.waypoint`));
  await key('Escape', 150);
  await key('j', 200);
  check('quest journal opens', await state(`G.panel === 'log'`));
  await key('Escape', 150);

  // Sketch side task + fishing bite.
  await evaluate(`(() => { window.__vale.side.sketch.state = 1; })()`);
  await teleport(1050, 470);
  await sleep(350);
  check('sketch task completes in the Stone Circle', await state(`G.side.sketch.n === 1`));
  await teleport(2135, 1740);
  await key('e', 300);
  check('fishing starts at shining water', await state(`!!G.fishing`));
  await evaluate(`(() => { window.__vale.fishing.t = 0.01; })()`);
  await sleep(400);
  await key('e', 300);
  check('reeling in ends fishing', await state(`G.fishing === null`));

  // Day cycle rolls over; save persists across reload + Continue.
  await evaluate(`(() => { const G = window.__vale; G.time = 0.999; })()`);
  await sleep(900);
  check('day rolls over', await state(`G.day >= 2`));
  await key('Escape', 250);
  check('pause saves the game', await evaluate(`!!localStorage.getItem('sela-lantern-vale-save-v1')`));
  await key('Escape', 200);
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/index.html` });
  await sleep(1500);
  await key('s', 150);
  await key('Enter', 400);
  check('Continue restores the saved journey', await state(`G.mode === 'play' && G.quest >= 5`));

  check('no console errors', consoleErrors.length === 0, consoleErrors.join(' | '));
  console.log(`\n${passed} checks passed${process.exitCode ? ' (with failures)' : ''}`);
} finally {
  try { ws.close(); } catch { /* already closed */ }
  chrome.kill();
  server.close();
}
