export function clean(raw) {
  const url = new URL(raw);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.href.length > 1800
  )
    throw Error(
      "Use an HTTPS address without credentials, up to 1,800 characters.",
    );
  return url.href;
}
export function create(a, now) {
  if (a.until && (!Number.isSafeInteger(a.until) || a.until <= now))
    throw Error("Choose a future expiry");
  return {
    a: clean(a.a),
    b: a.b ? clean(a.b) : null,
    until: a.until || 0,
    counts: [0, 0],
  };
}
export function resolve(record, now, click = false) {
  if (!record) throw Error("Unknown link");
  if (record.paused) throw Error("This route is paused.");
  if (record.until && now >= record.until)
    throw Error("This link has expired.");
  const index = record.b ? (record.counts[0] + record.counts[1]) & 1 : 0;
  if (click) record.counts[index]++;
  return {
    target: index ? record.b : record.a,
    variant: index ? "B" : "A",
    counts: record.counts,
  };
}
