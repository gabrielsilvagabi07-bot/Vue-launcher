const marks = [
  [/youtube/i, "youtube", "#1b1b24"],
  [/netflix/i, "netflix", "#191921"],
  [/prime video|^amazon$/i, "prime", "#10243b"],
  [/disney/i, "disney", "#073e54"],
  [/spotify/i, "spotify", "#111b19"],
  [/apple tv|appletv/i, "apple", "#171821"],
  [/^max$|^hbo|^com\.wbd\.stream$/i, "max", "#31258a"],
];
const glyphs = [
  [/browser|navegador/i, "globe", "#215cac"],
  [/media player|mediadiscovery/i, "clapperboard", "#8644ac"],
  [/homeconnect|dashboard/i, "house", "#156b72"],
  [/alexa/i, "audio-lines", "#0762a3"],
  [/settings/i, "settings", "#394254"],
  [/store|discovery/i, "shopping-bag", "#ac164e"],
  [/channels|livetv|tv ao vivo/i, "tv", "#1f6081"],
  [/gallery/i, "images", "#7945b1"],
  [/crunchyroll/i, "play", "#f56700"],
  [/plex/i, "play", "#8b5003"],
  [/twitch/i, "monitor-play", "#7134ba"],
];
export function renderArt(el, a, compact = false) {
  const match = ([re]) => re.test(a.title) || re.test(a.id);
  const mark = marks.find(match);
  const [, symbol, tint] = mark ||
    glyphs.find(match) || [null, "blocks", "#394568"];
  el.style.setProperty(
    "--brand",
    /^#[a-f0-9]{6}$/i.test(a.color) && !mark ? a.color : tint,
  );
  const image = document.createElement("img");
  image.alt = "";
  image.decoding = "async";
  image.loading = "lazy";
  if (!compact) el.textContent = "";
  el.prepend(image);
  function fallback() {
    image.onerror = null;
    image.src = "assets/" + symbol + ".svg";
    image.className = mark ? symbol : "symbol";
    if (!compact && !mark) {
      const label = document.createElement("span");
      label.textContent = a.title;
      el.appendChild(label);
    }
  }
  if (!mark && a.image) {
    image.className = "native";
    if (!compact) el.setAttribute("data-label", a.title);
    image.onerror = fallback;
    image.src = a.image;
  } else fallback();
}
