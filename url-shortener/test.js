import test from "node:test";
import assert from "node:assert/strict";
import { transition as run } from "./service.js";
const env = { OWNER_KEY: "test" },
  a = {
    key: "test",
    op: "create",
    a: "https://example.org",
    b: "https://example.com",
    until: 20,
  };
test("owner, URL scheme and collision checks", () => {
  assert.throws(() => run(null, a, {}, 1));
  assert.throws(() => run(null, { ...a, a: "javascript:void(0)" }, env, 1));
  assert.throws(() => run({}, a, env, 1));
});
test("preview is read-only, visits rotate and expire", () => {
  const { state } = run(null, a, env, 1);
  for (const [op, v] of [
    ["preview", "A"],
    ["visit", "A"],
    ["visit", "B"],
  ])
    assert.equal(run(state, { op }, env, 2).result.variant, v);
  assert.throws(() => run(state, {}, env, 20));
});

test("owner can suspend and restore traffic without losing counters", () => {
  const route = run(null, a, env, 1).state;
  run(route, { op: "visit" }, env, 2);
  const toggle = { op: "toggle", key: a.key };
  assert.throws(() => run(route, toggle, {}, 3));
  const paused = run(route, toggle, env, 3).state;
  assert.throws(() => run(paused, { op: "visit" }, env, 4));
  assert.deepEqual(run(paused, toggle, env, 5).state.counts, [1, 0]);
});
