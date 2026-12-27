// Where each group of manual chapters sits on the car. Positions are in model space.
const AREAS = [
  { id: "front-susp", name: "Front suspension", codes: ["2B"], pos: "-0.50m -0.16m 0.37m", view: "-35deg 80deg 1.3m" },
  { id: "front-brakes", name: "Front brakes", codes: ["4B"], pos: "-0.61m -0.24m 0.41m", view: "-20deg 85deg 1.1m" },
  { id: "steering", name: "Steering", codes: ["6B", "6C"], pos: "-0.42m -0.20m 0.16m", under: true },
  { id: "lubrication", name: "Engine oil and lubrication", codes: ["1E"], pos: "-0.60m -0.29m 0.03m", under: true },
  { id: "engine", name: "Engine mechanical", codes: ["1D"], pos: "-0.56m 0.04m 0.00m", view: "-60deg 50deg 1.4m" },
  { id: "sensors", name: "Sensors, starter and generator", codes: ["1C", "1I", "1J"], pos: "-0.62m 0.03m 0.20m", view: "-45deg 50deg 1.4m" },
  { id: "fuel", name: "Fuel and ignition", codes: ["1G", "1H"], pos: "-0.48m 0.07m -0.17m", view: "-80deg 45deg 1.4m" },
  { id: "cooling", name: "Cooling and air conditioning", codes: ["1F", "7B"], pos: "-0.76m -0.05m 0.08m", view: "-70deg 75deg 1.4m" },
  { id: "exhaust", name: "Exhaust", codes: ["1K"], pos: "0.08m -0.28m 0.00m", under: true },
  { id: "transaxle", name: "Transaxle and clutch", codes: ["5B", "5C"], pos: "-0.45m -0.24m -0.16m", under: true },
  { id: "driveline", name: "Drive shafts and 4WD driveline", codes: ["3A", "3B", "3C", "3D"], pos: "0.38m -0.25m 0.00m", under: true },
  { id: "brake-control", name: "Brake pedal, booster and ESP", codes: ["4A", "4F"], pos: "-0.40m 0.10m 0.14m", view: "-45deg 50deg 1.4m" },
  { id: "rear-susp", name: "Rear suspension", codes: ["2C"], pos: "0.47m -0.13m 0.38m", view: "30deg 80deg 1.3m" },
  { id: "rear-brakes", name: "Rear and parking brake", codes: ["4C", "4D"], pos: "0.565m -0.235m 0.41m", view: "15deg 85deg 1.1m" },
  { id: "wheels", name: "Wheels", codes: ["2D"], pos: "0.66m -0.235m 0.41m", view: "25deg 85deg 1.2m" },
  { id: "body", name: "Body, airbags and electronics", codes: ["8B", "9B", "9D", "9E", "9F", "9J", "9O", "10B", "10E"], pos: "0.00m 0.22m 0.28m", view: "-10deg 70deg 1.8m" }
];
// Exact bolts: chapter and part name exactly as in torques.json. Tips are taken from the manual procedures.
const BOLTS = [
  { code: "2B", part: "Suspension arm front bushing bolt", pos: "-0.48m -0.29m 0.24m", tip: "Tighten with the vehicle lowered, after bouncing it several times to settle the suspension." },
  { code: "2B", part: "Suspension arm rear bushing bolt", pos: "-0.30m -0.29m 0.22m", tip: "Tighten with the vehicle lowered, after bouncing it several times to settle the suspension." },
  { code: "2B", part: "Suspension arm joint nut", pos: "-0.56m -0.27m 0.38m", tip: "Remove any grease from the taper before connecting, then fit the clip." },
  { code: "2B", part: "Stabilizer joint nut", pos: "-0.54m -0.23m 0.39m", tip: "Hold the stud with a hexagon wrench." },
  { code: "2B", part: "Brake hose mounting bolt", pos: "-0.55m -0.20m 0.39m" },
  { code: "4B", part: "Front brake caliper carrier bolt", pos: "-0.61m -0.22m 0.40m" },
  { code: "4B", part: "Front brake caliper pin bolt", pos: "-0.62m -0.25m 0.40m", tip: "Do not twist the flexible hose when fitting the caliper." },
  { code: "4B", part: "Front brake flexible hose joint bolt", pos: "-0.59m -0.27m 0.40m", tip: "Do not reuse the hose gaskets." },
  { code: "4B", part: "Bleeder plug", pos: "-0.58m -0.21m 0.40m" },
  { code: "4C", part: "Rear brake caliper carrier bolt", pos: "0.57m -0.22m 0.40m" },
  { code: "4C", part: "Rear brake caliper pin bolt", pos: "0.56m -0.25m 0.40m" },
  { code: "1E", part: "Engine oil drain plug", pos: "-0.54m -0.31m 0.00m", tip: "Refit with a new gasket." },
  { code: "1E", part: "Oil filter", pos: "-0.68m -0.30m 0.08m", tip: "Tighten 3/4 of a turn from the point of contact." }
];
const HOME_VIEW = "-35deg 75deg auto", UNDER_VIEW = "-35deg 162deg auto";
const $ = id => document.getElementById(id), car = $("car");
const params = new URLSearchParams(location.search);
const manual = (params.get("m") || "aenap70a").toLowerCase(), topic = params.get("t") || "";
let specs = [], area = null, onlyTopic = false, selected = null;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
const areaOf = code => AREAS.find(a => a.codes.includes(code));
const pageId = id => id.split("#")[0].slice(0, 15);
// Translations of the K12B manual share its page numbers, so links can stay in the reader's language.
const isK12 = manual.slice(3) === "ap70a";
const linkTo = id => { const m = isK12 ? manual : "aenap70a"; return `reader.html?m=${m}&t=${encodeURIComponent(m.toUpperCase() + id.slice(8))}`; };

function makePin(cls, name, pos, onclick) {
  const b = el("button", "pin " + cls);
  b.slot = "hotspot-" + name.toLowerCase().replace(/\W+/g, "-") + "-" + cls;
  b.dataset.position = pos;
  b.dataset.normal = "0m 0m 0m";
  b.dataset.visibilityAttribute = "visible";
  b.setAttribute("aria-label", name);
  b.append(el("span", "", name));
  b.onclick = e => { e.stopPropagation(); onclick(); };
  return b;
}
const normalFor = a => a.under ? "0m -1m 0m" : /50deg|45deg|70deg/.test(a.view) ? "0m 1m 0m" : a.id === "cooling" ? "-1m 0m 0m" : "0m 0m 1m";

function drawPins() {
  car.querySelectorAll(".pin").forEach(p => p.remove());
  AREAS.forEach(a => {
    if (a === area && specs.some(s => s.area === a && s.bolt)) return;
    if (area && a !== area) return;
    const p = makePin("spot", a.name, a.pos, () => openArea(a));
    p.dataset.normal = normalFor(a);
    car.append(p);
  });
  if (!area) return;
  specs.filter(s => s.area === area && s.bolt).forEach(s => {
    const p = makePin("bolt", s.part, s.bolt.pos, () => select(s));
    p.dataset.normal = normalFor(area);
    p.classList.toggle("on", s === selected);
    car.append(p);
  });
}
function look(view, target) {
  car.cameraTarget = target;
  car.cameraOrbit = view;
  $("flipBtn").setAttribute("aria-pressed", parseFloat(view.split(" ")[1]) > 110);
}
function openArea(a) {
  area = a;
  onlyTopic = false;
  selected = null;
  $("qBox").value = "";
  if (a) look(a.under ? "-35deg 150deg 1.6m" : a.view, a.pos);
  else look(HOME_VIEW, "auto auto auto");
  draw();
  $("list").scrollTop = 0;
}
function select(s, scroll = true) {
  selected = s;
  if (area !== s.area) { area = s.area; $("qBox").value = ""; onlyTopic = false; }
  draw();
  look(area.under ? "-35deg 150deg 1.3m" : area.view, s.bolt ? s.bolt.pos : area.pos);
  if (scroll) document.querySelector(".spec.on")?.scrollIntoView({ block: "center" });
}
function card(s) {
  const c = el("div", "spec" + (s === selected ? " on" : ""));
  c.append(el("div", "name", s.part));
  // Staged tightening reads "20 N·m → 40 N·m → +60° (same in kgf-m, same in lbf-ft)".
  if (s.staged) c.append(el("div", "value staged", s.nm.replace(/\s*\([^)]*\)/g, "")), el("div", "units", [...s.nm.matchAll(/\(([^)]*)\)/g)].map(m => m[1]).join(" → ")));
  else c.append(el("div", "value", s.nm + " N·m"), el("div", "units", `${s.lbft} lbf-ft, ${s.kgfm} kgf-m`));
  if (s.part === "Filter cap" && s.lbft === "1.5") c.append(el("div", "special", "The manual prints 1.5 lbf-ft here, which does not match 18 N·m (about 13 lbf-ft)."));
  if (s.special) c.append(el("div", "special", "Special procedure: follow the manual page, not this value alone."));
  if (s.bolt?.tip) c.append(el("div", "tip", s.bolt.tip));
  const row = el("div", "actions"), a = el("a", "", "Open procedure");
  a.href = linkTo(s.see);
  row.append(a);
  if (s.bolt || s.area !== area) {
    const b = el("button", "", "Show on car");
    b.onclick = () => select(s);
    row.append(b);
  }
  c.append(row);
  return c;
}
function draw() {
  const q = $("qBox").value.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean), list = $("list");
  const shown = specs.filter(s => (!area || s.area === area) && (!onlyTopic || s.fromTopic) && words.every(w => (s.part + " " + s.section).toLowerCase().includes(w)));
  list.replaceChildren();
  $("filter").hidden = !area && !onlyTopic;
  $("filterName").textContent = onlyTopic ? "From the procedure you were reading" : area ? area.name : "";
  $("resetBtn").hidden = !area;
  if (!area && !onlyTopic && !q) {
    AREAS.forEach(a => {
      const b = el("button", "area", a.name);
      b.append(el("small", "", specs.filter(s => s.area === a).length + " specs"));
      b.onclick = () => openArea(a);
      list.append(b);
    });
  } else {
    let last = "";
    shown.forEach(s => {
      if (s.section !== last) list.append(el("h2", "", last = s.section));
      list.append(card(s));
    });
    if (!shown.length) list.append(el("p", "empty", "No torque spec matches. Try a shorter word, or open the manual for this part."));
  }
  drawPins();
}

fetch("torques.json").then(r => r.json()).then(all => {
  specs = all.map(s => {
    const code = s.section.split(" - ")[0];
    return { ...s, area: areaOf(code), bolt: BOLTS.find(b => b.code === code && b.part === s.part), fromTopic: !!topic && [s.see, s.file].some(x => pageId(x).slice(8, 15) === topic.slice(8, 15)) };
  });
  // Arriving from a procedure: start with the specs that procedure uses.
  onlyTopic = isK12 && specs.some(s => s.fromTopic);
  if (!topic) $("qBox").value = params.get("q") || "";
  draw();
}).catch(() => $("list").replaceChildren(el("p", "empty", "The torque list did not load. Check your connection and reload the page.")));

$("backBtn").href = "reader.html?m=" + encodeURIComponent(manual) + (topic ? "&t=" + encodeURIComponent(topic) : "");
if (!isK12) {
  $("scope").textContent = "These values are for the K12B 1.2 L engine (AZG412), not the manual you came from. Check the torque in your own manual.";
  $("scope").classList.add("mismatch");
}
$("qBox").oninput = () => { if ($("qBox").value && area) { area = null; selected = null; look(HOME_VIEW, "auto auto auto"); } onlyTopic = false; draw(); };
$("clearBtn").onclick = $("resetBtn").onclick = () => openArea(null);
$("flipBtn").onclick = () => look($("flipBtn").getAttribute("aria-pressed") === "true" ? HOME_VIEW : UNDER_VIEW, "auto auto auto");
$("qualityPick").onchange = e => { car.src = e.target.value; };
$("bgPick").onchange = e => { car.className = e.target.value; };
$("themeBtn").onclick = () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("swift_theme", next);
};
document.addEventListener("click", e => { if (!$("viewMenu").contains(e.target)) $("viewMenu").open = false; });
// Open the page with ?coords=1 to read model positions when placing pins.
if (params.has("coords")) car.addEventListener("click", e => {
  const hit = car.positionAndNormalFromPoint(e.clientX, e.clientY);
  if (!hit) return;
  $("coords").hidden = false;
  $("coords").textContent = ["x", "y", "z"].map(k => hit.position[k].toFixed(2) + "m").join(" ");
});
