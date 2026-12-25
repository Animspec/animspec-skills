import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const cases = JSON.parse(readFileSync(new URL("../evals/routing.json", import.meta.url), "utf8"));
const skills = readdirSync(new URL("../skills/", import.meta.url), { withFileTypes: true })
  .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();

// This checks the evaluation data. Activation and task quality require actual client runs.
test("routing prompts cover each skill and include near misses", () => {
  const ids = new Set(), prompts = new Set(), covered = new Set();
  for (const { id, prompt, expected_primary: expected, observable } of cases) {
    assert.match(id, /^AS-\d+$/);
    assert.ok(!ids.has(id), "duplicate case " + id);
    ids.add(id);
    assert.match(prompt, /\S/, id);
    assert.match(observable, /\S/, id);
    const normalized = prompt.trim().toLowerCase();
    assert.ok(!prompts.has(normalized), "duplicate prompt " + id);
    prompts.add(normalized);
    if (expected !== null) {
      assert.ok(skills.includes(expected), "unknown skill in " + id);
      covered.add(expected);
    }
  }
  assert.deepEqual([...covered].sort(), skills);
  assert.ok(cases.some(c => c.expected_primary === null), "include a prompt outside AnimSpec");
});
