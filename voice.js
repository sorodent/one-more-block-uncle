// Plays the recorded lines. They are all in one small file, and each is opened the first time it is needed.
import { speaker } from './sound.js';

let index = null, clips = null, playing = null, turn = 0;
const open = new Map();
export let status = 'off'; // off, loading, on, failed

export async function enableVoices(on) {
  if (!on) { playing?.stop(); playing = null; status = 'off'; return; }
  status = 'loading';
  try {
    if (!clips) [index, clips] = await Promise.all([fetch('voice/index.json').then((r) => r.json()), fetch('voice/clips.bin').then((r) => { if (!r.ok) throw new Error(`voices: ${r.status}`); return r.arrayBuffer(); })]);
    if (status === 'loading') status = 'on';
  } catch (e) { status = 'failed'; console.warn(e); }
}

export async function speak(text, who, { variant = 0, volume = 1, pan = 0 } = {}) {
  const { audio, voice } = speaker(), mine = ++turn;
  if (status === 'loading') await new Promise((r) => { setTimeout(r, 700); });
  if (status !== 'on' || !audio || mine !== turn) return;
  const key = index[`${text}/${variant}`] ? `${text}/${variant}` : `${text}/0`;
  if (!index[key]) { console.warn('no recording of:', text); return; }
  if (!open.has(key)) { const [from, length] = index[key]; open.set(key, audio.decodeAudioData(clips.slice(from, from + length))); }
  const buffer = await open.get(key);
  if (mine !== turn || status !== 'on') return; // somebody else has started talking
  playing?.stop();
  playing = new AudioBufferSourceNode(audio, { buffer, playbackRate: 0.97 + Math.random() * 0.06 }); // never quite the same twice
  const level = new GainNode(audio, { gain: 1.3 * volume }), side = new StereoPannerNode(audio, { pan: Math.max(-0.7, Math.min(0.7, pan)) });
  playing.connect(level).connect(side).connect(voice);
  if (who === 'murmur' || who === 'child') { // an echo that isn't quite from here
    const delay = new DelayNode(audio, { delayTime: who === 'murmur' ? 0.29 : 0.12 }), again = new GainNode(audio, { gain: who === 'murmur' ? 0.45 : 0.16 });
    level.connect(delay).connect(again).connect(side);
    if (who === 'murmur') again.connect(delay);
    playing.onended = () => setTimeout(() => { again.disconnect(); delay.disconnect(); }, 3000);
  }
  playing.start();
}
