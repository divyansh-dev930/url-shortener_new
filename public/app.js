import { $, read, save, item, show, online, post, download } from "./ui.js";
import { create, resolve } from "./engine.js";
const remote = await online(),
  links = read("links", {}),
  slug = location.hash.slice(1);
const base = location.href.split("#")[0];
const valid = (s) =>
  /^[a-z0-9-]{3,32}$/.test(s) && !Object.hasOwn(Object.prototype, s);
const visitId = crypto.randomUUID();
async function access(name, op) {
  if (name === "profile")
    return resolve(
      create({ a: "https://github.com/divyansh-dev930/url-shortener_new" }, 0),
      0,
    );
  if (links[name]?.cloud || (!Object.hasOwn(links, name) && remote))
    return post(name, { op, requestId: visitId });
  if (!Object.hasOwn(links, name)) throw Error("Unknown link");
  const r = resolve(links[name], Date.now(), op === "visit");
  save("links", links);
  return r;
}
async function preview() {
  $("app").innerHTML =
    '<article><h2>Destination preview</h2><pre id="dest"></pre><button id="visit">Continue</button> <a href="./">Home</a></article>';
  $("visit").disabled = true;
  if (!valid(slug)) throw Error("Invalid alias");
  const r = await access(slug, "preview");
  $("dest").textContent = r.target;
  $("visit").disabled = false;
  $("visit").onclick = async () => {
    const next = await access(slug, "visit");
    if (
      next.target !== r.target &&
      !confirm("Campaign changed. Continue to " + next.target + "?")
    )
      return;
    location.assign(next.target);
  };
}
if (slug) preview();
else {
  $("app").innerHTML =
    `<div class="grid"><article><h2>New route</h2><form id="form">
<label>Destination A<input required id="a" type="url" value="https://github.com/divyansh-dev930/url-shortener_new"></label>
<label>Alternate B · optional, round robin<input id="b" type="url" placeholder="https://…"></label>
<label>Alias · lowercase letters, digits and hyphens<input required id="alias" value="portfolio" pattern="[a-z0-9\\-]{3,32}"></label>
<label>Expires locally at · optional<input id="until" type="datetime-local"></label>
<label id="owner">Owner key · leave empty for a local draft<input id="key" type="password" autocomplete="off"></label>
<button>Create route</button></form></article>
<article><h2>Route history</h2><p>Saved on this device. Only published routes and the sample work on other devices.</p><div id="list"></div><button class="alt" id="export">Export JSON</button></article></div>`;
  $("owner").hidden = !remote;
  show(
    remote
      ? "Connected · use the owner key only on your own deployment"
      : "Local preview · draft aliases only work in this browser",
  );
  function render() {
    $("list").replaceChildren();
    for (const name of ["profile", ...Object.keys(links)]) {
      const url = base + "#" + name;
      item(
        "list",
        name +
          " · " +
          (name === "profile"
            ? "sample"
            : links[name].paused
              ? "paused"
              : links[name].cloud
                ? "published"
                : "draft"),
        {
          ...(name === "profile"
            ? {}
            : {
                [links[name].paused ? "Resume" : "Pause"]: async () => {
                  const rec = links[name];
                  if (rec.cloud) {
                    const key = $("key").value;
                    $("key").value = "";
                    if (!key)
                      throw Error(
                        "Enter the owner key in New route, then click the route action.",
                      );
                    rec.paused = (
                      await post(name, { op: "toggle", key })
                    ).paused;
                  } else rec.paused = !rec.paused;
                  save("links", links);
                  render();
                  show(name + (rec.paused ? " paused" : " active"));
                },
              }),
          Preview: () => window.open(url, "_blank", "noopener"),
          Copy: async () => {
            await navigator.clipboard.writeText(url);
            show("Copied " + url);
          },
          Stats: async () => {
            const r = await access(name, "preview");
            let text = name + " • A / B visits: " + r.counts.join(" / ");
            if (
              links[name]?.cloud &&
              (await (await fetch("./api")).json()).features === "analytics"
            ) {
              const rows = await post(name, { op: "stats" });
              text +=
                "\n" +
                rows
                  .map(
                    (row) =>
                      row.day + " UTC · " + row.variant + " · " + row.hits,
                  )
                  .join("\n");
            }
            show(text);
          },
        },
      );
    }
  }
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    const name = $("alias").value;
    if (!valid(name) || name === "profile" || Object.hasOwn(links, name))
      throw Error("Choose a different alias");
    const rec = create(
      {
        a: $("a").value,
        b: $("b").value,
        until: Date.parse($("until").value) || 0,
      },
      Date.now(),
    );
    const key = $("key").value;
    $("key").value = "";
    if (remote && key) {
      await post(name, { ...rec, op: "create", key });
      links[name] = { cloud: true };
    } else links[name] = rec;
    save("links", links);
    render();
    show(
      (links[name].cloud ? "Published " : "Local draft ") + base + "#" + name,
    );
  };
  $("export").onclick = () => download("routes.json", links);
  render();
}
addEventListener("hashchange", () => location.reload());
