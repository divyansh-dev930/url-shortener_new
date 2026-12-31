import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { handle, features } from "./routes.ts";
import { fileURLToPath } from "node:url";

export function build(filename: string, env: NodeJS.ProcessEnv = process.env) {
  const db = new DatabaseSync(filename);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;
CREATE TABLE IF NOT EXISTS rooms(id TEXT PRIMARY KEY,doc TEXT NOT NULL,updated INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS by_update ON rooms(updated);
CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY, room TEXT, kind TEXT, detail TEXT, ts INTEGER);
CREATE INDEX IF NOT EXISTS timeline ON events(room, seq DESC);`);
  const load = db.prepare("SELECT doc FROM rooms WHERE id=?");
  const persist = db.prepare(
    "INSERT INTO rooms VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET doc=excluded.doc,updated=excluded.updated",
  );
  const record = db.prepare(
    "INSERT INTO events(room,kind,detail,ts) VALUES(?,?,?,?)",
  );
  const files = new Map<string, Buffer>();
  let requests = 0,
    failures = 0,
    writes = 0;
  function commit(
    id: string,
    state: any,
    kind: string,
    detail: any,
    now: number,
  ) {
    persist.run(id, JSON.stringify(state), now);
    record.run(id, kind, JSON.stringify(detail ?? null), now);
    db.prepare(
      "DELETE FROM events WHERE room=? AND seq <= (SELECT seq FROM events WHERE room=? ORDER BY seq DESC LIMIT 1 OFFSET 100)",
    ).run(id, id);
  }
  const server = createServer(async (req, res) => {
    requests++;
    const reply = (data: any, status = 200) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(data));
    };
    try {
      const path = new URL(req.url || "/", "http://localhost").pathname;
      if (req.method === "GET") {
        if (path === "/api") return reply({ active: true, features });
        if (path === "/health") return reply({ ok: true });
        if (path === "/metrics") {
          res.writeHead(200, { "Content-Type": "text/plain; version=0.0.4" });
          return res.end(
            "app_requests_total " +
              requests +
              "\napp_errors_total " +
              failures +
              "\napp_commits_total " +
              writes +
              "\n",
          );
        }
        const file = path === "/" ? "index.html" : path.slice(1);
        if (!/^[a-z0-9-]+\.(js|html|css)$/.test(file))
          return reply({ error: "Unknown path" }, 404);
        if (!files.has(file)) {
          try {
            files.set(
              file,
              readFileSync(new URL("../public/" + file, import.meta.url)),
            );
          } catch {
            return reply({}, 404);
          }
        }
        res.writeHead(200, {
          "Content-Type":
            (file.endsWith("js")
              ? "text/javascript"
              : file.endsWith("css")
                ? "text/css"
                : "text/html") + "; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "no-referrer",
        });
        return res.end(files.get(file));
      }
      const match = path.match(/^\/api\/([a-z0-9-]{3,48})$/);
      if (
        !match ||
        req.method !== "POST" ||
        req.headers["content-type"]?.split(";")[0] !== "application/json"
      )
        return reply({ error: "Expected JSON POST" }, 400);
      if (req.headers["sec-fetch-site"] === "cross-site") return reply({}, 403);
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 65536) return reply({ error: "Payload limit" }, 413);
        chunks.push(chunk);
      }
      const action = JSON.parse(Buffer.concat(chunks).toString());
      if (typeof action?.op !== "string") throw Error("Expected an operation");
      const id = match[1],
        now = Date.now();
      db.exec("BEGIN IMMEDIATE");
      let result,
        changed = false;
      try {
        const row = load.get(id);
        const out: { result: unknown; state?: unknown; detail?: unknown } =
          handle({
            db,
            id,
            data: row ? JSON.parse(String(row.doc)) : undefined,
            action,
            env,
            now,
          });
        result = out.result;
        if (out.state !== undefined && out.state !== null) {
          commit(id, out.state, action.op, out.detail, now);
          changed = true;
        }
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
      if (changed) {
        writes++;
      }
      reply(result);
    } catch (e) {
      failures++;
      reply(
        {
          error:
            e instanceof Error && !("code" in e) ? e.message : "Request failed",
        },
        400,
      );
    }
  });
  server.on("close", () => db.close());
  return server;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 8080);
  build(process.env.DB_FILE || "local.sqlite").listen(
    port,
    process.env.HOST || "127.0.0.1",
    () => console.log("UI ready at http://127.0.0.1:" + port),
  );
}
