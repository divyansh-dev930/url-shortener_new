import { create, resolve } from "./public/engine.js";
export function transition(data, a, env, now) {
  if (a.op === "create" || a.op === "toggle") {
    if (!env.OWNER_KEY || env.OWNER_KEY !== a.key)
      throw Error("Only the owner can publish. Check the Worker secret.");
    if (a.op === "toggle") {
      if (!data) throw Error("Unknown route");
      return {
        state: { ...data, paused: !data.paused },
        result: { paused: !data.paused },
      };
    }
    if (data) throw Error("Alias already reserved");
    return { state: create(a, now), result: { ok: true } };
  }
  const click = a.op === "visit";
  return { state: click ? data : null, result: resolve(data, now, click) };
}
