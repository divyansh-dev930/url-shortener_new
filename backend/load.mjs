import { build } from "./server.ts";
import { once } from "node:events";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = mkdtempSync(join(tmpdir(), "measure-"));
const server = build(join(dir, "bench.sqlite"), { OWNER_KEY: "test" });
server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;
const feature = (await (await fetch(base + "/api")).json()).features;
const [id, seed, read, valid] = {
  analytics: [
    "demo",
    { op: "create", a: "https://example.org", key: "test" },
    { op: "visit" },
    (r) => r.target === "https://example.org/",
  ],
  revisions: [
    "a".repeat(24),
    { op: "write", text: "test", rev: 0 },
    { op: "get" },
    (r) => r.text === "test",
  ],
  leases: [
    "demo",
    { op: "add", id: "a", n: 1000, delay: 0, priority: 2 },
    { op: "get" },
    (r) => r.jobs.length === 1,
  ],
  regression: [
    "suite-0",
    { op: "save", input: [1, 1] },
    { op: "get" },
    (r) => r[0].expected.length === 1,
  ],
}[feature];
async function post(body) {
  const r = await fetch(base + "/api/" + id, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  assert.equal(r.status, 200);
  return r.json();
}
try {
  await post(seed);
  const times = [];
  for (let i = 0; i < 10; i++) assert(valid(await post(read)));
  const start = performance.now();
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      for (let i = 0; i < 40; i++) {
        const t = performance.now();
        assert(valid(await post(read)));
        times.push(performance.now() - t);
      }
    }),
  );
  const elapsed = performance.now() - start;
  times.sort((a, b) => a - b);
  const pct = (p) => +times[Math.ceil(times.length * p) - 1].toFixed(2);
  console.log(
    JSON.stringify({
      node: process.version,
      platform: process.platform,
      feature,
      operation: read.op,
      concurrency: 8,
      requests: times.length,
      perSecond: Math.round((times.length * 1000) / elapsed),
      p50ms: pct(0.5),
      p95ms: pct(0.95),
      p99ms: pct(0.99),
    }),
  );
} finally {
  server.close();
  await once(server, "close");
  rmSync(dir, { recursive: true, force: true });
}
