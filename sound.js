// Short sounds only. Nothing loads or plays until the player presses start.
const NAMES = ['dig1', 'dig2', 'stone1', 'stone2', 'metal', 'glass', 'pan', 'pick', 'place', 'coin', 'buy', 'bell', 'gong', 'biggong', 'ghost', 'bust', 'chicken', 'jump', 'slam', 'splash', 'flush', 'chai', 'nope', 'spook'];
let audio, out;
const buffers = {}, last = {};
export let muted = false;

export function startSound() {
  if (audio) return;
  audio = new AudioContext();
  out = new GainNode(audio, { gain: muted ? 0 : 0.7 });
  out.connect(new DynamicsCompressorNode(audio)).connect(audio.destination);
  for (const name of NAMES) {
    fetch(`sounds/${name}.mp3`).then((r) => r.arrayBuffer()).then((b) => audio.decodeAudioData(b)).then((b) => { buffers[name] = b; }).catch(() => {});
  }
}

export function setMuted(value) {
  muted = value;
  if (out) out.gain.value = value ? 0 : 0.7;
}

export function sound(name, volume = 1, rate = 1, gap = 0.03) {
  if (!buffers[name] || audio.currentTime - (last[name] ?? -1) < gap) return;
  last[name] = audio.currentTime;
  const node = new AudioBufferSourceNode(audio, { buffer: buffers[name], playbackRate: rate });
  node.connect(new GainNode(audio, { gain: volume })).connect(out);
  node.start();
}
