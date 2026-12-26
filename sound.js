// Sound effects from files, and a small band made of nothing: every block that lands plays the next note of the village's tune.
// Nothing loads or plays until the player presses start.
const NAMES = ['dig1', 'dig2', 'stone1', 'stone2', 'metal', 'glass', 'pan', 'pick', 'place', 'coin', 'buy', 'bell', 'gong', 'biggong', 'ghost', 'bust', 'chicken', 'jump', 'slam', 'splash', 'flush', 'chai', 'nope', 'spook'];
let audio, out, voice, music, hiss;
const buffers = {}, last = {}, levels = { sound: 0.7, music: 0.5, voice: 1 };
export const speaker = () => ({ audio, voice });

export function startSound() {
  if (audio) { audio.resume(); return; }
  audio = new AudioContext();
  const end = new DynamicsCompressorNode(audio);
  end.connect(audio.destination);
  [out, voice, music] = ['sound', 'voice', 'music'].map((k) => { const gain = new GainNode(audio, { gain: levels[k] }); gain.connect(end); return gain; });
  hiss = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
  const data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  for (const name of NAMES) fetch(`sounds/${name}.mp3`).then((r) => r.arrayBuffer()).then((b) => audio.decodeAudioData(b)).then((b) => { buffers[name] = b; }).catch(() => {});
  drone();
}
export function setLevel(kind, value) { // 0 to 1
  levels[kind] = value;
  const node = { sound: out, music, voice }[kind];
  if (node) node.gain.value = value;
}
export const getLevel = (kind) => levels[kind];

export function sound(name, volume = 1, rate = 1, gap = 0.03) {
  if (!buffers[name] || audio.currentTime - (last[name] ?? -1) < gap) return;
  last[name] = audio.currentTime;
  const node = new AudioBufferSourceNode(audio, { buffer: buffers[name], playbackRate: rate });
  node.connect(new GainNode(audio, { gain: volume })).connect(out);
  node.start();
}

// ---------- Made from scratch ----------
function tone(to, { f, slide = f, type = 'sine', at = audio.currentTime, long = 0.2, volume = 0.2 }) {
  const o = new OscillatorNode(audio, { type, frequency: f }), g = new GainNode(audio, { gain: 0 });
  o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(slide, at + long * 0.7);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(volume, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, at + long);
  o.connect(g).connect(to); o.start(at); o.stop(at + long + 0.02);
}
function puff(to, { f, slide = f, q = 1, type = 'bandpass', at = audio.currentTime, long = 0.2, volume = 0.3 }) {
  const n = new AudioBufferSourceNode(audio, { buffer: hiss, loop: true }), b = new BiquadFilterNode(audio, { type, frequency: f, Q: q }), g = new GainNode(audio, { gain: 0 });
  b.frequency.setValueAtTime(f, at); b.frequency.exponentialRampToValueAtTime(slide, at + long);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(volume, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, at + long);
  n.connect(b).connect(g).connect(to); n.start(at, Math.random() * 0.5); n.stop(at + long + 0.02);
}
const pluck = (to, f, at, volume, long = 0.5) => { tone(to, { f, at, long, volume, type: 'triangle' }); tone(to, { f: f * 4, at, long: long * 0.25, volume: volume * 0.35 }); };

const any = (...list) => list[Math.floor(Math.random() * list.length)];
export function materialSound(kind, volume = 0.5, gap = 0.04) { // 0 ground, 1 stone, 2 gold, 3 crystal, 4 cursed, 5 leaves, 6 wood, 7 water, 8 air, 9 lava, 10 ice
  if (!audio || audio.currentTime - (last[`m${kind}`] ?? -1) < gap) return;
  last[`m${kind}`] = audio.currentTime;
  const r = 0.9 + Math.random() * 0.25;
  if (kind === 5) { puff(out, { f: 3800 * r, slide: 2200, q: 0.8, long: 0.13, volume: volume * 0.7 }); puff(out, { f: 5200 * r, q: 1, at: audio.currentTime + 0.05, long: 0.09, volume: volume * 0.45 }); }
  else if (kind === 6) { tone(out, { f: 210 * r, slide: 150, type: 'triangle', long: 0.11, volume: volume * 0.8 }); puff(out, { f: 900 * r, q: 3, long: 0.05, volume: volume * 0.6 }); }
  else if (kind === 7) { tone(out, { f: 300 * r, slide: 980 * r, long: 0.12, volume: volume * 0.55 }); tone(out, { f: 520 * r, slide: 1400, at: audio.currentTime + 0.07, long: 0.09, volume: volume * 0.3 }); }
  else if (kind === 8) puff(out, { f: 500 * r, slide: 2400, q: 2, long: 0.3, volume: volume * 0.55 });
  else if (kind === 9) { tone(out, { f: 90 * r, slide: 48, type: 'sawtooth', long: 0.25, volume: volume * 0.35 }); puff(out, { f: 1800, slide: 300, q: 0.7, long: 0.32, volume: volume * 0.5 }); }
  else sound({ 0: any('dig1', 'dig2'), 1: any('stone1', 'stone2'), 2: 'metal' }[kind] ?? 'glass', volume, r * (kind === 10 ? 1.4 : 1));
}

// ---------- The tune ----------
const SA = 196, SCALE = [0, 2, 4, 7, 9]; // five notes that sound right in any order
const pitch = (n) => SA * 2 ** ((SCALE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);
const BEAT = 60 / 104 / 4; // sixteenths
let start = 0, played = -1, busyAt = 0;
const onBeat = () => { const now = audio.currentTime + 0.01; return start + Math.ceil((now - start) / BEAT) * BEAT; };
export function chime(step, volume = 0.16) { // rises with the combo, always in time
  if (!audio) return;
  const at = Math.max(onBeat(), busyAt);
  if (at - audio.currentTime > 0.5) return;
  busyAt = at + BEAT / 2;
  pluck(out, pitch(5 + (step < 14 ? step : 9 + (step % 6))), at, volume);
}
export function fanfare(kind = 'good') {
  if (!audio) return;
  const at = onBeat(), run = { good: [5, 7, 9, 10], big: [5, 7, 9, 10, 12, 14, 15], bad: [7, 4, 2] }[kind];
  run.forEach((n, i) => { pluck(out, pitch(n), at + i * BEAT * 0.9, 0.24, 0.7); if (kind === 'big') pluck(out, pitch(n - 5), at + i * BEAT * 0.9, 0.12, 0.7); });
  if (kind !== 'bad') puff(out, { f: 6000, q: 0.5, at: at + run.length * BEAT * 0.9, long: 0.7, volume: 0.12, type: 'highpass' });
}
function drone() { // a soft tanpura under everything
  start = audio.currentTime + 0.1;
  const low = new BiquadFilterNode(audio, { type: 'lowpass', frequency: 620, Q: 2 }), g = new GainNode(audio, { gain: 0.035 }), slow = new OscillatorNode(audio, { frequency: 0.07 }), depth = new GainNode(audio, { gain: 260 });
  slow.connect(depth).connect(low.frequency); slow.start();
  for (const f of [SA / 2, SA / 2 * 1.003, SA * 0.75, SA]) { const o = new OscillatorNode(audio, { type: 'sawtooth', frequency: f }); o.connect(low); o.start(); }
  low.connect(g).connect(music);
}
const TUNE = [5, null, 7, null, 9, null, null, 7, 5, null, 4, null, 2, null, null, null, 4, null, 5, null, 7, null, 9, 10, 9, null, 7, null, 5, null, null, null];
export function band(crew, busy) { // call often: writes the next few notes. More people, more players.
  if (!audio || audio.state !== 'running' || !levels.music) return;
  while (start + (played + 1) * BEAT < audio.currentTime + 0.15) {
    const n = ++played, at = start + n * BEAT, bar = Math.floor(n / 16), k = n % 16;
    if (at < audio.currentTime) continue;
    if (k === 0 || k === 10 || (crew > 14 && k === 6)) { tone(music, { f: 130, slide: 52, at, long: 0.26, volume: 0.5 }); } // dha
    if (k === 4 || k === 12 || (crew > 12 && k % 8 === 7)) { puff(music, { f: 1700, q: 5, at, long: 0.06, volume: 0.32 }); tone(music, { f: 420, slide: 360, at, long: 0.08, volume: 0.16, type: 'triangle' }); } // na
    if (crew > 18 && k % 2 === 0) puff(music, { f: 7500, q: 1, at, long: 0.03, volume: k % 4 ? 0.05 : 0.09 });
    if (bar % 8 > 1 || busy) { const note = TUNE[n % 32]; if (note !== null && (bar % 4 !== 3 || k < 8)) pluck(music, pitch(note + (bar % 16 > 11 ? 5 : 0)), at, 0.12, 0.6); }
    if (k === 0 || k === 8) pluck(music, pitch([0, 0, 3, 2][bar % 4]) / 2, at, 0.2, 0.9);
  }
}
