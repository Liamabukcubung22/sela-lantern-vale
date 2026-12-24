import { G, toast, showBanner, burst, floater, addCoins, giveItem, revealFog } from './save-and-state.js';
import {
QUEST_STEPS, SIDE_TASKS, LANTERNS, LANDMARKS, PICKUPS, FIREFLY_SPOTS,
STAMP_SPOTS, PART_SPOTS, KITE_SPOT, FISH_SPOTS, RACE_GOAL, TOWER, ITEMS, dist,
} from './world-data.js';
import { openDialogue } from './npc-and-dialogue.js';
import { darkness, isNight } from './day-night-weather.js';
import { sfx } from './audio-synth.js';
export const questStep = () => QUEST_STEPS[Math.min(G.quest, QUEST_STEPS.length - 1)];
export const litCount = (tag) => LANTERNS.filter((l, i) => G.lit[i] && (!tag || l.tag === tag)).length;
function advanceQuest(toStep, message) {
if (G.quest >= toStep) return;
G.quest = toStep;
showBanner(QUEST_STEPS[toStep].title, QUEST_STEPS[toStep].objective);
toast(message || `New objective: ${QUEST_STEPS[toStep].objective}`, '#ffd98a');
sfx.quest();
}
export function lightLantern(lantern) {
if (G.lit[lantern.id]) return;
G.lit[lantern.id] = true; G.stats.lanterns++;
G.player.oil = Math.max(0, G.player.oil - 2);
revealFog(lantern.x, lantern.y, 330);
burst(lantern.x + 17, lantern.y - 46, '#ffca6a', 22, 130);
floater(lantern.x, lantern.y - 96, 'lantern lit!', '#ffd98a');
sfx.lantern(); addCoins(2);
if (G.quest === 1 && litCount('town') >= 5) advanceQuest(2, 'Town glows again. Now mend the wind-cart.');
if (G.quest === 4 && litCount('aqueduct') >= 4) advanceQuest(5, 'The aqueduct line burns. The Great Lantern waits.');
if (lantern.tag === 'great') toast('Great lantern lit — fast travel from the map (M)', '#ffd98a');
}
export function updateWorldTriggers(dt, now) {
const p = G.player;
revealFog(p.x, p.y, G.mounted === 'cart' ? 380 : 300);
for (const lm of LANDMARKS) {
if (!G.discovered.has(lm.id) && dist(p.x, p.y, lm.x, lm.y) < 250) {
G.discovered.add(lm.id);
showBanner(lm.name, lm.blurb);
addCoins(10);
toast(`Landmark discovered: ${lm.name} (+10 coins)`, '#ffd98a');
sfx.discover(); burst(p.x, p.y - 60, '#ffe9b0', 26, 150);
}
}
if (G.quest === 3 && dist(p.x, p.y, 2450, 2160) < 270) {
advanceQuest(4, 'The Sunken Bell hums under the water. North, to the aqueduct.');
sfx.bell();
}
if (G.side.sketch.state === 1 && G.side.sketch.n < 1 && dist(p.x, p.y, 1050, 420) < 130) {
G.side.sketch.n = 1;
showBanner('Stone Circle sketched', 'Wren will love this. Back to the orchard.');
sfx.discover();
}
for (const pickup of PICKUPS) {
if (G.pickupsTaken.has(pickup.id) || dist(p.x, p.y, pickup.x, pickup.y) >= 46) continue;
G.pickupsTaken.add(pickup.id);
giveItem(pickup.kind, 1);
floater(pickup.x, pickup.y - 56, `+1 ${ITEMS[pickup.kind].name}`, '#c8f0c8');
sfx.pickup();
if (pickup.kind === 'reed' && G.side.reeds.state === 1) {
G.side.reeds.n = Math.min(G.side.reeds.n + 1, 6);
if (G.side.reeds.n >= 6) toast('Glow-reeds gathered — back to Sana', '#9fe8b0');
}
setTimeout(() => G.pickupsTaken.delete(pickup.id), 90000);
}
PART_SPOTS.forEach((part, i) => {
if (!G.partsFound.has(i) && dist(p.x, p.y, part.x, part.y) < 52) {
G.partsFound.add(i);
showBanner('Wind-cart part found', `The ${part.name} — ${G.partsFound.size} of 3`);
sfx.discover();
if (G.partsFound.size >= 3 && G.quest === 2) toast('All three parts! Take them to Tilo in Lantern Town', '#ffd98a');
}
});
if (!G.questFlags.kiteFound && dist(p.x, p.y, KITE_SPOT.x, KITE_SPOT.y) < 56) {
G.questFlags.kiteFound = true;
if (G.side.kite.state === 1) G.side.kite.n = 1;
showBanner('The red kite!', 'Luma will be overjoyed. Back to Lantern Town.');
sfx.discover();
}
for (const stamp of STAMP_SPOTS) {
if (!G.stampsFound.has(stamp.id) && dist(p.x, p.y, stamp.x, stamp.y) < 50) {
G.stampsFound.add(stamp.id);
toast(`Vale stamp collected: ${stamp.name} (${G.stampsFound.size}/12)`, '#d8c8f8');
sfx.coin(); burst(stamp.x, stamp.y - 24, '#b89ae8', 14, 110);
}
}
if (darkness() > 0.22) {
for (const fly of FIREFLY_SPOTS) {
if (G.firefliesCaught.has(fly.id)) continue;
const x = fly.x + Math.cos(now * 0.5 + fly.phase) * fly.drift;
const y = fly.y + Math.sin(now * 0.7 + fly.phase * 1.7) * fly.drift * 0.6;
if (dist(p.x, p.y, x, y) < 58) {
G.firefliesCaught.add(fly.id);
floater(x, y - 44, 'firefly caught!', '#fff3a0');
sfx.pickup();
if (G.side.fireflies.state === 1) {
G.side.fireflies.n = Math.min(G.side.fireflies.n + 1, 5);
if (G.side.fireflies.n >= 5) toast('A jar of stars — back to Keeper Maera', '#9fe8b0');
}
}
}
}
if (G.escort) {
const fen = G.npcs.find((n) => n.id === 'fen');
if (fen && dist(fen.x, fen.y, 2265, 2055) < 130 && dist(p.x, p.y, 2265, 2055) < 220) {
G.escort = false; G.side.escort.n = 1;
toast('Old Fen made it to the marsh dock — talk to him', '#9fe8b0');
sfx.bell();
}
}
if (G.raceT !== null) {
G.raceT -= dt;
if (dist(p.x, p.y, RACE_GOAL.x, RACE_GOAL.y) < 130) {
if (G.raceT > 0) {
G.side.race.n = 1;
toast(`Checkpoint! ${Math.ceil(G.raceT)}s to spare — tell Tilo`, '#9fe8b0');
sfx.discover();
}
G.raceT = null;
} else if (G.raceT <= 0) {
G.raceT = null;
toast('Out of time. Tilo will let you try again.', '#ffb37d');
}
}
if (G.fishing) {
G.fishing.t -= dt;
if (G.fishing.t <= 0 && !G.fishing.bite) {
G.fishing.bite = true; G.fishing.t = 1.15;
toast('Splash! Press E to reel in!', '#9fe8e8');
sfx.splash(); burst(G.fishing.x, G.fishing.y, '#bfe8ff', 16, 110);
} else if (G.fishing.t <= 0) {
G.fishing = null;
toast('It slipped away. Try the shining water again.', '#ffb37d');
}
}
}
export function tryFish() {
const p = G.player;
if (G.fishing) {
if (G.fishing.bite) {
G.fishing = null;
if (G.side.fishing.state === 1) {
G.side.fishing.n = Math.min(G.side.fishing.n + 1, 3);
toast(`Vale trout caught! (${G.side.fishing.n}/3)`, '#9fe8b0');
if (G.side.fishing.n >= 3) toast('Three trout — Sana will be pleased', '#9fe8b0');
} else {
addCoins(7);
toast('Vale trout caught! Sold to a passing heron for 7 coins.', '#ffd98a');
}
sfx.coin(); burst(p.x, p.y - 50, '#bfe8ff', 18, 130);
} else {
G.fishing = null;
toast('You reel in early. Nothing but ripples.');
}
return true;
}
for (const spot of FISH_SPOTS) {
if (dist(p.x, p.y, spot.x, spot.y) < 105) {
G.fishing = { x: spot.x, y: spot.y, t: 1.6 + Math.random() * 2.4, bite: false };
toast('You cast into the shining water… wait for the splash');
sfx.splash();
return true;
}
}
return false;
}
export function onEnemyDefeated(enemy) {
if (enemy.kind === 'rockling' && G.side.rocklings.state === 1) {
G.side.rocklings.n = Math.min(G.side.rocklings.n + 1, 4);
toast(`Rocklings cleared: ${G.side.rocklings.n}/4`, '#ffd98a');
if (G.side.rocklings.n >= 4) toast('Quarry pit clear — back to Petra', '#9fe8b0');
}
}
const taskReady = (task) => G.side[task.id].state === 1 && G.side[task.id].n >= task.need;
export function markerFor(npc) {
for (const task of SIDE_TASKS) {
if (task.giver !== npc.id) continue;
if (taskReady(task)) return '?';
if (G.side[task.id].state === 0) return '!';
}
if (npc.id === 'maera' && G.quest === 0) return '!';
if (npc.id === 'tilo' && G.quest === 2 && G.partsFound.size >= 3) return '?';
if (npc.id === 'ivo' && G.quest === 3) return '!';
return null;
}
function rewardText(reward) {
return [
reward.coins && `${reward.coins} coins`, reward.oil && `${reward.oil} lantern oil`,
reward.bread && `${reward.bread} hearth bread`, reward.seeds && `${reward.seeds} glow-seeds`,
].filter(Boolean).join(', ');
}
export function talkTo(npc) {
const pages = [], choices = [];
if (npc.id === 'maera' && G.quest === 0) {
pages.push(
['Keeper Maera', 'Sela. Good, your boots are on. Tonight is the Long Night festival,',
'and half the vale has forgotten how to glow.'],
['Keeper Maera', 'Start small: light five of the town lanterns. Walk to a cold',
'lantern and press E. The roads will do the rest of the teaching.'],
);
choices.push({ id: 'quest0', label: 'Light five town lanterns' });
} else if (npc.id === 'tilo' && G.quest === 2 && G.partsFound.size >= 3 && !G.cart.repaired) {
pages.push(
['Tilo', 'Wheel pin, sail rib, and her bell! You beautiful keeper.',
'Hold this spanner. No — hold the sail. There. She flies again!'],
['Tilo', 'Press E by the cart to climb aboard. Fast on roads,',
'slow in marsh mud, and the wind is her second engine.'],
);
choices.push({ id: 'repair-cart', label: 'Repair the wind-cart' });
} else if (npc.id === 'ivo' && G.quest === 3) {
pages.push(
['Ivo', 'You crossed the whole vale to hear a drowned bell. Good.',
'It rang when your lantern-light touched the water.'],
['Ivo', 'Now the aqueduct line, north-west: four cold lanterns on the',
'arches. Light them, and the Great Lantern will answer.'],
);
choices.push({ id: 'quest3', label: 'Light the aqueduct line' });
} else if (npc.id === 'maera' && G.quest >= 6) {
pages.push(['Keeper Maera', 'Look at that, Sela. Every road a ribbon of light.',
'The vale remembers its shape because you walked it. Happy Long Night.']);
}
for (const task of SIDE_TASKS) {
if (task.giver !== npc.id) continue;
const state = G.side[task.id];
if (taskReady(task)) {
pages.push([npc.name, `You did it — ${task.title.toLowerCase()} sorted.`,
`Take this, with the vale's thanks: ${rewardText(task.reward)}.`]);
choices.push({ id: `turnin:${task.id}`, label: `Hand in: ${task.title}` });
} else if (state.state === 0) {
pages.push([npc.name, task.ask, `Reward: ${rewardText(task.reward)}.`]);
choices.push({ id: `accept:${task.id}`, label: `Accept: ${task.title}` });
} else if (state.state === 1) {
pages.push([npc.name, `${task.title}: ${state.n} of ${task.need} ${task.unit} so far.`,
'The dotted route on your map (M) knows the way.']);
}
}
if (npc.id === 'bram') choices.push({ id: 'open-shop', label: "Browse Bram's store" });
if (!pages.length) {
pages.push([npc.name, ...npc.lines]);
if (isNight()) pages.push([npc.name, 'Mind the unlit stretches tonight, keeper. Shades hunt there.']);
}
choices.push({ id: 'close', label: 'Farewell' });
openDialogue(npc, pages, choices);
return true;
}
export function handleDialogueChoice(choice) {
if (!choice) return;
const { id } = choice;
if (id === 'quest0') advanceQuest(1, 'Light 5 town lanterns — walk up and press E');
else if (id === 'repair-cart') {
G.cart.repaired = true; G.cart.x = 965; G.cart.y = 1830;
advanceQuest(3, 'The wind-cart flies again. Cross to the Sunken Bell.');
sfx.cartBell();
} else if (id === 'quest3') advanceQuest(4, 'Light the 4 aqueduct lanterns, north-west');
else if (id === 'open-shop') { G.panel = 'shop'; G.shopSel = 0; }
else if (id.startsWith('accept:')) {
const task = SIDE_TASKS.find((t) => t.id === id.slice(7));
G.side[task.id].state = 1;
if (task.id === 'reeds') G.side.reeds.n = Math.min(G.inv.reed || 0, 6);
if (task.id === 'kite' && G.questFlags.kiteFound) G.side.kite.n = 1;
if (task.id === 'escort') { G.escort = true; toast('Old Fen shuffles after you — lead him to the marsh dock', '#ffd98a'); }
if (task.id === 'race') {
G.raceT = 120;
toast('Ring Road Sprint! Reach the Windmill of Tides in 2:00', '#ffd98a');
sfx.cartBell();
}
toast(`Task accepted: ${task.title}`, '#ffd98a');
sfx.quest();
} else if (id.startsWith('turnin:')) {
const task = SIDE_TASKS.find((t) => t.id === id.slice(7));
G.side[task.id].state = 2;
if (task.reward.coins) addCoins(task.reward.coins);
if (task.reward.oil) giveItem('oil', task.reward.oil);
if (task.reward.bread) giveItem('bread', task.reward.bread);
if (task.reward.seeds) giveItem('seeds', task.reward.seeds);
if (task.id === 'reeds') G.inv.reed = Math.max(0, (G.inv.reed || 0) - 6);
showBanner('Task complete', `${task.title} — ${rewardText(task.reward)}`);
sfx.discover();
}
}
export function tryLightGreatTower() {
const p = G.player;
if (dist(p.x, p.y, TOWER.x, TOWER.y + 40) > 150) return false;
if (G.finale) { toast('The Great Lantern burns for the Long Night festival'); return true; }
if (G.quest < 5) { toast("The great lantern is cold. Maera's quest comes first.", '#ffb37d'); return true; }
if (p.oil < 10 && (G.inv.oil || 0) < 1) { toast('You need lantern oil to light the Great Lantern', '#ffb37d'); return true; }
if (p.oil < 10) G.inv.oil -= 1;
p.oil = Math.max(0, p.oil - 10);
G.finale = true; G.quest = 6;
LANTERNS.forEach((lantern, i) => {
if (!G.lit[i]) { G.lit[i] = true; G.stats.lanterns++; }
revealFog(lantern.x, lantern.y, 300);
});
showBanner('The Great Lantern is lit!', 'The Long Night festival begins');
sfx.bell();
setTimeout(() => sfx.discover(), 350);
G.mode = 'done';
return true;
}
export function questTrackerLines() {
let detail = '';
if (G.quest === 1) detail = `${Math.min(litCount('town'), 5)}/5 town lanterns lit`;
else if (G.quest === 2) detail = `${G.partsFound.size}/3 cart parts found`;
else if (G.quest === 4) detail = `${Math.min(litCount('aqueduct'), 4)}/4 aqueduct lanterns lit`;
else if (G.quest === 3) detail = 'Follow the ring road east, then south';
else if (G.quest === 5) detail = 'North, at the end of the aqueduct lane';
return { step: questStep(), detail, activeSide: SIDE_TASKS.filter((t) => G.side[t.id].state === 1) };
}
