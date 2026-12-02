import test from "node:test";
import assert from "node:assert/strict";
import { atTime, skitClips, chunkClips } from "../packages/kit/src/skit.mjs";
import { groundLayer } from "../packages/kit/src/sprite-lib.mjs";

const segs = [{ id: "l001", speaker: "a", t0: 1, t1: 2, text: "hello" }, { id: "l002", speaker: "b", t0: 3, t1: 4, text: "hi" }, { id: "l003", speaker: "human", t0: 6.5, t1: 7, text: "huh" }];
// a pack in memory: 100x200 cells; talk/dance sheets of 4 cells at 8 fps, each with a mouth part; a still
const part = (cols, fps) => ({ cellWidth: 100, cellHeight: 200, cols, fps, anchor: [0.5, 0.5], width: 100 * cols, height: 200, sha256: "0".repeat(64) });
const pack = (n) => ({ name: n, dir: "/x", parts: { [`${n}-still`]: part(1), [`${n}-talk`]: part(4, 8), [`${n}-talk-s`]: part(4, 8), [`${n}-dance`]: part(4, 8), [`${n}-walk`]: part(4, 8) } });
const packs = { a: pack("a"), b: pack("b"), c: pack("c") }, bounds = {};
for (const [id, pk] of Object.entries(packs)) for (const k of Object.keys(pk.parts)) bounds[k] = id === "b" ? { top: 0.3, feet: 0.95 } : { top: 0.1, feet: 0.9 };   // b's cells are padded differently
const tl = (beats, extra = {}) => ({ fps: 30, ground: 0.8, drawn: 0.4, sets: { day: "d.png" }, cast: { a: { x: 0.2 }, b: { x: 0.5 }, c: { x: 0.8 } }, beats, ...extra });
const sets = { day: { id: "set-day" } }, at = (r, t) => r.clips.find((c) => c.from <= t * 30 && c.to > t * 30), img = (c, asset) => c.layers.find((l) => l.asset === asset);

test("skit: beat times from seconds, line ids, line numbers, ends and offsets", () => {
  assert.equal(atTime(2.5, segs), 2.5); assert.equal(atTime("l002", segs), 3); assert.equal(atTime("line 2", segs), 3);
  assert.equal(atTime("l002 end", segs), 4); assert.equal(atTime("l001+0.5", segs), 1.5); assert.equal(atTime("line 1 end -0.25", segs), 1.75);
  assert.throws(() => atTime("l009", segs), /no such dialogue line/); assert.throws(() => atTime("soon", segs), /no such/);
});

test("skit: the speaker talks (mouth bound to the voice) around its own lines; acts win; clips tile the skit", () => {
  const r = skitClips(tl([{ at: 0, set: "day" }, { at: 5, act: { all: "dance" }, for: 1 }]), { segments: segs, duration: 8, packs, bounds, sets });
  assert.equal(r.clips[0].from, 0); assert.equal(r.clips.at(-1).to, 240); r.clips.forEach((c, i) => i && assert.equal(c.from, r.clips[i - 1].to));
  const before = at(r, 0.5), during = at(r, 1.5), dance = at(r, 5.5), after = at(r, 6.2);
  assert.equal(img(before, "a-talk").fps, 0); assert.equal(img(before, "a-talk-s"), undefined);                // idle before its line
  assert.ok(img(during, "a-talk").fps > 0); assert.deepEqual(img(during, "a-talk-s").bind.opacity.from, "amplitude"); assert.equal(img(during, "b-talk").fps, 0);
  for (const k of ["a", "b", "c"]) { assert.ok(img(dance, `${k}-dance`)); assert.equal(img(after, `${k}-talk`).fps, 0); }
  assert.ok(during.layers.some((l) => l.type === "caption")); assert.ok(at(r, 6.7).layers.some((l) => l.type === "caption"), "a line by someone off the cast still captions");
  assert.equal(at(r, 0.5).layers[0].asset, "set-day"); assert.ok(r.used.has("set-day"));
});

test("skit: a dance split across clips continues its sheet instead of restarting", () => {
  const r = skitClips(tl([{ at: 0, set: "day" }, { at: 4.5, act: { a: "dance" }, for: 3 }, { at: 5.5, set: "day", show: [] }, { at: 6, act: { b: "dance" }, for: 1 }]), { segments: segs, duration: 8, packs, bounds, sets });
  const one = at(r, 4.6), two = at(r, 6.1); assert.notEqual(one, two);
  const expect = Math.floor(((two.from + 0.5) / 30 - 4.5) * 8 + 1e-6) % 4; assert.equal(img(two, "a-dance").frameStart, expect);
});

test("skit: flip y stands the character on its head; sizes follow the drawing, not the cell padding", () => {
  const g = 0.8, la = groundLayer(packs.a, "a-still", bounds["a-still"], { ground: g, drawn: 0.4 }), lb = groundLayer(packs.b, "b-still", bounds["b-still"], { ground: g, drawn: 0.4 });
  const hCell = (l) => (l.scale * 200 * Math.min(1920 / 100, 1080 / 200)) / 1080;
  assert.ok(Math.abs((0.9 - 0.1) * hCell(la) - 0.4) < 0.008); assert.ok(Math.abs((0.95 - 0.3) * hCell(lb) - 0.4) < 0.008, "drawn heights match within 2%");
  assert.ok(Math.abs(la.y + (0.9 - 0.5) * hCell(la) - g) < 1e-4, "feet on the floor");
  const up = groundLayer(packs.a, "a-still", bounds["a-still"], { ground: g, drawn: 0.4, flip: "y" }); assert.equal(up.flip, "y");
  assert.ok(Math.abs(up.y + ((1 - 0.1) - 0.5) * hCell(up) - g) < 1e-4, "upside down, the head is on the floor");
  const r = skitClips(tl([{ at: 0, set: "day" }, { at: 2, flip: { c: "y" } }]), { segments: segs, duration: 4, packs, bounds, sets });
  assert.equal(img(at(r, 1), "c-talk").flip, undefined); assert.equal(img(at(r, 3), "c-talk").flip, "y");
});

test("skit: enter walks in from off stage in steps; exit leaves; unknown cast and moves are errors", () => {
  const r = skitClips(tl([{ at: 0, set: "day" }, { at: 1, enter: { c: "right" }, over: 1 }, { at: 3, exit: { a: "left" }, over: 0.5 }]), { segments: [], duration: 5, packs, bounds, sets });
  assert.equal(img(at(r, 0.5), "c-talk") ?? img(at(r, 0.5), "c-walk"), undefined, "off stage before the enter");
  const steps = r.clips.filter((c) => c.from >= 30 && c.to <= 60); assert.ok(steps.length >= 8 && steps.length <= 11, `${steps.length} steps in a 1 s walk`);
  assert.ok(steps.some((c) => img(c, "c-walk")), "walks with its walk move"); const land = img(at(r, 2.5), "c-talk"); assert.ok(Math.abs(land.x - 0.8) < 1e-6);
  for (const c of r.clips) for (const l of c.layers) if (l.type === "image") assert.ok(l.x === undefined || (l.x >= 0 && l.x <= 1), `x ${l.x} in range`);
  assert.equal(img(at(r, 4), "a-talk"), undefined, "gone after its exit");
  assert.throws(() => skitClips(tl([{ at: 1, act: { zed: "dance" } }]), { segments: [], duration: 2, packs, bounds, sets }), /not in the cast/);
  assert.throws(() => skitClips(tl([{ at: 1, act: { a: "fly" } }]), { segments: [], duration: 2, packs, bounds, sets }), /no move "fly"/);
});

test("skit: clips split into specs of at most 60", () => {
  const c = Array.from({ length: 130 }, (_, i) => ({ from: i, to: i + 1, layers: [] })), parts = chunkClips(c);
  assert.deepEqual(parts.map((p) => p.length), [60, 60, 10]); assert.equal(parts[1][0].from, 60);
});
