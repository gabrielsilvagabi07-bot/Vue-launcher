import { lunaCall } from "./lib/luna";
import { exec } from "./lib/apps";
import { iconAddress, tvPaired, listTvApps } from "./lib/ssap";

const manager = "luna://com.webos.applicationManager/";
export function cached() {
  try {
    return JSON.parse(localStorage.getItem("vueApps") || "[]");
  } catch {
    return [];
  }
}
function normalize(p) {
  const id = p.appId || p.id;
  if (
    !id ||
    id === "tv.vue.launcher" ||
    id === "google.assistant.promo" ||
    p.visible === false ||
    p.hidden === true ||
    p.type === "service"
  )
    return;
  const path = String(p.largeIcon || p.icon || "");
  const image = iconAddress(
    p.folderPath && !path.includes(":") && !path.startsWith("/") && path
      ? p.folderPath + "/" + path
      : path,
  );
  return {
    id,
    title: p.title || p.appName || id,
    image: image || undefined,
    color: p.iconColor || p.color,
  };
}
async function probe(catalog) {
  const result = [];
  const deadline = Date.now() + 4000;
  let i = 0;
  // Avoid opening dozens of PalmServiceBridge connections on low-memory TVs.
  async function worker() {
    while (i < catalog.length && Date.now() < deadline) {
      const a = catalog[i++];
      try {
        const status = await lunaCall(
          manager + "getAppLoadStatus",
          { appId: a.id },
          1400,
        );
        if (status.exist === true)
          result.push({ id: a.id, title: a.title, color: a.color });
      } catch {}
    }
  }
  await Promise.all(Array.from({ length: 5 }, worker));
  return result;
}
export async function scan(catalog, brew) {
  const sources = [
    lunaCall(manager + "listLaunchPoints", {}, 3200).then(
      (r) => r.launchPoints,
    ),
    lunaCall(manager + "listApps", {}, 3200).then((r) => r.apps),
    probe(catalog),
    tvPaired() ? listTvApps() : null,
    brew
      ? exec("luna-send -n 1 " + manager + "listLaunchPoints '{}'").then(
          (s) => JSON.parse(s).launchPoints,
        )
      : null,
  ];
  const results = await Promise.all(
    sources.map((s) => Promise.resolve(s).catch(() => null)),
  );
  const byId = new Map();
  const known = new Map(catalog.map((a) => [a.id, a]));
  const full =
    (results[3] && results[3].length) || (results[4] && results[4].length);
  // A temporary failure to contact the paired service must not remove its apps.
  if (!full && (tvPaired() || brew)) cached().forEach((a) => byId.set(a.id, a));
  for (const source of [
    results[2],
    results[1],
    results[0],
    results[4],
    results[3],
  ]) {
    if (!Array.isArray(source)) continue;
    for (const point of source) {
      const a = normalize(point);
      if (!a) continue;
      const prev = byId.get(a.id) || {},
        match = known.get(a.id) || {};
      a.title = match.title || a.title;
      a.image = a.image || prev.image;
      a.color = a.color || prev.color || match.color;
      byId.set(a.id, a);
    }
  }
  function rank(a) {
    const i = catalog.findIndex((c) => c.id === a.id);
    if (/^(com\.webos\.app\.|com\.palm\.|amazon\.alexa)/.test(a.id))
      return 1000;
    return i < 0 ? 500 : i;
  }
  const items = Array.from(byId.values()).sort(
    (a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title),
  );
  if (items.length)
    try {
      localStorage.setItem("vueApps", JSON.stringify(items));
    } catch {}
  return { items, paired: !!(results[3] && results[3].length), full: !!full };
}
