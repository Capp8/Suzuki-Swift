const $ = id => document.getElementById(id);
const mainEl = document.querySelector("main");
let allManuals = [], curM = "", curT = "", curToc = [], curMode = "all", imgMap = {}, loadSeq = 0;
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function setMode(mode) {
  curMode = mode;
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t.dataset.mode === mode));
  render();
}
// Saved and recent procedures live in this browser only.
function readList(key) { try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; } }
const isEntry = (x, m, t) => x.m === m && x.t === t;
function remember(topic) {
  const rest = readList("swift_recent").filter(x => !isEntry(x, curM, topic.id));
  localStorage.setItem("swift_recent", JSON.stringify([{ m: curM, t: topic.id, title: topic.title }, ...rest].slice(0, 6)));
}
function toggleSaved() {
  const id = pageId(curT), topic = findTopic(id), list = readList("swift_saved"), rest = list.filter(x => !isEntry(x, curM, id));
  if (!topic) return;
  if (rest.length === list.length) rest.unshift({ m: curM, t: id, title: topic.title });
  localStorage.setItem("swift_saved", JSON.stringify(rest));
  showSaved();
  if (curMode === "saved") render();
}
function showSaved() {
  const on = readList("swift_saved").some(x => isEntry(x, curM, pageId(curT)));
  $("saveBtn").setAttribute("aria-pressed", on);
  $("saveBtn").querySelector(".lbl").textContent = on ? "Saved" : "Save";
}
function openEntry(x) {
  if (x.m === curM) return loadT(x.t);
  const m = allManuals.find(a => a.id === x.m);
  if (!m) return;
  $("langSel").value = m.lang;
  updateModels(m.lang, m.id, x.t, "push");
}
function entryButton(x) {
  const b = el("button", "tbtn flat", x.title), m = allManuals.find(a => a.id === x.m);
  if (m) b.append(el("small", "", `${m.name}, ${m.langName}`));
  b.onclick = () => openEntry(x);
  return b;
}
function toggleNav(open) {
  document.body.classList.toggle("nav-open", open);
  $("menuBtn").setAttribute("aria-expanded", open);
}
async function init() {
  allManuals = await (await fetch("manuals.json")).json();
  try { imgMap = await (await fetch("assets/img-map.json")).json(); } catch(e) {}
  const params = new URLSearchParams(location.search);
  const startId = (params.get("m") || "").toLowerCase();
  const startManual = allManuals.find(x => x.id === startId);
  const lSel = document.getElementById("langSel");
  const langs = [...new Map(allManuals.map(m => [m.lang, m.langName])).entries()];
  langs.forEach(([code, name]) => lSel.add(new Option(name, code)));
  lSel.value = startManual ? startManual.lang : (langs.some(([c]) => c === "en") ? "en" : langs.at(0).at(0));
  lSel.onchange = () => {
    const same = allManuals.filter(x => x.id.slice(3) === curM.slice(3));
    const other = same.find(x => x.lang === lSel.value) || same.find(x => x.lang === "en");
    updateModels(lSel.value, other ? other.id : null, curT, "push");
  };
  // ?q= comes from the search box on the home page.
  $("qBox").value = params.get("q") || "";
  updateModels(lSel.value, startManual ? startManual.id : null, params.get("t"), "replace");
  if ($("qBox").value) toggleNav(true);
}
function updateModels(lang, preferredId, topic, nav) {
  const mSel = document.getElementById("mSel");
  mSel.innerHTML = "";
  const list = ["ap70a", "ap70b", "bp70a", "cp70a"].map(code => {
    const nat = allManuals.find(m => m.lang === lang && m.id.slice(3).toLowerCase() === code);
    const fb = allManuals.find(m => m.lang === "en" && m.id.slice(3).toLowerCase() === code);
    return nat ? { m: nat, suffix: "" } : (fb ? { m: fb, suffix: " [EN]" } : null);
  }).filter(Boolean);
  list.forEach(({ m, suffix }) => mSel.add(new Option(m.name + suffix, m.id)));
  mSel.onchange = () => loadM(mSel.value, curT, "push");
  if (preferredId && list.some(x => x.m.id === preferredId)) mSel.value = preferredId;
  if (list.length) loadM(mSel.value, topic, nav);
}
const MODEL_CODES = { ap70a: "AZG412", ap70b: "AZG414", bp70a: "AZG416", cp70a: "AZH412" };
// Topic ids are the manual id (8 chars) + 7 chars, optionally followed by a
// 3-digit sub-section or "#anchor". Only the first 15 chars name a page.
const pageId = tid => tid.split("#")[0].slice(0, 15);
const findTopic = id => curToc.flatMap(sec => sec.topics).find(t => t.id === id);
// nav: "push" adds a history entry, "replace" rewrites the current one, "none" leaves it alone.
function setUrl(nav) {
  if (nav === "none") return;
  const url = `?m=${curM}` + (curT ? `&t=${encodeURIComponent(curT)}` : "");
  if (nav === "push") {
    history.replaceState({ y: mainEl.scrollTop }, "");
    history.pushState(null, "", url);
  } else history.replaceState(null, "", url);
}
async function loadM(id, topic, nav) {
  const seq = ++loadSeq;
  const toc = await (await fetch(`manuals/${id}/toc.json`)).json();
  if (seq !== loadSeq) return;
  const prevM = curM, prevTitle = topic && findTopic(pageId(topic))?.title;
  curM = id;
  curToc = toc;
  document.getElementById("partsBadge").textContent = MODEL_CODES[id.slice(3).toLowerCase()] || "AZG412";
  document.getElementById("btn3d").href = `torque-3d.html?m=${id}`;
  render();
  // Keep the same procedure open when switching edition. Translations share their numbering, but
  // other engines reuse the same number for different procedures, so there the title must match too.
  let t = topic || "";
  if (t && !/^Foreword/i.test(t)) t = id.toUpperCase() + t.slice(8);
  const match = t && findTopic(pageId(t));
  const sameModel = !prevM || t === topic || prevM.slice(3) === id.slice(3);
  if (match && (sameModel || match.title === prevTitle)) return loadT(t, nav);
  curT = "";
  setUrl(nav);
  showStart();
}
function render() {
  const sb = $("sb"), s = $("qBox").value.trim().toLowerCase();
  sb.replaceChildren();
  if (curMode === "saved") {
    const list = readList("swift_saved").filter(x => !s || x.title.toLowerCase().includes(s));
    if (list.length) sb.append(...list.map(entryButton));
    else sb.append(el("p", "empty", s ? "No saved procedure matches your search." : "Nothing saved yet. Open a procedure and press Save to find it here."));
    return;
  }
  curToc.forEach(sec => {
    const items = sec.topics.filter(t => {
      if (curMode === "dtc" && !t.isDtc) return false;
      if (curMode === "sym" && !t.isSym) return false;
      return !s || t.title.toLowerCase().includes(s) || (t.dtc && t.dtc.toLowerCase().includes(s));
    });
    if (!items.length) return;
    const d = el("details"), sum = el("summary"), { code, name } = sectionParts(sec);
    d.dataset.code = code.toUpperCase();
    d.open = !!s || items.some(t => t.id === pageId(curT));
    sum.append(el("span", "code", code), el("span", "", name), el("span", "count", items.length));
    d.append(sum);
    items.forEach(t => {
      const b = el("button", "tbtn" + (t.id === pageId(curT) ? " active" : ""), t.title);
      b.dataset.id = t.id;
      b.onclick = () => loadT(t.id);
      d.append(b);
    });
    sb.append(d);
  });
  if (!sb.children.length) sb.append(el("p", "empty", s ? "No procedure title matches. Try a part name or a trouble code such as P0300." : "This manual has no entries here."));
}
function sectionParts(sec) {
  const i = sec.title.indexOf(" - ");
  return i < 0 ? { code: "", name: sec.title } : { code: sec.title.slice(0, i), name: sec.title.slice(i + 3) };
}
function openSection(code) {
  $("qBox").value = "";
  setMode("all");
  const d = [...document.querySelectorAll("#sb details")].find(x => x.dataset.code === code.toUpperCase());
  if (!d) return null;
  d.open = true;
  d.scrollIntoView({ block: "start" });
  toggleNav(true);
  return d;
}
function showStart() {
  const m = allManuals.find(x => x.id === curM), box = el("div", "start");
  box.append(el("h1", "", "Swift " + m.name), el("p", "", `${m.count} procedures. Choose a chapter or search by part name or trouble code.`));
  const recent = readList("swift_recent");
  if (recent.length) {
    const grid = el("div", "chapters");
    recent.forEach(x => {
      const b = el("button"), t = el("span", "", x.title), from = allManuals.find(a => a.id === x.m);
      if (from) t.append(el("small", "", `${from.name}, ${from.langName}`));
      b.append(t);
      b.onclick = () => openEntry(x);
      grid.append(b);
    });
    box.append(el("h2", "", "Recently opened"), grid);
  }
  const grid = el("div", "chapters");
  curToc.forEach(sec => {
    const { code, name } = sectionParts(sec), b = el("button");
    b.append(el("b", "", code), el("span", "", name));
    b.onclick = () => openSection(code);
    grid.append(b);
  });
  box.append(el("h2", "", "Chapters"), grid);
  $("content").replaceChildren(box);
  $("pageHead").hidden = $("pager").hidden = true;
  document.title = `${m.name} - Suzuki Swift Service Manual`;
  mainEl.scrollTop = 0;
}
function showChrome(topic) {
  $("pageHead").hidden = $("pager").hidden = !topic;
  if (!topic) return;
  const sec = curToc.find(x => x.topics.includes(topic)), b = el("button", "", sec.title);
  b.onclick = () => openSection(sectionParts(sec).code);
  $("crumb").replaceChildren(b);
  showSaved();
  const all = curToc.flatMap(x => x.topics), i = all.indexOf(topic);
  $("pager").replaceChildren(...[["prev", "Previous", all[i - 1]], ["next", "Next", all[i + 1]]].filter(x => x[2]).map(([cls, label, t]) => {
    const p = el("button", cls);
    p.append(el("small", "", label), t.title);
    p.onclick = () => loadT(t.id);
    return p;
  }));
  document.title = `${topic.title} - Suzuki Swift`;
}
async function loadT(tid, nav = "push", scrollY = 0) {
  const seq = ++loadSeq;
  const cleanId = pageId(tid);
  if (tid === curT && nav === "push") nav = "none";
  const c = document.getElementById("content");
  const samePage = cleanId === pageId(curT) && c.querySelector(".servinfo");
  curT = tid;
  setUrl(nav);
  document.querySelectorAll(".tbtn.active").forEach(x => x.classList.remove("active"));
  const targetBtn = document.querySelector(`#sb .tbtn[data-id="${cleanId}"]`);
  if (targetBtn) {
    targetBtn.classList.add("active");
    if (targetBtn.parentElement) targetBtn.parentElement.open = true;
    targetBtn.scrollIntoView({ block: "nearest" });
  }
  toggleNav(false);
  const topic = findTopic(cleanId);
  showChrome(topic);
  if (topic) remember(topic);
  if (topic) document.getElementById("btn3d").href = `torque-3d.html?m=${curM}&t=${cleanId}&q=` + encodeURIComponent(topic.title.split(" ")[0]);
  if (!samePage) {
    c.innerHTML = "<p>Loading...</p>";
    const res = await fetch(`manuals/${curM}/pages/${cleanId}.html`);
    const html = res.ok ? await res.text() : `<div class="message">This procedure (${cleanId}) is not in this manual. Use the contents or search to find it.</div>`;
    if (seq !== loadSeq) return;
    // Build off-document so the browser never tries to start the Flash plugin.
    const tpl = document.createElement("template");
    // Carriage returns and line-end non-breaking spaces are export leftovers that render as blank lines.
    tpl.innerHTML = html.replace(/&#13;|\r/g, "").replace(/[\u00a0 ]*\n[\u00a0 ]*/g, "\n");
    tpl.content.querySelectorAll("img").forEach(im => {
      const raw = im.getAttribute("src");
      if (raw) im.setAttribute("src", resolveAsset(raw.replace(/^manuals\/[^/]+\/symbol\//i, "assets/symbol/")));
    });
    tpl.content.querySelectorAll("object").forEach(replaceFlash);
    tidyPage(tpl.content);
    c.replaceChildren(tpl.content);
    linkTocTable(c);
  }
  const anchor = tid.includes("#") ? tid.split("#")[1] : (tid.length > 15 ? tid : "");
  const target = anchor && document.getElementById(anchor);
  if (nav === "push") mainEl.focus({ preventScroll: true });
  if (target && !scrollY) target.scrollIntoView();
  else mainEl.scrollTop = scrollY;
}
const resolveAsset = src => imgMap[src.toLowerCase()] || src;
// Most drawings also exist as a larger JPG with the same name; the rest need Ruffle.
const jpgFor = swf => imgMap[swf.toLowerCase().replace(/\.swf$/, ".jpg")];
function replaceFlash(obj) {
  const src = obj.querySelector('param[name="movie"]')?.getAttribute("value") || obj.querySelector("embed")?.getAttribute("src");
  if (!src) return;
  const w = parseInt(obj.getAttribute("width")) || 400, h = parseInt(obj.getAttribute("height")) || 300;
  const el = diagram(src);
  el.classList.add("diagram");
  el.style.width = w + "px";
  el.style.aspectRatio = `${w} / ${h}`;
  obj.replaceWith(el);
}
function diagram(src) {
  const still = /\.swf$/i.test(src) ? jpgFor(src) : resolveAsset(src);
  if (still) {
    const im = document.createElement("img");
    im.src = still;
    im.alt = "Diagram " + still.split("/").pop();
    return im;
  }
  const box = document.createElement("div");
  mountFlash(box, resolveAsset(src));
  return box;
}
let ruffleReady = null;
function loadRuffle() {
  return ruffleReady ||= new Promise((ok, fail) => {
    window.RufflePlayer = { config: { publicPath: "assets/ruffle/", polyfills: false, autoplay: "on", unmuteOverlay: "hidden", splashScreen: false, contextMenu: "off" } };
    const s = document.createElement("script");
    s.src = "assets/ruffle/ruffle.js";
    s.onload = () => ok(window.RufflePlayer.newest());
    s.onerror = () => { ruffleReady = null; s.remove(); fail(new Error("Ruffle did not load")); };
    document.head.appendChild(s);
  });
}
async function mountFlash(box, src) {
  try {
    const ruffle = await loadRuffle();
    if (!box.isConnected) return;
    const player = ruffle.createPlayer();
    player.style.cssText = "display:block;width:100%;height:100%";
    box.appendChild(player);
    await player.ruffle().load({ url: src });
  } catch (e) {
    console.error(e);
    box.textContent = "This diagram could not be displayed (" + src.split("/").pop() + ").";
  }
}
// The factory markup is flat; add the few wrappers the layout needs. Wording is never changed.
function tidyPage(root) {
  root.querySelectorAll(".list").forEach(list => {
    let li = null;
    [...list.childNodes].forEach(n => {
      if (n.classList?.contains("listnum")) {
        if (li?.lastElementChild?.tagName === "BR") li.lastElementChild.remove();
        li = el("div", "li" + (n.textContent.trim().length > 1 ? " wide" : n.textContent.trim() === "•" ? "" : " dash"));
        list.insertBefore(li, n);
      }
      if (li) li.append(n);
    });
    if (li?.lastElementChild?.tagName === "BR") li.lastElementChild.remove();
  });
  // Make each drawing itself the zoom control instead of the small icon under it.
  root.querySelectorAll("a:has(> .expandicon)").forEach(a => {
    const holder = a.parentElement, pic = holder.previousElementSibling?.querySelector(".diagram, img");
    if (!pic) return;
    a.className = "plate";
    a.setAttribute("aria-label", "Enlarge drawing");
    pic.replaceWith(a);
    a.replaceChildren(pic);
    if (!holder.textContent.trim() && !holder.children.length) holder.remove();
  });
  root.querySelectorAll(".diagtest, .diagcond").forEach(t => {
    const w = el("div", "scroll");
    t.replaceWith(w);
    w.append(t);
  });
  root.querySelectorAll(".btnPrecautions").forEach(b => {
    b.tabIndex = 0;
    b.setAttribute("role", "button");
    b.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); b.click(); } };
  });
  const page = root.querySelector(".servinfo"), title = page?.querySelector(":scope > .title");
  if (!title) return;
  title.setAttribute("role", "heading");
  title.setAttribute("aria-level", "1");
  const subs = [...page.querySelectorAll(":scope > .servinfosub")].filter(x => x.querySelector(":scope > .title"));
  subs.forEach(x => {
    const h = x.querySelector(":scope > .title");
    h.setAttribute("role", "heading");
    h.setAttribute("aria-level", "2");
  });
  if (subs.length < 2) return;
  const nav = el("div", "outline");
  subs.forEach(x => {
    const b = el("button", "", x.querySelector(":scope > .title").textContent.trim());
    b.onclick = () => x.scrollIntoView({ behavior: "smooth" });
    nav.append(b);
  });
  title.after(nav);
}
function linkTocTable(c) {
  if (!c.querySelector(".foreword table")) return;
  const codes = new Set(curToc.map(x => sectionParts(x).code.toUpperCase()));
  c.querySelectorAll("td.f-border-center").forEach(codeTd => {
    const code = codeTd.textContent.replace(/\s+/g, "").toUpperCase();
    const titleTd = codeTd.previousElementSibling;
    if (!code || !titleTd || !codes.has(code)) return;
    [titleTd, codeTd].forEach(td => {
      td.classList.add("toc-link");
      td.onclick = () => openSection(code)?.querySelector(".tbtn")?.click();
    });
  });
}
function closeModal() { if ($("modal").open) $("modal").close(); }
function openModal(title, body, isList) {
  const modal = $("modal");
  modal.classList.toggle("list", !!isList);
  $("zoomBtn").hidden = !!isList;
  setZoom(false);
  $("modalTitle").textContent = title;
  if (!modal.open) modal.showModal();
  $("modalBody").replaceChildren(body);
}
function setZoom(on) {
  $("modalBody").classList.toggle("big", on);
  $("zoomBtn").setAttribute("aria-pressed", on);
  if (on) { const b = $("modalBody"); b.scrollTo((b.scrollWidth - b.clientWidth) / 2, (b.scrollHeight - b.clientHeight) / 2); }
}
window.expandImage = function(rawSrc) {
  const pic = diagram(rawSrc);
  pic.classList.add("full");
  openModal("Drawing " + rawSrc.split("/").pop().replace(/\.\w+$/, ""), pic);
};
// Precautions that apply to a procedure: its own sub-section, its section, then section 00.
// In the 7 chars after the manual id, chars 1-3 are the sub-section and char 4 is "0" for precautions.
window.showPrexns = function(tid) {
  const prefix = tid.slice(0, 8), code = tid.slice(8, 11), box = document.createElement("div");
  [...new Set([code + "0", code[0] + "000", "0000"])].forEach(k => {
    const sec = curToc.find(x => x.topics.some(t => t.id.startsWith(prefix + k)));
    if (!sec) return;
    const h = document.createElement("h3");
    h.textContent = sec.title;
    box.appendChild(h);
    sec.topics.filter(t => t.id.startsWith(prefix + k)).forEach(t => {
      const b = document.createElement("button");
      b.className = "tbtn flat";
      b.textContent = t.title;
      b.onclick = () => { closeModal(); loadT(t.id); };
      box.appendChild(b);
    });
  });
  openModal("Precautions", box, true);
};
const vinEl = $("vinBox");
vinEl.value = localStorage.getItem("suzuki_vin") || "";
vinEl.oninput = () => localStorage.setItem("suzuki_vin", vinEl.value.trim());
function openParts() {
  const raw = (document.getElementById("vinBox")?.value || "").trim();
  if (raw.startsWith("http")) { window.open(raw, "_blank", "noopener"); return; }
  const vin = raw.toUpperCase();
  if (vin) {
    if (navigator.clipboard) navigator.clipboard.writeText(vin).catch(() => {});
    window.open("https://partsouq.com/catalogs/suzuki/vehicle/vin/" + encodeURIComponent(vin.toLowerCase()) + "/", "_blank", "noopener");
    return;
  }
  window.open("https://partsouq.com/catalogs/suzuki", "_blank", "noopener");
}
window.loadSIE = id => loadT(id);
window.jumpSIE = id => loadT(id);
window.xref = id => loadT(id);
// Tool drawings are filed under the tool number, with the "TT" prefix.
window.showTool = num => {
  const src = `assets/image/TOOL/TT${num}.jpg`;
  if (imgMap[src.toLowerCase()]) { expandImage(src); $("modalTitle").textContent = "Special tool " + num; }
  else openModal("Special tool " + num, el("p", "empty", "The manual has no drawing for this tool."), true);
};
$("modal").addEventListener("close", () => $("modalBody").replaceChildren());
$("modal").addEventListener("click", e => { if (e.target === $("modal")) closeModal(); });
$("modalClose").onclick = closeModal;
$("zoomBtn").onclick = () => setZoom(!$("modalBody").classList.contains("big"));
$("partsBtn").onclick = openParts;
$("saveBtn").onclick = toggleSaved;
$("printBtn").onclick = () => print();
$("menuBtn").onclick = () => toggleNav(true);
$("backdrop").onclick = () => toggleNav(false);
$("themeBtn").onclick = () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("swift_theme", next);
};
document.querySelectorAll(".tab").forEach(t => { t.onclick = () => setMode(t.dataset.mode); });
document.addEventListener("click", e => { if (!$("parts").contains(e.target)) $("parts").open = false; });
document.addEventListener("keydown", e => {
  if (e.key === "Escape") { toggleNav(false); $("parts").open = false; }
  if (e.key === "/" && !$("modal").open && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) {
    e.preventDefault();
    toggleNav(true);
    $("qBox").focus();
  }
});
window.addEventListener("popstate", e => {
  closeModal();
  const p = new URLSearchParams(location.search), m = allManuals.find(x => x.id === p.get("m")), t = p.get("t");
  if (!m) return;
  if (m.id !== curM) {
    document.getElementById("langSel").value = m.lang;
    updateModels(m.lang, m.id, t, "none");
  } else if (t) loadT(t, "none", e.state?.y || 0);
  else loadM(m.id, "", "none");
});
$("qBox").oninput = render;
init();
