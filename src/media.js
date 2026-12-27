const $ = (id) => document.getElementById(id);
const photos = ["fuji", "0", "1", "2"];
const names = ["Sakura", "Lago alpino", "Cordilheira", "Via Láctea"];
function fileStore(file) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("VueMedia", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("media");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result,
        tx = db.transaction("media", file ? "readwrite" : "readonly"),
        store = tx.objectStore("media");
      const op = file ? store.put(file, "wall") : store.get("wall");
      tx.oncomplete = () => {
        db.close();
        resolve(op.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
let objectURL,
  revision = 0;
export async function background(pref, toast) {
  const id = ++revision,
    scene = $("scene"),
    sky = $("sky");
  scene.textContent = "";
  sky.textContent = "";
  if (objectURL) URL.revokeObjectURL(objectURL);
  document.body.classList.toggle("pan", !!(pref.motion && pref.pan));
  let src = "assets/" + photos[pref.wall % 4] + ".jpg",
    video = false;
  if (pref.wall === "file") {
    try {
      const file = await fileStore();
      if (id !== revision) return;
      video = file.type.startsWith("video");
      src = objectURL = URL.createObjectURL(file);
    } catch {
      return toast("Importe o arquivo novamente");
    }
  } else if (pref.wall === "url") {
    src = pref.url;
    video = pref.video;
  }
  const el = document.createElement(video ? "video" : "img");
  el.onerror = () => {
    if (id === revision) {
      el.remove();
      toast("Mídia indisponível. Verifique o endereço ou formato.");
    }
  };
  if (video) {
    el.loop = true;
    el.muted = true;
    el.autoplay = pref.motion;
    el.playsInline = true;
  }
  el.src = src;
  scene.appendChild(el);
  if (pref.motion && pref.wall === 0)
    for (let i = 0; i < 20; i++) {
      const p = document.createElement("i");
      p.style.cssText =
        "left:" +
        Math.random() * 130 +
        "%;animation-duration:" +
        (12 + Math.random() * 12) +
        "s;animation-delay:-" +
        Math.random() * 24 +
        "s;opacity:" +
        (Math.random() * 0.6 + 0.24);
      sky.appendChild(p);
    }
}
export function wallpapers({
  pref,
  menu,
  row,
  input,
  toast,
  save,
  closePanel,
  walls,
}) {
  menu("Papel de parede");
  function choose(wall, pan = false) {
    pref.wall = wall;
    pref.pan = pan;
    if (pan || wall === 0 || (wall === "url" && pref.video)) pref.motion = true;
    save();
    background(pref, toast);
    closePanel();
  }
  names.forEach((n, i) =>
    row(
      i ? n : n + " · Pétalas",
      () => choose(i),
      pref.wall === i && !pref.pan ? "✓" : "",
      "assets/" + photos[i] + ".jpg",
    ),
  );
  row("Lago em movimento", () => choose(1, true), "Animado");
  row("Viagem pelas estrelas", () => choose(3, true), "Animado");
  row("Importar imagem ou vídeo", () => {
    const field = $("file");
    field.value = "";
    field.onchange = async () => {
      const file = field.files[0];
      if (!file) return;
      try {
        await fileStore(file);
        if (file.type.startsWith("video")) pref.motion = true;
        pref.hasFile = true;
        choose("file");
      } catch {
        toast("Falha ao salvar. Tente um arquivo menor ou use um link.");
      }
    };
    field.click();
  });
  if (pref.hasFile) row("Minha mídia", () => choose("file"));
  row("Usar um link", () => {
    menu(
      "Mídia por URL",
      walls,
      "Cole um endereço direto HTTPS de uma imagem ou vídeo compatível com a TV.",
    );
    const f = input("https://…", () => focusFirst());
    function focusFirst() {
      document.querySelector("#list button").focus();
    }
    f.value = pref.url || "";
    function set(video) {
      if (!/^https:\/\/[^\s]+$/i.test(f.value.trim()))
        return toast("Informe um endereço HTTPS");
      pref.url = f.value.trim();
      pref.video = video;
      choose("url");
    }
    row("Usar imagem", () => set(false));
    row("Usar vídeo", () => set(true));
  });
}
