import { transition } from "./service.js";
const reply = (obj, status = 200) =>
  Response.json(obj, { status, headers: { "Cache-Control": "no-store" } });
export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (path === "/api") return reply({ active: true });
    const match = path.match(/^\/api\/([a-z0-9-]{3,48})$/);
    if (!match || req.method !== "POST")
      return reply({ error: "Unknown endpoint" }, 404);
    if (
      req.headers.get("content-type") !== "application/json" ||
      Number(req.headers.get("content-length")) > 60000
    )
      return reply({ error: "Invalid size or type" }, 400);
    return env.ROOMS.getByName(match[1]).fetch(req);
  },
};
export class Room {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }
  async fetch(req) {
    try {
      const raw = await req.text();
      if (raw.length > 60000) throw Error("Request too large");
      const action = JSON.parse(raw);
      return await this.ctx.blockConcurrencyWhile(async () => {
        try {
          const { state, result } = transition(
            await this.ctx.storage.get("data"),
            action,
            this.env,
            Date.now(),
          );
          if (state) await this.ctx.storage.put("data", state);
          return reply(result);
        } catch (e) {
          return reply({ error: e.message }, 400);
        }
      });
    } catch {
      return reply({ error: "Invalid request" }, 400);
    }
  }
}
