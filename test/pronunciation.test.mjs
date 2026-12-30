import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { speechPreview, speechReader } from "../packages/kit/src/pronunciation.mjs";
import { checkPlan, readPlan, words } from "../packages/kit/src/audio.mjs";
import { layout, captions } from "../packages/kit/src/dialogue.mjs";
import { wav, RATE } from "../packages/kit/src/chip.mjs";

const example = "skills/animspec-audio/examples/pronunciation.json";
test("the installed preview and synthesis plan agree without altering captions", () => {
  const plan = readPlan(example);
  const snapshot = structuredClone(plan);
  assert.deepEqual(speechPreview(plan).map(r => r.spoken), [
    "The lead engineer found a led pipe.", "Yesterday I red the A P I log.", "The timeout was two hundred fifty milliseconds."
  ]);
  const result = execFileSync(process.execPath, ["skills/animspec-audio/scripts/audio.mjs", "speech", example, "log"]);
  assert.deepEqual(JSON.parse(result), speechPreview(plan, "log"));
  assert.throws(() => speechPreview(plan, "unknown"), /No voice cue/);
  assert.deepEqual(plan, snapshot);
  assert.match(checkPlan(plan, { final: false }).todo[1].need, /red the A P I/);
});

test("plan, speaker, cue, full take and recording precedence", () => {
  const read = speechReader({ pronunciation: { SQL: "sequel", lead: "leed", "lead pipe": "led pipe", led: "bad", "C++": "C plus plus" },
    speakers: { guest: { provider: "tts", pronunciation: { SQL: "S Q L" } } } });
  const cue = { id: "x", speaker: "guest", text: "SQL sql éSQL SQLs C++ lead pipe" };
  assert.equal(read(cue), "S Q L sql éSQL SQLs C plus plus led pipe");
  assert.equal(read({ ...cue, pronunciation: { SQL: "sequel" } }), "sequel sql éSQL SQLs C plus plus led pipe");
  assert.equal(read({ ...cue, spoken: "Read SQL" }), "Read SQL");
  assert.equal(read({ ...cue, source: { provider: "recording" } }), cue.text);
  assert.throws(() => read({ ...cue, spoken: "take", pronunciation: {} }), /cue x/);
  assert.throws(() => speechReader({ pronunciation: { name: " " } }), /phrase/);
  const plan = readPlan(example);
  plan.cues[1].pronunciation = [];
  assert.match(checkPlan(plan, { final: false }).errors.join(), /cue log/);
});

test("captions retain written words, report estimates for expansions and detect stale takes", (t) => {
  const plan = readPlan(example);
  plan.dir = fs.mkdtempSync(path.join(os.tmpdir(), "animspec-speech-"));
  t.after(() => fs.rmSync(plan.dir, { recursive: true, force: true }));
  const takes = speechPreview(plan);
  fs.mkdirSync(path.join(plan.dir, "takes"));
  for (const [i, cue] of plan.cues.entries()) {
    const file = path.join(plan.dir, cue.file);
    fs.writeFileSync(file, wav(Float32Array.from({ length: RATE }, (_, n) => 0.2 * Math.sin(n / 20))));
    const spoken = takes[i].spoken;
    fs.writeFileSync(file + ".words.json", JSON.stringify({ spoken, words: spoken.split(" ").map((text, j) => ({ text, t0: j / 10, t1: (j+1) / 10 })) }));
  }
  assert.deepEqual(checkPlan(plan).errors, []);
  const result = words(plan);
  assert.equal(result.words.map(w => w.text).join(" "), plan.cues.map(c => c.text).join(" "));
  assert.equal(result.words[5].t0, 0.5);
  assert.equal(result.notes.length, 2);
  const { segments } = layout(plan);
  assert.equal(segments[0].words[5].text, "lead");
  assert.match(captions(segments), /Yesterday I read the API log/);
  plan.pronunciation.API = "application programming interface";
  assert.match(checkPlan(plan).errors.join(), /cue log: pronunciation changed/);
});
