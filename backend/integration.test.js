import test from "node:test";
import assert from "node:assert/strict";
import { build } from "./server.ts";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
async function start(t, filename = ":memory:") {
  const s = build(filename, { OWNER_KEY: "local-test" });
  s.listen(0, "127.0.0.1");
  await once(s, "listening");
  const url = "http://127.0.0.1:" + s.address().port;
  const close = async () => {
    if (!s.listening) return;
    const done = once(s, "close");
    s.close();
    s.closeAllConnections();
    await done;
  };
  t.after(close);
  async function post(id, body) {
    const r = await fetch(url + "/api/" + id, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const v = await r.json();
    if (!r.ok) throw Error(v.error);
    return v;
  }
  return { url, post, close };
}
test("serves UI, metrics and rejects malformed operations", async (t) => {
  const { url, post } = await start(t);
  assert.equal((await fetch(url)).status, 200);
  await assert.rejects(post("room", {}));
  assert.match(
    await (await fetch(url + "/metrics")).text(),
    /app_errors_total 1/,
  );
});
const create = {
  op: "create",
  key: "local-test",
  a: "https://example.com",
  b: "https://example.org",
};
test("parallel retries count once and preserve traffic split", async (t) => {
  const { post } = await start(t);
  await post("demo", create);
  const visit = { op: "visit", requestId: "abcde1234" };
  const replies = await Promise.all(
    Array.from({ length: 12 }, () => post("demo", visit)),
  );
  assert(replies.every((r) => r.variant === "A"));
  assert.equal((await post("demo", { op: "visit" })).variant, "B");
  assert.deepEqual(
    (await post("demo", { op: "stats" })).map((r) => r.hits),
    [1, 1],
  );
  await post("demo", { op: "toggle", key: create.key });
  await assert.rejects(post("demo", visit), /paused/);
});
test("invalid owner, reserved alias, unknown alias", async (t) => {
  const { post } = await start(t);
  await assert.rejects(post("demo", { ...create, key: "wrong" }));
  await assert.rejects(post("profile", create));
  await assert.rejects(post("missing", { op: "visit" }));
});
