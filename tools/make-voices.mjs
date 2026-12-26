// Records every line in lines.js with the open Kokoro-82M voice model and packs the clips into voice/.
// Needs ffmpeg, npm i phonemizer onnxruntime-node, and from huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX:
// tokenizer.json, onnx/model_quantized.onnx as model.onnx, and the voices named in lines.js, in one folder.
// Usage: node make-voices.mjs <phonemizer.js> <onnxruntime index.js> <model folder> <folder for finished clips> [part of] | pack
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { LINES, SAY, VOICES } from '../lines.js';

const [phonemizer, runtime, model, clips, part = '0', of = '1'] = process.argv.slice(2);
const RATE = 24000;
const jobs = [];
for (const [who, groups] of Object.entries(LINES)) for (const [group, texts] of Object.entries(groups)) texts.forEach((text) => {
  const { styles, speed, pitch } = VOICES[who];
  // Quest givers always sound the same. Anyone may say the other village lines, so those are recorded twice.
  const voices = who !== 'villager' ? styles : group.startsWith('quest') ? [styles[{ quest0: 1, quest3: 2, quest7: 3 }[group] ?? 0]] : [styles[0], styles[1]];
  voices.forEach((voice, i) => jobs.push({ key: `${text}/${i}`, text, voice, speed, pitch, accent: who !== 'murmur', file: `${clips}/${createHash('sha1').update([text, voice, speed, pitch, JSON.stringify(SAY)].join()).digest('hex').slice(0, 16)}.mp3` }));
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
  const vocab = JSON.parse(readFileSync(`${model}/tokenizer.json`)).model.vocab;
  const session = await ort.InferenceSession.create(readFileSync(`${model}/model.onnx`));
  // British sounds to Indian English ones.
  const indian = [[/əʊ|oʊ/g, 'oː'], [/eɪ/g, 'eː'], [/θ/g, 't'], [/ð/g, 'd'], [/w/g, 'ʋ'], [/ɹ/g, 'ɾ'], [/ɜː/g, 'əɾ'], [/æ/g, 'ɛ'], [/ɑː/g, 'aː'], [/ɒ/g, 'ɔ'], [/ɐ/g, 'ə'], [/t(?!ʃ)/g, 'ʈ'], [/d(?!ʒ)/g, 'ɖ'], [/ᵻ/g, 'ɪ']];
  const words = new RegExp(`\\b(${Object.keys(SAY).join('|')})\\b`);
  async function sounds(text, accent) {
    let out = '';
    for (const piece of text.split(/([,.!?;:]+)/)) {
      if (/^[,.!?;:]/.test(piece)) { out = `${out.trimEnd()}${piece[0]} `; continue; }
      for (const bit of piece.split(words)) if (SAY[bit]) out += `${SAY[bit]} `; else if (/\w/.test(bit)) {
        let ipa = (await phonemize(bit.trim(), 'en-gb')).join(' ').trim();
        if (accent) for (const [from, to] of indian) ipa = ipa.replace(from, to);
        out += `${ipa} `;
      }
    }
    return out.trim();
  }
  let made = 0;
  for (const [n, j] of jobs.entries()) {
    if (n % of !== +part || existsSync(j.file)) continue;
    const ids = [...await sounds(j.text, j.accent)].map((c) => vocab[c]).filter((x) => x !== undefined);
    const bytes = readFileSync(`${model}/${j.voice}.bin`), row = Math.min(ids.length - 1, 509) * 1024;
    const style = new Float32Array(bytes.buffer.slice(bytes.byteOffset + row, bytes.byteOffset + row + 1024));
    const { waveform } = await session.run({ input_ids: new ort.Tensor('int64', BigInt64Array.from([0, ...ids, 0], BigInt), [1, ids.length + 2]), style: new ort.Tensor('float32', style, [1, 256]), speed: new ort.Tensor('float32', Float32Array.of(j.speed), [1]) });
    const wave = Buffer.from(Float32Array.from(waveform.data).buffer);
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-af', `asetrate=${RATE * j.pitch},aresample=${RATE},silenceremove=start_periods=1:start_threshold=-45dB,loudnorm=I=-15:TP=-1.5,aresample=${RATE}`, '-ac', '1', '-b:a', '40k', '-map_metadata', '-1', '-write_xing', '0', j.file], { input: wave });
    made++;
  }
  console.log(`part ${part}: ${made} recorded`);
}
