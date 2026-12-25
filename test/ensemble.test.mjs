import assert from "node:assert/strict";
import test from "node:test";
import { createCanvas } from "@napi-rs/canvas";
import { celTime, toss, inbetween } from "../skills/animspec-character/examples/ensemble/blocking.mjs";
import { hand } from "../skills/animspec-character/examples/ensemble/cast.mjs";
import { batonAt, drawPass, players } from "../skills/animspec-character/examples/ensemble/pass.mjs";

test("on twos: both exposures sample the same stage time", () => {
  for (let frame = 0; frame < 192; frame += 2) {
    assert.equal(celTime(frame), frame / 24);
    assert.equal(celTime(frame + 1), frame / 24);
  }
  assert.equal(celTime(5, 30, 3), 0.1);
  for (const args of [[-1], [0, 0], [1, 24, 0], [1.5]]) assert.throws(() => celTime(...args), RangeError);
});

test("a toss follows the hands only outside the flight interval", () => {
  const a = t => ({ x: t * 10, y: t ** 2 }), b = t => ({ x: t * 20, y: 10 + t });
  const point = toss(a, b, 1, 3, 20);
  assert.deepEqual(point(4), b(4));
  assert.deepEqual(point(2), { x: 35, y: -13 });
  assert.deepEqual(point(0), a(0));
  assert.deepEqual(point(1), a(1));
  assert.deepEqual(point(3), b(3));
  assert.throws(() => toss(a, b, 1, 1, 20), RangeError);
  assert.throws(() => toss(a, b, 0, 1, -1), RangeError);
});

test("three throws return to the first glove and can be sampled out of order", () => {
  for (const [t, i, side] of [[7,0,1], [1,0,1], [2,1,-1], [3,1,-1], [4.5,2,-1], [5,2,-1]])
    assert.deepEqual(batonAt(t), hand(players[i], side, t));
  const g = createCanvas(480, 360).getContext("2d");
  g.scale(0.5, 0.5);
  const frame = t => {
    g.clearRect(0, 0, 960, 720);
    drawPass(g, t);
    return Buffer.from(g.getImageData(0, 0, 480, 360).data);
  };
  const first = frame(3.75);
  assert.ok(first.some(Boolean));
  assert.ok(!first.equals(frame(1)));
  assert.ok(first.equals(frame(3.75)));
});

test("silhouette landmarks match and hold at both ends", () => {
  const a = [0,0, 2,0, 1,2], b = [0,0, 4,0, 2,4];
  assert.deepEqual(inbetween(a, b, -1), a);
  assert.deepEqual(inbetween(a, b, 2), b);
  assert.deepEqual(inbetween(a, b, 0.5), [0,0, 3,0, 1.5,3]);
  assert.throws(() => inbetween(a, b.slice(2), 0), RangeError);
});
