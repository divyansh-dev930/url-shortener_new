export const $ = (id) => document.getElementById(id),
  show = (msg) => ($("status").textContent = msg);
export const read = (key, fallback) =>
  JSON.parse(localStorage.getItem(location.pathname + key) ?? "null") ??
  fallback;
export function save(key, value) {
  localStorage.setItem(location.pathname + key, JSON.stringify(value));
}
export function item(parent, label, actions = {}) {
  const el = document.createElement("div");
  el.className = "item";
  el.textContent = label;
  if (Object.keys(actions).length) el.append(document.createElement("br"));
  for (const [name, fn] of Object.entries(actions)) {
    const b = document.createElement("button");
    b.className = "alt";
    b.textContent = name;
    b.onclick = fn;
    el.append(b);
  }
  $(parent).append(el);
}
export function download(name, value) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
window.addEventListener("unhandledrejection", (e) =>
  show(e.reason.message || String(e.reason)),
);
export async function online() {
  try {
    return (await (await fetch("./api")).json()).active === true;
  } catch {
    return false;
  }
}
export async function post(room, action) {
  const response = await fetch("./api/" + room, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(action),
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error);
  return result;
}
