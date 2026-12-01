// node examples/make-song.mjs <out.wav>: a 64 s synthesised test song at 120 BPM (no third-party audio).
// 0-8 intro pad, 8-24 drums, 24-32 breakdown pad, 32-48 drums and bass (the drop), 48-60 drums, 60-64 pad out.
import { SR } from "../skills/animspec-music-video/scripts/lib.mjs";
import { drums, pad, wav } from "../test/synth.mjs";
const song = new Float32Array(64 * SR), add = (pcm, t) => pcm.forEach((v, i) => (song[Math.round(t * SR) + i] += v));
add(pad(8.2, [220, 277, 330], 0.06), 0); add(drums(120, 16, 0).pcm, 8); add(pad(8.2, [196, 247, 294], 0.06), 23.9);
add(drums(120, 16, 0).pcm, 32); add(pad(16, [55, 110, 165], 0.09), 32); add(drums(120, 12, 0).pcm, 48); add(pad(4, [220, 277, 330], 0.08), 60);
wav(process.argv[2], song.map((v) => v * 0.8));
