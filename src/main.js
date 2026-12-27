import { scan, cached } from "./discovery";
import { renderArt } from "./art";
import { pairWithTv, tvPaired, forgetTv } from "./lib/ssap";
import { BASE_CATALOG } from "./catalog";
import { lunaCall, isWebOS } from "./lib/luna";
import { exec } from "./lib/apps";
import {
  applyPreload,
  readPreload,
  resetPreload,
  setPreloadOff,
} from "./lib/preload";
import { background, wallpapers } from "./media";

const $ = (id) => document.getElementById(id),
  tv = isWebOS(),
  panel = $("overlay"),
  list = $("list"),
  track = $("track");
const pref = Object.assign(
  {
    size: 6,
    style: "glass",
    bar: true,
    fast: true,
    wall: 0,
    motion: true,
    blur: 25,
    opacity: 22,
    round: 1.45,
    city: ["São Paulo", -23.55, -46.63],
    order: [],
    hidden: [],
    custom: [],
    widgets: true,
    weather: true,
  },
  JSON.parse(localStorage.vue || "{}"),
);
function save() {
  try {
    localStorage.vue = JSON.stringify(pref);
  } catch {
    toast("Sem espaço para salvar os ajustes");
  }
}
let timeout;
function toast(message) {
  clearTimeout(timeout);
  $("toast").textContent = message;
  $("toast").hidden = false;
  timeout = setTimeout(() => ($("toast").hidden = true), 3500);
}
function icon(name) {
  return '<img alt="" src="assets/' + name + '.svg">';
}
function button(container, name, action, symbol) {
  const el = document.createElement("button");
  el.setAttribute("aria-label", name);
  el.title = name;
  if (symbol) el.innerHTML = icon(symbol);
  else el.textContent = name;
  el.onclick = action;
  container.appendChild(el);
  return el;
}
function focus(el) {
  if (!el) return;
  if (el.parentNode === track) {
    el.focus({ preventScroll: true });
  } else el.focus();
}
function back() {
  if (!panel.hidden) {
    if (parentPage) parentPage();
    else closePanel();
  } else if (moving) finish();
  else if (!track.contains(document.activeElement)) home();
  else if (tv) {
    if (window.webOS && webOS.platformBack) webOS.platformBack();
    else window.close();
  }
}
let parentPage,
  previous,
  version = 0;
function menu(title, parent, description) {
  if (panel.hidden) previous = document.activeElement;
  panel.hidden = false;
  parentPage = parent;
  version++;
  document.querySelector("aside h2").textContent = title;
  list.textContent = "";
  if (description) {
    const p = document.createElement("p");
    p.textContent = description;
    list.appendChild(p);
  }
  list.scrollTop = 0;
  focus($("back"));
  return version;
}
function row(title, action, value = "", image) {
  const el = button(list, title, action);
  if (image) {
    const img = document.createElement("img");
    img.src = image;
    el.prepend(img);
  }
  if (value) {
    const span = document.createElement("span");
    span.textContent = value;
    el.appendChild(span);
  }
  if (list.querySelector("button,input") === el) focus(el);
  return el;
}
function input(placeholder, submit) {
  const field = document.createElement("input");
  field.placeholder = placeholder;
  field.setAttribute("aria-label", placeholder);
  field.onkeydown = (e) => {
    if (e.keyCode === 13) {
      e.preventDefault();
      e.stopPropagation();
      submit(field.value.trim());
    }
  };
  list.appendChild(field);
  focus(field);
  return field;
}
function closePanel() {
  version++;
  panel.hidden = true;
  if (previous && previous.isConnected) focus(previous);
  else home();
}
$("back").innerHTML = icon("x");
$("back").ariaLabel = "Voltar";
$("back").onclick = back;
panel.onclick = (e) => {
  if (e.target === panel) closePanel();
};
const entries = ["TV ao vivo", "HDMI 1", "HDMI 2", "HDMI 3", "HDMI 4"].map(
  (title, i) => ({ title, id: "com.webos.app." + (i ? "hdmi" + i : "livetv") }),
);
const catalog = BASE_CATALOG.concat([
  { id: "com.webos.app.lgchannels", title: "LG Channels" },
  { id: "com.globo.globotv", title: "Globoplay" },
  entries[0],
]);
let apps = tv
  ? cached()
  : [0, 1, 2, 3, 11, 4, 6, 8, 9, 12]
      .map((i) => catalog[i])
      .concat(
        catalog.filter((a) =>
          /Browser|Media Player|LG Channels|TV ao vivo|LG Content Store/.test(
            a.title,
          ),
        ),
      );
let pos = 0,
  start = 0,
  moving = false,
  shown = [],
  busy = false;
const manager = "luna://com.webos.applicationManager/";

let lastScan = 0,
  scanning,
  pairing = false,
  pendingApps;
function applyApps(items) {
  if (!items.length || JSON.stringify(items) === JSON.stringify(apps)) return;
  if (moving) {
    pendingApps = items;
    return;
  }
  const current = shown[pos] && shown[pos].id;
  apps = items;
  draw(current);
}
async function discover(force = false) {
  if (!tv) return;
  if (scanning) return scanning;
  if (!force && Date.now() - lastScan < 180000) return;
  lastScan = Date.now();
  scanning = scan(catalog, pref.brew)
    .then((result) => {
      applyApps(result.items);
      if (!result.full && !tvPaired() && !pref.hint) {
        pref.hint = true;
        save();
        toast("Faltam apps? Abra Aplicativos e escolha Conectar à TV.");
      }
      return result;
    })
    .then(
      (result) => {
        scanning = null;
        return result;
      },
      () => {
        scanning = null;
        toast("Não foi possível atualizar a lista.");
        return { items: apps };
      },
    );
  return scanning;
}
async function sync(pair = false) {
  if (pairing) return;
  const v = version;
  pairing = true;
  try {
    if (pair) {
      toast("Confirme a solicitação de conexão da LG na TV.");
      await pairWithTv();
    }
    toast("Buscando aplicativos instalados…");
    if (scanning) await scanning;
    const result = await discover(true);
    if (version === v) library();
    if ((pair || tvPaired()) && !result.paired)
      toast("A TV não enviou a lista pareada. Tente reconectar.");
    else
      toast(
        result.items.length
          ? result.items.length + " aplicativos encontrados"
          : "A TV não enviou aplicativos.",
      );
  } catch {
    toast(
      "Não foi possível conectar. Confira LG Connect Apps nas configurações da TV.",
    );
  } finally {
    pairing = false;
  }
}
function launch(a) {
  if (!tv) {
    menu(
      a.title,
      null,
      "A abertura de aplicativos e entradas está disponível na TV LG com webOS.",
    );
    row("Voltar ao início", closePanel);
    return;
  }
  lunaCall(manager + "launch", { id: a.id, params: {} })
    .then(closePanel)
    .catch(() => toast("Não foi possível abrir " + a.title + " nesta TV"));
}
function all() {
  return apps
    .concat(pref.custom)
    .filter((a, i, v) => v.findIndex((b) => b.id === a.id) === i);
}
$("dock").onscroll = () => {
  $("dock").scrollLeft = 0;
};
function home() {
  focus(track.children[pos] || $("edit"));
}
let renderedStart = -1,
  activeDot;
function select(i) {
  pos = i;
  start = Math.max(0, Math.min(start, shown.length - pref.size));
  if (i < start) start = i;
  if (i >= start + pref.size) start = i - pref.size + 1;
  const dot = $("pages").children[Math.floor(i / pref.size)];
  if (activeDot !== dot) {
    if (activeDot) activeDot.className = "";
    if (dot) dot.className = "current";
    activeDot = dot;
  }
  if (renderedStart === start) return;
  function showWindow(offset, hide) {
    for (let j = offset; j < Math.min(offset + pref.size, shown.length); j++)
      track.children[j].classList.toggle("outside", hide);
  }
  if (renderedStart >= 0) showWindow(renderedStart, true);
  showWindow(start, false);
  renderedStart = start;
  track.style.transform =
    "translateX(calc(" +
    (-start * 100) / pref.size +
    "% - " +
    (start * 1.08) / pref.size +
    "vw))";
}
function draw(current) {
  renderedStart = -1;
  document.body.classList.toggle("large", pref.size < 6);
  const active =
    track.contains(document.activeElement) ||
    document.activeElement === document.body;
  const items = all();
  shown = pref.order
    .map((id) => items.find((a) => a.id === id))
    .filter(Boolean)
    .concat(items.filter((a) => !pref.order.includes(a.id)))
    .filter((a) => !pref.hidden.includes(a.id));
  track.textContent = "";
  $("pages").textContent = "";
  if (!shown.length) shown = [{ title: "Adicionar aplicativo" }];
  shown.forEach((a, i) => {
    const b = button(track, a.title, () => {
      if (moving) finish();
      else if (a.id) launch(a);
      else library();
    });
    b.className = "tile outside";
    b.style.width =
      "calc(" +
      100 / pref.size +
      "% - " +
      (1.08 * (pref.size - 1)) / pref.size +
      "vw)";
    b.style.height = 49 / pref.size + "vw";
    renderArt(b, a);
    b.onfocus = () => select(Array.prototype.indexOf.call(track.children, b));
    if (i % pref.size === 0)
      button($("pages"), "Página " + (i / pref.size + 1), () => {
        start = i;
        focus(track.children[i]);
      }).textContent = "";
  });
  if (current)
    pos = Math.max(
      0,
      shown.findIndex((a) => a.id === current),
    );
  select(Math.min(pos, shown.length - 1));
  if (active && panel.hidden) home();
}
function finish() {
  moving = false;
  if (pendingApps) {
    applyApps(pendingApps);
    pendingApps = null;
  }
  $("edit").innerHTML = icon("pencil-line") + "Organizar";
  save();
  home();
}
function swap(i) {
  if (i < 0 || i >= shown.length) return;
  const a = shown.splice(pos, 1)[0];
  shown.splice(i, 0, a);
  pref.order = shown.map((a) => a.id);
  const target = track.children[i],
    item = track.children[pos];
  track.insertBefore(item, i > pos ? target.nextSibling : target);
  pos = i;
  select(i);
  home();
}
$("edit").onclick = () => {
  if (!shown[0].id) return library();
  if (moving) return finish();
  moving = true;
  $("edit").textContent = "← → Mover · OK para salvar";
  home();
};
function library() {
  menu(
    "Aplicativos",
    null,
    "Escolha um aplicativo para abrir ou alterar sua posição na tela inicial.",
  );
  if (tv) {
    if (!tvPaired())
      row("Conectar à TV", () => sync(true), "Buscar instalados");
    row("Atualizar aplicativos", () => sync(), String(apps.length));
    if (tvPaired())
      row("Esquecer conexão", () => {
        forgetTv();
        library();
      });
  }
  row("Adicionar por ID", addApp, "+");
  all().forEach((a) => {
    const el = row(
      a.title,
      () => {
        menu(a.title, library);
        row("Abrir", () => launch(a));
        row(
          pref.hidden.includes(a.id)
            ? "Mostrar no início"
            : "Ocultar do início",
          () => {
            pref.hidden = pref.hidden.includes(a.id)
              ? pref.hidden.filter((id) => id !== a.id)
              : pref.hidden.concat(a.id);
            save();
            draw();
            library();
          },
        );
        row("Mover para o início", () => {
          pref.hidden = pref.hidden.filter((id) => id !== a.id);
          pref.order = [a.id, ...pref.order.filter((id) => id !== a.id)];
          pos = start = 0;
          save();
          draw();
          closePanel();
          home();
        });
        if (pref.custom.some((c) => c.id === a.id))
          row("Remover atalho", () => {
            pref.custom = pref.custom.filter((c) => c.id !== a.id);
            save();
            draw();
            library();
          });
      },
      pref.hidden.includes(a.id) ? "Oculto" : "›",
    );
    el.className = "appRow";
    renderArt(el, a, true);
  });
}
function addApp() {
  menu(
    "Adicionar aplicativo",
    library,
    "Use o identificador do aplicativo instalado na TV.",
  );
  const id = input("ID do aplicativo", () => focus(name)),
    name = input("Nome", add);
  function add() {
    const value = id.value.trim();
    if (!/^[a-z0-9._-]+$/i.test(value) || all().some((a) => a.id === value))
      return toast("ID inválido ou já cadastrado");
    pref.custom.push({ id: value, title: name.value.trim() || value });
    save();
    draw();
    library();
  }
  row("Adicionar", add);
  focus(id);
}
function search() {
  menu("Buscar", null);
  const field = input("Buscar aplicativos e entradas", () =>
    focus(list.querySelector("button")),
  );
  field.oninput = () => {
    Array.from(list.querySelectorAll("button")).forEach((b) => b.remove());
    all()
      .concat(entries)
      .filter((a) => a.title.toLowerCase().includes(field.value.toLowerCase()))
      .forEach((a) => row(a.title, () => launch(a)));
  };
  field.oninput();
}
for (const [title, sym, action] of [
  [
    "Início",
    "house",
    () => {
      pos = start = 0;
      home();
    },
  ],
  ["Aplicativos", "layout-grid", library],
  [
    "Entradas",
    "hdmi-port",
    () => {
      menu("Entradas");
      entries.forEach((a) => row(a.title, () => launch(a), "›"));
    },
  ],
]) {
  button($("links"), title, action, sym).append(title);
}
button($("tools"), "Buscar", search, "search");
button($("tools"), "Papel de parede", walls, "wallpaper");
button($("tools"), "Configurações", settings, "settings");
function walls() {
  wallpapers({ pref, menu, row, input, toast, save, closePanel, walls });
}
function appearance() {
  document.body.classList.toggle("colorful", pref.style === "color");
  document.body.classList.toggle("bare", !pref.bar);
  document.body.classList.toggle("fast", pref.fast);
  const s = document.body.style;
  s.setProperty("--blur", pref.blur + "px");
  s.setProperty("--round", pref.round + "vw");
  s.setProperty("--opacity", pref.opacity / 100);
  document.body.classList.toggle("still", !pref.motion);
  document.querySelector("main").hidden = !pref.widgets;
  $("weather").hidden = !pref.weather;
}
function settings() {
  menu("Configurações");
  row("Papel de parede", walls, "›");
  function option(title, key, choices, labels, change) {
    const b = row(title, () => cycle(1), labels[choices.indexOf(pref[key])]);
    function cycle(dir) {
      const i =
        (choices.indexOf(pref[key]) + dir + choices.length) % choices.length;
      pref[key] = choices[i];
      if (key === "blur" && pref.fast) {
        pref.fast = false;
        list.querySelector('[title="Modo leve"] span').textContent = "Não";
        toast("Modo leve desligado para aplicar o desfoque.");
      }
      b.lastChild.textContent = labels[i];
      save();
      appearance();
      if (change) change();
    }
    b.adjust = cycle;
  }
  const toggle = (title, key, fn) =>
    option(title, key, [true, false], ["Sim", "Não"], fn);
  option(
    "Estilo dos ícones",
    "style",
    ["glass", "color"],
    ["Vidro", "Coloridos"],
  );
  toggle("Barra fosca", "bar");
  toggle("Modo leve", "fast");
  option(
    "Tamanho dos ícones",
    "size",
    [8, 7, 6, 5, 4],
    ["PP", "P", "M", "G", "GG"],
    draw,
  );
  option("Cantos", "round", [0.35, 1.45, 2.5], ["Retos", "Suaves", "Curvos"]);
  option(
    "Desfoque do vidro",
    "blur",
    [0, 12, 25, 42],
    ["Nenhum", "Leve", "Médio", "Forte"],
  );
  option(
    "Opacidade",
    "opacity",
    [12, 22, 40, 65],
    ["12%", "22%", "40%", "65%"],
  );
  toggle("Animações", "motion", () => background(pref, toast));
  toggle("Relógio e data", "widgets", weather);
  toggle("Mostrar clima", "weather", weather);
  row("Cidade", () => city(settings), pref.city[0]);
  row("Apps pré-carregados da LG", preload, "›");
  toggle("Lista via Homebrew Channel", "brew", () => discover(true));
  row("Tela inicial da LG", () =>
    launch({ id: "com.webos.app.home", title: "Início LG" }),
  );
}
async function preload() {
  if (busy) return toast("Aguarde a alteração em andamento");
  const v = menu(
    "Apps pré-carregados da LG",
    settings,
    "Experimental · Requer TV com root e Homebrew Channel. Desligar o pré-carregamento pode liberar memória após o descarregamento do app, mas a próxima abertura pode demorar mais. A escolha persiste ao reiniciar.",
  );
  if (!tv) {
    row("Voltar às configurações", settings);
    return;
  }
  row("Consultar lista da TV", async () => {
    if (busy) return;
    busy = true;
    try {
      const titles = Object.create(null);
      all().forEach((a) => (titles[a.id] = a.title));
      try {
        const points = JSON.parse(
          await exec("luna-send -n 1 " + manager + "listLaunchPoints '{}'"),
        ).launchPoints;
        points.forEach((a) => {
          if (a.id && a.title) titles[a.id] = a.title;
        });
      } catch {}
      if (version !== v) return;
      const view = await readPreload(titles);
      if (version !== v) return;
      if (!view.supported || (!view.apps.length && !view.read.state.off.length))
        return toast("Nenhum app compatível encontrado");
      list.querySelector("button").remove();
      function confirm(a) {
        menu(
          a ? a.title : "Restaurar todos",
          preload,
          a && !a.off
            ? "Desligar o pré-carregamento nas próximas inicializações? O app continuará instalado."
            : "Voltar às configurações originais da LG?",
        );
        row("Cancelar", preload);
        row("Confirmar", async () => {
          if (busy) return;
          busy = true;
          const page = version;
          try {
            const result = await (a
              ? setPreloadOff(view, a.id, !a.off)
              : resetPreload(view));
            if (result !== "ok") throw Error();
            pref.apply = a
              ? !a.off || view.read.state.off.some((id) => id !== a.id)
              : false;
            save();
            toast("Configuração aplicada");
          } catch {
            toast("A TV não confirmou a alteração");
          } finally {
            busy = false;
            if (version === page) preload();
          }
        });
      }
      view.apps.forEach((a) =>
        row(a.title, () => confirm(a), a.off ? "Desligado" : "Padrão LG"),
      );
      if (view.read.state.off.length)
        row("Restaurar todos", () => confirm(null));
    } catch {
      toast("Verifique o acesso root e o Homebrew Channel");
    } finally {
      busy = false;
    }
  });
}
function clock() {
  const d = new Date();
  document.querySelector("time").textContent = d.toTimeString().slice(0, 5);
  const str = d.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  $("date").textContent = str.charAt(0).toUpperCase() + str.slice(1);
}
async function json(url) {
  const r = await fetch(url);
  if (!r.ok) throw Error();
  return r.json();
}
async function weather() {
  if (!pref.weather || !pref.widgets) return;
  const place = pref.city,
    [name, lat, lon] = place;
  function display(symbol, label) {
    const b = $("weather");
    b.innerHTML = icon(symbol);
    b.append(label);
    const span = document.createElement("span");
    span.textContent = name;
    b.appendChild(span);
  }
  display("cloud-sun", "Clima");
  try {
    const { current: c } = await json(
      "https://api.open-meteo.com/v1/forecast?latitude=" +
        lat +
        "&longitude=" +
        lon +
        "&current=temperature_2m,weather_code,is_day",
    );
    if (place !== pref.city) return;
    const code = c.weather_code;
    display(
      code > 49
        ? "cloud-rain"
        : code >= 3
          ? "cloud"
          : (code ? "cloud-" : "") + (c.is_day ? "sun" : "moon"),
      Math.round(c.temperature_2m) + "°C",
    );
  } catch {
    if (place === pref.city) display("cloud", "Sem conexão");
  }
}
function city(parent) {
  const v = menu(
    "Clima",
    parent,
    "Cidade atual · " + pref.city[0] + "   —   Dados de Open-Meteo",
  );
  const field = input("Digite sua cidade", lookup);
  row("Procurar cidade", () => lookup(field.value.trim()));
  async function lookup(q) {
    if (!q) return;
    try {
      const { results } = await json(
        "https://geocoding-api.open-meteo.com/v1/search?language=pt&count=8&name=" +
          encodeURIComponent(q),
      );
      if (version !== v) return;
      Array.from(list.querySelectorAll("button"))
        .slice(1)
        .forEach((b) => b.remove());
      if (!results) return toast("Cidade não encontrada");
      results.forEach((r) =>
        row([r.name, r.admin1, r.country].filter(Boolean).join(", "), () => {
          pref.city = [r.name, r.latitude, r.longitude];
          save();
          weather();
          if (parent) parent();
          else closePanel();
        }),
      );
      focus(list.querySelectorAll("button")[1]);
    } catch {
      toast("Não foi possível consultar cidades");
    }
  }
}
$("weather").onclick = () => city(null);
const headerButtons = Array.from(document.querySelectorAll("header button"));
document.addEventListener("mouseover", (e) => {
  const b = e.target.closest("button");
  if (
    b &&
    !b.classList.contains("outside") &&
    !moving &&
    b.parentNode !== $("pages") &&
    b !== document.activeElement &&
    panel.hidden === !panel.contains(b)
  )
    focus(b);
});
window.addEventListener("keydown", (e) => {
  const key = e.keyCode,
    b = document.activeElement;
  if (key === 461 || key === 27 || (key === 8 && b.tagName !== "INPUT")) {
    e.preventDefault();
    if (!e.repeat) back();
    return;
  }
  if (key === 9) {
    e.preventDefault();
    return;
  }
  if (key === 13 && b.tagName !== "INPUT") {
    e.preventDefault();
    if (!e.repeat && b !== document.body) b.click();
    return;
  }
  if (key < 37 || key > 40) return;
  const horizontal = key === 37 || key === 39,
    d = key < 39 ? -1 : 1;
  if (horizontal && b.tagName === "INPUT") return;
  e.preventDefault();
  if (!panel.hidden) {
    if (horizontal && b.adjust) return b.adjust(d);
    if (horizontal && key === 37) return back();
    const nodes = Array.from(panel.querySelectorAll("button,input"));
    focus(nodes[nodes.indexOf(b) + d]);
    return;
  }
  if (moving) {
    if (horizontal) swap(pos + d);
    return;
  }
  if (track.contains(b)) {
    if (horizontal) focus(track.children[pos + d]);
    else if (d < 0) focus($("edit"));
  } else if (b === $("edit")) {
    if (key === 40) home();
    else if (key === 37 || key === 38)
      focus(pref.weather && pref.widgets ? $("weather") : headerButtons[5]);
  } else if (b === $("weather")) {
    if (key === 38) focus(headerButtons[0]);
    else if (key === 40) home();
    else if (key === 39) focus($("edit"));
  } else if (headerButtons.includes(b)) {
    if (horizontal) focus(headerButtons[headerButtons.indexOf(b) + d]);
    else if (d > 0)
      focus(
        headerButtons.indexOf(b) < 3 && pref.weather && pref.widgets
          ? $("weather")
          : $("edit"),
      );
  } else home();
});
$("dock").onwheel = (e) => {
  if (panel.hidden && !moving)
    focus(track.children[pos + Math.sign(e.deltaY || e.deltaX)]);
};
function visible() {
  const video = document.querySelector("video");
  if (document.hidden) {
    if (video) video.pause();
    return;
  }
  if (video && pref.motion)
    video.play().catch(() => toast("Não foi possível reproduzir"));
  clock();
  if (!lastScan || Date.now() - lastScan > 180000) weather();
  discover();
}
document.addEventListener("visibilitychange", visible);
appearance();
background(pref, toast);
finish();
draw();
home();
visible();
setInterval(clock, 10000);
setInterval(weather, 1800000);
if (pref.apply && tv) applyPreload();
