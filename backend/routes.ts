import { transition } from "../service.js";
import type { Context } from "./context.ts";
export const features = "analytics";
export function handle({ db, id, data, action, env, now }: Context) {
  if (
    !/^[a-z0-9-]{3,32}$/.test(id) ||
    id === "profile" ||
    Object.hasOwn(Object.prototype, id)
  )
    throw Error("Invalid alias");
  db.exec(`CREATE TABLE IF NOT EXISTS traffic(alias TEXT,day TEXT,variant TEXT,hits INTEGER NOT NULL,PRIMARY KEY(alias,day,variant));
CREATE TABLE IF NOT EXISTS receipts(alias TEXT,request TEXT,ts INTEGER,response TEXT,PRIMARY KEY(alias,request));
CREATE INDEX IF NOT EXISTS by_expiry ON receipts(ts)`);
  if (action.op === "stats") {
    return {
      result: db
        .prepare(
          "SELECT day,variant,hits FROM traffic WHERE alias=? ORDER BY day DESC,variant LIMIT 60",
        )
        .all(id),
    };
  }
  if (!["preview", "create", "toggle", "visit"].includes(action.op))
    throw Error("Unknown operation");
  const key = action.requestId;
  if (action.op === "visit" && key !== undefined) {
    if (typeof key !== "string" || !/^[a-z0-9-]{8,48}$/.test(key))
      throw Error("Invalid request id");
    db.prepare("DELETE FROM receipts WHERE ts <= ?").run(now - 86400000);
    const hit = db
      .prepare("SELECT response FROM receipts WHERE alias=? AND request=?")
      .get(id, key);
    if (hit) {
      // Pauses and expiration still take precedence over a replay.
      transition(data, { op: "preview" }, env, now);
      return { result: JSON.parse(String(hit.response)) };
    }
  }
  const out = transition(data, action, env, now);
  if (action.op === "visit") {
    db.prepare(
      "INSERT INTO traffic VALUES(?,?,?,1) ON CONFLICT(alias,day,variant) DO UPDATE SET hits=hits+1",
    ).run(id, new Date(now).toISOString().slice(0, 10), out.result.variant);
    if (key)
      db.prepare("INSERT INTO receipts VALUES(?,?,?,?)").run(
        id,
        key,
        now,
        JSON.stringify(out.result),
      );
  }
  return { ...out, detail: out.result.variant ?? null };
}
