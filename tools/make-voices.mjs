// Records every line in lines.js with the small KittenTTS Nano model (Apache 2.0, 24 MB), makes everyone sound like
// a friendly alien, and packs the clips into voice/. Needs ffmpeg, npm i phonemizer onnxruntime-node, and from
// huggingface.co/KittenML the model file plus its voices unpacked as .npy files.
// Usage: node make-voices.mjs <phonemizer.js> <onnxruntime index.js> <model.onnx> <folder of .npy voices> <folder for clips> [part of] | pack
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { ASKERS, LINES, SAY, VOICES } from '../lines.js';

const [phonemizer, runtime, model, styles, clips, part = '0', of = '1'] = process.argv.slice(2);
const RATE = 24000;
// Pitched up with the throat made smaller too, a slow wobble, and a thin metallic copy underneath.
const alien = ({ pitch, wobble, buzz }) => `aresample=${RATE},asetrate=${Math.round(RATE * pitch)},aresample=${RATE},atempo=${(1 / Math.min(1.25, Math.max(pitch, 0.9))).toFixed(3)},vibrato=f=6.5:d=${wobble},asplit[a][b];[b]afreqshift=shift=70,flanger=delay=2:depth=3:speed=0.8,volume=${buzz}[c];[a][c]amix=inputs=2:normalize=0,highpass=f=140,loudnorm=I=-15:TP=-1.5,aresample=${RATE}`;
const jobs = [];
for (const [who, groups] of Object.entries(LINES)) for (const [group, texts] of Object.entries(groups)) texts.forEach((text) => {
  const v = VOICES[who], asker = /^(quest|done)(\d+)$/.exec(group);
  // Quest givers always sound the same. Anyone may say the other village lines, so those are recorded twice.
  const voices = who !== 'villager' ? v.styles : asker ? [v.styles[ASKERS[asker[2]]]] : [v.styles[0], v.styles[1]];
  voices.forEach((voice, i) => jobs.push({ ...v, key: `${text}/${i}`, text, voice, file: `${clips}/${createHash('sha1').update([text, voice, alien(v), v.speed, JSON.stringify(SAY)].join()).digest('hex').slice(0, 16)}.mp3` }));
});

if (part === 'pack') {
  const index = {}, parts = [];
  let at = 0;
  for (const j of jobs) { const clip = readFileSync(j.file); index[j.key] = [at, clip.length]; parts.push(clip); at += clip.length; }
  writeFileSync(new URL('../voice/clips.bin', import.meta.url), Buffer.concat(parts));
  writeFileSync(new URL('../voice/index.json', import.meta.url), JSON.stringify(index));
  console.log(`${jobs.length} clips, ${(at / 1e6).toFixed(1)} MB`);
} else {
  const { phonemize } = await import(phonemizer), { default: ort } = await import(runtime);
  const symbols = [...'$;:,.!?¡¿—…"«»"" ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzɑɐɒæɓʙβɔɕçɗɖðʤəɘɚɛɜɝɞɟʄɡɠɢʛɦɧħɥʜɨɪʝɭɬɫɮʟɱɯɰŋɳɲɴøɵɸθœɶʘɹɺɾɻʀʁɽʂʃʈʧʉʊʋⱱʌɣɤʍχʎʏʑʐʒʔʡʕʢǀǁǂǃˈˌːˑʼʴʰʱʲʷˠˤ˞↓↑→↗↘\'\u0329\'ᵻ'];
  const id = new Map(symbols.map((s, i) => [s, i]));
  const session = await ort.InferenceSession.create(readFileSync(model));
  const words = new RegExp(`\\b(${Object.keys(SAY).join('|')})\\b`);
  async function sounds(text) {
    const out = [];
    for (const piece of text.split(/([,.!?;:]+)/)) {
      if (/^[,.!?;:]/.test(piece)) { out.push(piece[0]); continue; }
      for (const bit of piece.split(words)) if (SAY[bit]) out.push(SAY[bit]); else if (/\w/.test(bit)) out.push((await phonemize(bit.trim(), 'en-us')).join(' ').trim());
    }
    return out.join(' ');
  }
  let made = 0;
  for (const [n, j] of jobs.entries()) {
    if (n % of !== +part || existsSync(j.file)) continue;
    const ids = [0, ...[...await sounds(j.text)].map((c) => id.get(c)).filter((x) => x !== undefined), 10, 0];
    const raw = readFileSync(`${styles}/${j.voice}.npy`), body = raw.subarray(10 + raw.readUInt16LE(8)), all = new Float32Array(body.buffer.slice(body.byteOffset, body.byteOffset + body.length));
    const row = Math.min(ids.length, all.length / 256 - 1) * 256;
    const out = await session.run({ input_ids: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]), style: new ort.Tensor('float32', all.slice(row, row + 256), [1, 256]), speed: new ort.Tensor('float32', Float32Array.of(j.speed), [1]) });
    const wave = Float32Array.from(out[session.outputNames[0]].data);
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-filter_complex', alien(j), '-ac', '1', '-b:a', '40k', '-map_metadata', '-1', '-write_xing', '0', j.file], { input: Buffer.from(wave.buffer) });
    made++;
  }
  console.log(`part ${part}: ${made} recorded`);
}
