import { G } from './save-and-state.js';
let ctx = null, master = null, musicT = 0, ambientT = 0, chordStep = 0;
export function ensureAudio() {
if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
const AC = window.AudioContext || window.webkitAudioContext;
if (!AC) return;
ctx = new AC();
master = ctx.createGain();
master.gain.value = G.muted ? 0 : 0.5;
master.connect(ctx.destination);
}
export function setMuted(muted) {
G.muted = muted;
if (master) master.gain.value = muted ? 0 : 0.5;
}
function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
if (!ctx || G.muted) return;
const t0 = ctx.currentTime + delay;
const osc = ctx.createOscillator(), gain = ctx.createGain();
osc.type = type;
osc.frequency.setValueAtTime(freq, t0);
if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
gain.gain.setValueAtTime(0, t0);
gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
osc.connect(gain).connect(master);
osc.start(t0); osc.stop(t0 + dur + 0.05);
}
function noise(dur, vol = 0.1, filterFreq = 900) {
if (!ctx || G.muted) return;
const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
const data = buffer.getChannelData(0);
for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
const src = ctx.createBufferSource(); src.buffer = buffer;
const filter = ctx.createBiquadFilter();
filter.type = 'bandpass'; filter.frequency.value = filterFreq;
const gain = ctx.createGain(); gain.gain.value = vol;
src.connect(filter).connect(gain).connect(master);
src.start();
}
export const sfx = {
step: () => noise(0.07, 0.035, 420),
hop: () => tone(320, 0.16, 'sine', 0.08, 560),
swing: () => noise(0.14, 0.12, 1800),
hit: () => { tone(180, 0.14, 'triangle', 0.2, 90); noise(0.1, 0.14, 700); },
hurt: () => tone(240, 0.22, 'sawtooth', 0.12, 130),
defeat: () => { tone(520, 0.3, 'triangle', 0.14, 180); tone(780, 0.34, 'sine', 0.1, 260, 0.06); },
lantern: () => { tone(880, 0.5); tone(1318, 0.62, 'sine', 0.12, null, 0.07); tone(1760, 0.7, 'sine', 0.07, null, 0.14); },
discover: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.55, 'triangle', 0.13, null, i * 0.11)),
quest: () => [392, 523, 659].forEach((f, i) => tone(f, 0.5, 'triangle', 0.14, null, i * 0.12)),
coin: () => { tone(1568, 0.12, 'square', 0.05); tone(2093, 0.2, 'square', 0.045, null, 0.06); },
pickup: () => tone(740, 0.16, 'sine', 0.1, 990),
eat: () => { noise(0.12, 0.08, 500); tone(440, 0.2, 'sine', 0.08, 660, 0.08); },
bell: () => { tone(659, 1.1); tone(988, 0.9, 'sine', 0.07, null, 0.02); },
cartBell: () => { tone(1975, 0.28, 'sine', 0.07); tone(2637, 0.2, 'sine', 0.04, null, 0.05); },
creak: () => tone(90 + Math.random() * 40, 0.22, 'sawtooth', 0.025, 70),
splash: () => noise(0.24, 0.1, 650),
throwSeed: () => { noise(0.16, 0.07, 1400); tone(990, 0.2, 'sine', 0.05, 660); },
seedPop: () => { tone(1180, 0.3, 'sine', 0.12, 1760); noise(0.12, 0.06, 2200); },
ui: () => tone(660, 0.08, 'sine', 0.06),
denied: () => tone(196, 0.18, 'square', 0.06, 147),
firework: () => { noise(0.5, 0.16, 300); tone(120, 0.4, 'sine', 0.14, 55); },
};
const CHORDS = [[293.7, 440, 587.3], [246.9, 392, 493.9], [220, 440, 554.4], [196, 392, 587.3]];
export function updateAudio(dt, darkness) {
if (!ctx || G.muted || G.mode !== 'play') return;
musicT -= dt;
if (musicT <= 0) {
musicT = 3.6;
const chord = CHORDS[chordStep++ % CHORDS.length];
chord.forEach((f, i) => tone(f, 3.4, 'triangle', 0.035, null, i * 0.24));
tone(chord[0] / 2, 3.4, 'sine', 0.05);
if (Math.random() < 0.6) {
const scale = [587.3, 659.3, 739.99, 880, 987.8];
tone(scale[Math.floor(Math.random() * scale.length)], 1.4, 'sine', 0.045, null, 1.1);
}
}
ambientT -= dt;
if (ambientT <= 0) {
ambientT = 1.4 + Math.random() * 2.6;
if (darkness > 0.55) {
for (let i = 0; i < 3; i++) tone(4200, 0.05, 'sine', 0.018, null, i * 0.09);
} else if (G.weather === 'rain') noise(1.2, 0.03, 1600);
else if (Math.random() < 0.75) {
const base = 2200 + Math.random() * 900;
tone(base, 0.12, 'sine', 0.03, base * 1.25);
tone(base * 1.12, 0.1, 'sine', 0.025, base * 0.9, 0.16);
}
if (G.weather === 'wind') noise(1.6, 0.035, 500);
}
}
