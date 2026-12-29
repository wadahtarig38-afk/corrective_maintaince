/* Corrective Maintenance (group 26).
   - Tabs 1-11: the content of "Corrective Maintenance (1).docx" (js/corrective-doc.js), unchanged, in its original order.
   - Tabs 12-15: Interactive Fault Diagnosis, Practical Repair, Testing and Calibration, Maintenance Documentation.
   - Large window: virtual ultrasound image display + machine with inspectable parts (six fault scenarios).
     "Overheating" opens the existing 3D Power Supply with the full-size cooling fan (powersupply3d.js, fanFault mode).
   Keyboard / trackball repairs reuse items 24 / 25, image quality reuses Image Processing (item 18). No new libraries. */
import { DOC_TABS, DOC_HTML } from "./corrective-doc.js";

const IMG = "images/ip-original.jpg";
let api = null, view = null, psMod = null, ST = null, body = null, tabKey = "definition", base = null, ctx = null, cv = null, token = 0;
const LOG = []; let draft = null;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const now = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };

/* ---------- the six fault scenarios (rows of the "Common faults and solutions" table) ---------- */
const COMPS = { monitor: "Screen / settings / software", port: "Probe connector (port)", probe: "Probe and cable", power: "Power cable and outlet", keyboard: "Keyboard", trackball: "Trackball", vents: "Vents and cooling fan" };
const OK = { monitor: "The screen shows an image and the controls respond.", port: "The probe connector is seated firmly in its port.", probe: "Probe housing and cable look undamaged.", power: "Power cable and outlet are fine; the power LED is on.", keyboard: "The keys respond normally.", trackball: "The trackball moves the cursor normally.", vents: "Vents are clear and the fan is running." };
const SCN = {
  noimage: { name: "Power Failure", comp: "monitor", symptom: "The machine was switched on but there is no image on the screen.", row: "No image",
    causes: { power: "No power (power cable or outlet)", probe: "Loose probe connection", settings: "Wrong settings (gain / depth reset)" }, dxExtra: { psu: "Failed power-supply board" },
    find: { power: { power: "The power cable is unplugged from the outlet and the power LED is off.", monitor: "The screen is completely dark: no backlight.", vents: "The fan is not running (no power).", keyboard: "No response (no power).", trackball: "No response (no power)." },
      probe: { port: "The probe connector is loose in its port; the system reports 'No probe detected'.", monitor: "The screen is on but shows 'No probe detected' and no image." },
      settings: { monitor: "The screen is on but the image is black: Gain and Depth were reset to the minimum." } },
    fixes: { plug: "Check the cable and outlet: plug the machine in", probe: "Reconnect the probe", settings: "Reset the settings to default", psu: "Replace the power supply" }, fix: { power: "plug", probe: "probe", settings: "settings" } },
  lines: { name: "Line Dark", comp: "monitor", symptom: "Vertical dark lines appear in the ultrasound image.", row: "Lines / dark bands", seq: ["reconnect", "second", "compare"],
    causes: { crystal: "Damaged crystal elements in the probe", cable: "Broken cable wire in the probe cable" }, dxFixed: "probe", dxOpts: { probe: "The first probe is faulty", machine: "The machine (power supply / board) is faulty", software: "A software error" },
    find: { crystal: { probe: "Housing and cable look intact, but the dark bands stay where they are when you move the probe: dead elements.", monitor: "Vertical dark bands in the image." },
      cable: { probe: "The cable strain relief near the connector is damaged and a wire is broken (see the picture).", monitor: "Vertical dark bands in the image." } },
    checks: { reconnect: ["Check the probe connection and reconnect it", "You reconnect the probe firmly. The dark lines are still there."], second: ["Test a second probe on the same machine", "The second probe gives a clear image."], compare: ["Compare the two images", "Probe 1: dark vertical bands. Probe 2: clear image on the same machine. The machine is fine, so the first probe is the faulty one."] },
    fixes: { probe: "Replace the probe", cable: "Replace the probe cable", clean: "Clean the probe" }, fix: { crystal: ["probe"], cable: ["cable", "probe"] }, needsOff: true },
  noisy: { name: "Noisy Image", comp: "probe", symptom: "The image is noisy, blurry or too dark and does not show the structures clearly.", row: "Noisy / blurry image", needsOff: true,
    causes: { dirty: "Dirty probe", gain: "Low gain", ground: "Interference / bad grounding" },
    find: { dirty: { probe: "The probe face is covered with dried gel and dirt.", monitor: "Blurry, grainy image. Gain is normal." }, gain: { monitor: "The image is dark and grainy: the Gain control is set very low.", probe: "The probe is clean." }, ground: { monitor: "Noise and streaks across the image, even with normal gain.", probe: "The probe is clean.", power: "The ground wire of the power cable is loose and another device shares the outlet." } },
    fixes: { clean: "Clean the probe", gain: "Adjust the gain", ground: "Check the grounding and remove the interference" }, fix: { dirty: "clean", gain: "gain", ground: "ground" } },
  input: { name: "Keyboard / trackball not working", comp: "keyboard", symptom: "The keyboard or the trackball does not respond.", row: "Keyboard / trackball not working", needsOff: true,
    causes: { kdust: "Dust under the keys (keyboard)", kspill: "Spilled liquid (keyboard)", tdust: "Dust on the sensors and ball (trackball)", tworn: "Worn trackball part" },
    find: { kdust: { keyboard: "Several keys stick; dust is visible between the keys.", trackball: "The trackball works.", monitor: "Typing is missed on the screen." }, kspill: { keyboard: "A sticky residue is under the keys: liquid was spilled.", trackball: "The trackball works." },
      tdust: { trackball: "The ball moves roughly and the cursor stutters; dust and dirt are on the sensors.", keyboard: "The keys work." }, tworn: { trackball: "The ball is worn and the cursor does not follow it even when clean.", keyboard: "The keys work." } },
    fixes: { clean: "Clean it", replace: "Replace the part" }, fix: { kdust: "clean", kspill: "clean", tdust: "clean", tworn: "replace" }, linkFor: { kdust: 24, kspill: 24, tdust: 25, tworn: 25 } },
  overheat: { name: "Overheating / sudden shutdown", comp: "vents", symptom: "The machine gets very hot and shuts down suddenly.", row: "Overheating / shutdown", fan: true,
    causes: { vents: "Blocked vents", fan: "Fan failure" } },
  software: { name: "Software Fault", comp: "monitor", symptom: "The machine shows error messages or freezes.", row: "Software errors",
    causes: { glitch: "A temporary software glitch", corrupt: "Corrupted files", old: "Old version" }, dxExtra: { probe: "Damaged probe" },
    find: { glitch: { monitor: "The application is frozen; the error message appears after a long run." }, corrupt: { monitor: "Error 0x2F: a system file is corrupted; the program stops after starting." }, old: { monitor: "The software is old (v1.2), a known bug; the new version is v2.1." } },
    fixes: { restart: "Restart the machine", update: "Update the software", reinstall: "Reinstall the software" }, fix: { glitch: "restart", corrupt: "reinstall", old: "update" } }
};
const MAIN = ["noimage", "lines", "noisy", "software"], MORE = ["input", "overheat"], ORDER = MAIN.concat(MORE);

/* ---------- state ---------- */
function start(id) {
  const s = SCN[id], vs = Object.keys(s.causes);
  ST = { id, variant: pick(vs), found: {}, done: {}, dx: null, dxOk: false, off: false, disch: false, repaired: false, action: "", msg: "", gain: 1, tested: false, result: null, t0: now(), vw: "fault", fan: null, step: 1, s1: false, s4: false, cable: {}, saved: false, skip: false };
  if (id === "noisy" && ST.variant === "gain") ST.gain = 0.4;
  if (id === "lines" || id === "noisy" || id === "noimage") ST.vw = "fault";
  ST.stage = "diag"; ST.step = 1; setFanMode(!!s.fan); drawView(); showBar(); refresh();
  if (s.fan) api.hint("Overheating: use the 3D Power Supply in this window. Click 'Simulate fan fault', then click the fan to inspect it.");
  else api.hint("Fault scenario: " + s.name + ". Inspect the machine (click its parts), find the cause, repair it, then test.");
}
const seqDone = () => { const s = SCN[ST.id]; return !s.seq || s.seq.every((k) => ST.done[k]); };
function inspect(comp) {
  const s = SCN[ST.id]; if (s.fan) return;
  const f = (s.find && s.find[ST.variant] && s.find[ST.variant][comp]) || OK[comp];
  ST.found[comp] = f; ST.active = comp; showBar(); refresh();
}
function check(k) {
  const s = SCN[ST.id], i = s.seq.indexOf(k);
  if (i > 0 && !ST.done[s.seq[i - 1]]) { ST.msg = "Follow the steps in order: " + s.checks[s.seq[i - 1]][0] + " first."; return refresh(); }
  ST.done[k] = true; ST.found["chk_" + k] = s.checks[k][1]; ST.vw = k === "second" ? "probe2" : k === "compare" ? "compare" : ST.vw; ST.msg = ""; drawView(); showBar(); refresh();
}
function diagnose(k) {
  const s = SCN[ST.id], right = s.dxFixed || ST.variant; ST.dx = k; ST.dxOk = k === right;
  ST.dxMsg = ST.dxOk ? "Correct. " + (s.dxFixed ? "The second probe is clear, so the first probe is faulty." : "This matches what you found: " + s.causes[ST.variant] + ".") : "Not consistent with your findings. Look again at the inspection results" + (s.seq ? " and the comparison of the two probes." : ".");
  refresh();
}
function repair(k) {
  const s = SCN[ST.id];
  if (!ST.dxOk) { ST.msg = "Diagnose the fault first (tab 4)."; return refresh(); }
  if (s.needsOff && !(ST.off && ST.disch)) { ST.msg = "Safety first: switch off and unplug the machine and let the capacitors discharge."; return refresh(); }
  const ok = [].concat(s.fix[ST.variant]).includes(k);
  ST.action = s.fixes[k];
  if (ok) { ST.repaired = true; ST.msg = "✔ " + s.fixes[k] + ": done. Now power the machine on and test it (tab 6)."; if (ST.id === "noisy" && ST.variant === "gain") ST.gain = 1; if (s.needsOff) { ST.off = false; ST.disch = false; ST.msg += " (Power it on again for the test.)"; } ST.vw = "fault"; }
  else ST.msg = "✖ " + s.fixes[k] + " does not solve this fault" + (ST.id === "input" && k === "clean" ? ": the part is worn out." : ST.id === "input" ? ": cleaning is enough here." : ".") + " Re-check your findings.";
  drawView(); showBar(); refresh();
}
function runTest() {
  const s = SCN[ST.id]; ST.tested = true;
  const gainOk = ST.gain >= 0.8 && ST.gain <= 1.3, img = ST.id !== "input" && !s.fan;
  const issues = [];
  if (!ST.repaired) issues.push("The original fault is still present: " + s.symptom);
  if (img && ST.repaired && !gainOk) issues.push(ST.gain < 0.8 ? "Gain is too low: the image is dark. Calibrate the gain." : "Gain is too high: the image is saturated. Calibrate the gain.");
  if (ST.repaired && s.needsOff && ST.off) issues.push("The machine is still switched off.");
  ST.result = { ok: !issues.length, issues, text: !issues.length ? "PASS: the fault is resolved, normal image quality / normal operation." : "FAIL: " + issues.join(" ") };
  ST.vw = "fault"; if (ST.result.ok) ST.booted = true; drawView(); refresh();
  if (ST.result.ok) draft = Object.assign({}, fromST());
}
function fromST() {
  const s = SCN[ST.id];
  return { device: "Ultrasound machine (virtual lab)", model: "Generic educational model", loc: "Virtual Medical Lab", when: ST.t0, desc: s.symptom + " Cause found: " + (s.dxFixed ? (ST.variant === "cable" ? s.causes.cable : s.causes.crystal) : s.causes[ST.variant]) + ".", action: (ST.action || "—") + (ST.id === "lines" ? "; first probe replaced / repaired" : ""), parts: /Replace/.test(ST.action || "") ? ST.action.replace("Replace the ", "") : "None", test: ST.result ? ST.result.text : "Not tested", eng: "", sig: "" };
}

/* ---------- the large display: virtual ultrasound image ---------- */
function loadBase() { return new Promise((res) => { if (base) return res(); const i = new Image(); i.onload = () => { base = i; res(); }; i.src = IMG; }); }
function spec() {
  if (!ST) return { k: "msg", t: ["Choose a fault scenario above", "to start the virtual ultrasound machine"] };
  const id = ST.id, v = ST.variant, fix = ST.repaired;
  if (ST.booting) return { k: "msg", t: ["Restarting…"] };
  if (id === "noimage" && !fix) { if (v === "power") return { k: "off" }; if (v === "probe") return { k: "msg", t: ["NO PROBE DETECTED", "Connect a probe"] }; return { k: "img", gain: 0.02 }; }
  if (id === "lines") return ST.vw === "compare" ? { k: "compare" } : ST.vw === "probe2" || fix ? { k: "img", gain: ST.gain } : { k: "img", gain: ST.gain, bands: true };
  if (id === "noisy" && !fix) return v === "dirty" ? { k: "img", gain: ST.gain, noise: 0.6, blur: 2.2 } : v === "gain" ? { k: "img", gain: ST.gain, noise: 0.5 } : { k: "img", gain: ST.gain, noise: 0.35, streaks: true };
  if (id === "software" && !fix) return { k: "sw", v };
  if (id === "input" && !fix) return { k: "img", gain: ST.gain, note: "Input device not responding" };
  return { k: "img", gain: ST.gain };
}
function paintImg(c, sp, w, h, x0 = 0, bands = false) {
  const g = c, off = document.createElement("canvas"); off.width = w; off.height = h; const o = off.getContext("2d");
  o.filter = `brightness(${Math.max(0, sp.gain ?? 1)}) contrast(${1 + Math.min(0.4, (sp.gain || 1) * 0.1)}) blur(${sp.blur || 0}px)`;
  o.drawImage(base, 0, 0, w, h); o.filter = "none";
  if (bands || sp.bands) { [[0.31, 0.03], [0.47, 0.05], [0.64, 0.025]].forEach(([p, q]) => { const gr = o.createLinearGradient((p - q) * w, 0, (p + q) * w, 0); gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(0.25, "rgba(0,0,0,.93)"); gr.addColorStop(0.75, "rgba(0,0,0,.93)"); gr.addColorStop(1, "rgba(0,0,0,0)"); o.fillStyle = gr; o.fillRect((p - q) * w, 0, 2 * q * w, h); }); }
  if (sp.noise || sp.streaks) {
    const id = o.getImageData(0, 0, w, h), d = id.data, a = (sp.noise || 0) * 120;
    for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * a; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    if (sp.streaks) for (let y = 0; y < h; y += 3 + ((y * 7) % 11)) { const k = 25 + (y % 40); for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; d[i] += k; d[i + 1] += k; d[i + 2] += k; } }
    o.putImageData(id, 0, 0);
  }
  g.drawImage(off, x0, 0);
}
async function drawView() {
  if (!cv || !view) return; await loadBase(); if (!cv) return;
  const W = 640, H = Math.round(640 * base.naturalHeight / base.naturalWidth); cv.width = W; cv.height = H;
  const sp = spec(), g = ctx; g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
  if (sp.k === "img") { paintImg(g, sp, W, H); if (sp.note) { g.fillStyle = "rgba(0,0,0,.6)"; g.fillRect(0, H - 34, W, 34); g.fillStyle = "#ffb347"; g.font = "bold 16px sans-serif"; g.textAlign = "center"; g.fillText("⚠ " + sp.note, W / 2, H - 12); } }
  else if (sp.k === "compare") {
    const a = document.createElement("canvas"); a.width = W / 2; a.height = H; paintImg(a.getContext("2d"), { gain: ST.gain, bands: true }, W / 2, H);
    const b = document.createElement("canvas"); b.width = W / 2; b.height = H; paintImg(b.getContext("2d"), { gain: ST.gain }, W / 2, H);
    g.drawImage(a, 0, 0); g.drawImage(b, W / 2, 0); g.fillStyle = "#2fb8c4"; g.fillRect(W / 2 - 1, 0, 2, H);
    g.font = "bold 16px sans-serif"; g.textAlign = "center"; g.fillStyle = "rgba(0,0,0,.65)"; g.fillRect(0, 0, W, 26); g.fillStyle = "#fff"; g.fillText("Probe 1 (faulty?)", W / 4, 18); g.fillText("Probe 2 (same machine)", 3 * W / 4, 18);
  } else if (sp.k === "sw") {
    g.fillStyle = "#10264a"; g.fillRect(0, 0, W, H); g.fillStyle = "#e8eef7"; g.textAlign = "left"; g.font = "bold 22px monospace";
    const L = sp.v === "corrupt" ? ["APPLICATION ERROR 0x2F", "System file corrupted.", "The program cannot continue."] : sp.v === "old" ? ["Software v1.2 (outdated)", "Known bug: image freezes.", "Update available: v2.1"] : ["Application not responding", "The system is frozen."];
    L.forEach((t, i) => g.fillText(t, 40, 120 + i * 40));
  } else if (sp.k === "msg") { g.fillStyle = "#9db2c7"; g.textAlign = "center"; g.font = "bold 22px sans-serif"; sp.t.forEach((t, i) => g.fillText(t, W / 2, H / 2 - 12 + i * 34)); }
  const cap = view.querySelector(".cm-cap"); if (cap) cap.textContent = ST && sp.k !== "compare" ? (SCN[ST.id].name + (ST.repaired ? " - repaired" : " - fault")) : (ST ? "" : "Virtual ultrasound display");
  const led = view.querySelector(".cm-led"); if (led) led.className = "cm-led" + (sp.k === "off" ? "" : " on");
}

/* ---------- the large window: image display + machine with inspectable parts ---------- */
const HS = { monitor: [13.3, 3.3, 73.3, 43.3], keyboard: [9.3, 56, 50, 20.7], trackball: [62.3, 62.3, 12, 12], port: [77.3, 56.7, 13.3, 7.3], probe: [81.3, 64, 12, 34], power: [0, 77.3, 12, 20.7], vents: [88.7, 6.7, 8.7, 37.3] };
const culprit = () => { if (!ST) return null; const v = ST.variant, i = ST.id; return i === "noimage" ? { power: "power", probe: "port", settings: "monitor" }[v] : i === "lines" ? "probe" : i === "noisy" ? { dirty: "probe", gain: "monitor", ground: "power" }[v] : i === "input" ? (v[0] === "k" ? "keyboard" : "trackball") : i === "software" ? "monitor" : "vents"; };
const MACHINE = `<svg viewBox="0 0 300 300" aria-hidden="true"><rect x="40" y="10" width="220" height="130" rx="8" fill="#1c2733" stroke="#2c3a48"/><rect x="52" y="22" width="196" height="104" rx="3" fill="#05090e"/><rect x="140" y="140" width="20" height="18" fill="#2c3a48"/>
 <rect x="15" y="158" width="270" height="95" rx="10" fill="#222f3c" stroke="#2c3a48"/>${[0, 1, 2].map((r) => Array.from({ length: 10 }, (_, c) => `<rect x="${30 + c * 14.5}" y="${172 + r * 18}" width="12" height="14" rx="2" fill="#3a4a5a"/>`).join("")).join("")}
 <circle cx="205" cy="205" r="18" fill="#0f1720" stroke="#4a5a6a"/><circle cx="205" cy="205" r="10" fill="#8aa0b4"/>
 <rect x="232" y="170" width="40" height="22" rx="3" fill="#10161d" stroke="#4a5a6a"/><rect x="237" y="176" width="12" height="10" fill="#333"/><rect x="254" y="176" width="12" height="10" fill="#333"/>
 <path d="M258 192 C 270 225 250 250 262 268" stroke="#9fb3c6" stroke-width="3" fill="none"/><rect x="252" y="266" width="22" height="28" rx="6" fill="#2fb8c4"/>
 <path d="M15 240 C 0 255 8 275 22 286" stroke="#cfd8e0" stroke-width="3" fill="none"/><rect x="16" y="284" width="16" height="10" fill="#cfd8e0"/>
 ${Array.from({ length: 9 }, (_, i) => `<rect x="268" y="${26 + i * 12}" width="20" height="5" rx="2" fill="#0d141b"/>`).join("")}</svg>`;
function build(viewer) {
  view = document.createElement("div"); view.className = "cm-view";
  view.innerHTML = `<div class="cm-bar" role="group" aria-label="Fault scenarios">${ORDER.map((k) => `<button type="button" data-sc="${k}">${SCN[k].name}</button>`).join("")}</div>
  <div class="cm-main"><aside class="cm-side" aria-label="Fault panel"><h4>Fault Panel</h4><p class="cm-muted">Select a fault to practise</p>${MAIN.map((k, i) => `<button type="button" class="cm-fault" data-sc="${k}"><span>${i + 1}</span>${SCN[k].name}</button>`).join("")}<h5>More faults</h5>${MORE.map((k) => `<button type="button" class="cm-fault sm" data-sc="${k}">${SCN[k].name}</button>`).join("")}</aside>
   <div class="cm-left"><div class="cm-screen"><canvas></canvas><span class="cm-cap"></span><i class="cm-led" title="Power LED"></i></div>
   <div class="cm-tools"><span>Gain</span><button type="button" data-g="0.4">Low</button><button type="button" data-g="1">Optimal</button><button type="button" data-g="2">High</button><input type="range" min="0.1" max="2.5" step="0.05" value="1" aria-label="Gain"><button type="button" data-a="enlarge">⤢ Enlarge</button><button type="button" data-a="ip">Open in Image Processing</button></div>
   <div class="cm-mach">${MACHINE}${Object.entries(HS).map(([k, r]) => `<button type="button" class="cm-hs" data-c="${k}" title="${COMPS[k]}" aria-label="Inspect: ${COMPS[k]}" style="left:${r[0]}%;top:${r[1]}%;width:${r[2]}%;height:${r[3]}%"></button>`).join("")}</div></div>
   <div class="cm-wf"></div></div>`;
  viewer.classList.add("has-cm"); viewer.appendChild(view); cv = view.querySelector("canvas"); ctx = cv.getContext("2d");
  view.onclick = (e) => {
    const wf = e.target.closest(".cm-wf"); if (wf) return act(e, wf);
    const t = e.target.closest("button"); if (!t) return;
    if (t.dataset.sc) start(t.dataset.sc);
    else if (t.dataset.c) { if (!ST) return api.hint("Choose a fault scenario first."); if (SCN[ST.id].fan) return; inspect(t.dataset.c); }
    else if (t.dataset.g) setGain(+t.dataset.g);
    else if (t.dataset.a === "enlarge") zoomCanvas();
    else if (t.dataset.a === "ip") toIP();
  };
  view.oninput = (e) => { if (e.target.type === "range") setGain(+e.target.value, true); };
}
function setGain(g, fromRange) { if (!ST) return api.hint("Choose a fault scenario first."); ST.gain = g; if (!fromRange) view.querySelector("input[type=range]").value = g; drawView(); refresh(); }
function showBar() {
  if (!view) return;
  view.querySelectorAll("[data-sc]").forEach((b) => b.classList.toggle("on", !!ST && b.dataset.sc === ST.id));
  const bad = ST && ST.dxOk && !ST.repaired ? culprit() : null;
  view.querySelectorAll(".cm-hs").forEach((b) => { const c = b.dataset.c; b.classList.toggle("on", !!ST && ST.active === c); b.classList.toggle("done", !!ST && !!ST.found[c]); b.classList.toggle("bad", c === bad); });
  const fan = !!(ST && SCN[ST.id].fan); view.querySelector(".cm-main").hidden = fan;
  const r = view.querySelector("input[type=range]"); if (ST && r) r.value = ST.gain;
}
async function setFanMode(on) {
  const tk = ++token;
  if (!psMod) psMod = await import("./powersupply3d.js");
  if (tk !== token || !view) return;
  psMod.unmount();
  if (on) psMod.mount(api.viewer, { fanFault: true, onExit: exitFan });
  view.hidden = false; view.classList.toggle("over", on);
}
function exitFan() { setTimeout(() => { ST = null; setFanMode(false); drawView(); showBar(); refresh(); api.hint("Back to the Corrective Maintenance screen. Choose a fault scenario to start."); }, 0); }
function overlay(html) { const o = document.createElement("div"); o.className = "cm-zoom"; o.innerHTML = html; o.onclick = () => o.remove(); document.body.appendChild(o); }
function zoomCanvas() { if (cv) overlay(`<img src="${cv.toDataURL()}" alt="Ultrasound image">`); }
function toIP() { if (!ST || !cv) return api.hint("Choose an image fault scenario first."); if (spec().k !== "img" && spec().k !== "compare") return api.hint("There is no ultrasound image to process yet."); window.cmImageForIP = cv.toDataURL("image/png"); api.hint("The image is now loaded in Image Processing: try Live Lab (median, Gaussian, contrast, CLAHE)."); api.openPart(18); }

export function mount(viewer, a) { api = a; api.viewer = viewer; build(viewer); drawView(); showBar(); if (ST && SCN[ST.id].fan) setFanMode(true); }
export function unmount() { token++; if (psMod) psMod.unmount(); if (view) { view.parentNode.classList.remove("has-cm"); view.remove(); } view = cv = ctx = null; body = null; }

/* results coming from the other (existing) simulations */
window.addEventListener("cm-practice", (e) => {
  const d = e.detail || {};
  if (!ST) return;
  if ((d.type === "fan-repaired" || d.type === "keyboard" || d.type === "trackball") && ST) { ST.skip = true; ST.s1 = true; ST.s4 = true; }
  if (d.type === "fan-fault" && ST.id === "overheat") { ST.found.fan = "Fan fault started in the 3D Power Supply."; }
  if (d.type === "fan-repaired" && ST.id === "overheat") {
    ST.variant = d.kind === "dust" ? "vents" : "fan"; ST.dxOk = true; ST.repaired = true; ST.tested = true;
    ST.action = d.action === "clean" ? "Cleaned the cooling fan and the vents" : "Replaced the cooling fan"; ST.parts = d.action === "clean" ? "None" : "Cooling fan";
    ST.result = { ok: true, issues: [], text: "PASS: the fan rotates normally and the temperature returned to normal." }; draft = fromST(); if (ST.parts) draft.parts = ST.parts;
  }
  if ((d.type === "keyboard" || d.type === "trackball") && ST.id === "input" && d.ok && ST.variant[0] === d.type[0]) {
    ST.dxOk = true; ST.repaired = true; ST.tested = true; ST.action = "Maintenance performed with the virtual hands (" + d.type + " maintenance simulation)"; ST.parts = "None";
    ST.result = { ok: true, issues: [], text: "PASS: the " + d.type + " works correctly on the ultrasound screen (functional test)." }; draft = fromST();
  }
  refresh();
});

/* ---------- panels in the information area (tabs 12-15) ---------- */
const btn = (a, label, extra = "", cls = "") => `<button type="button" class="cm-b ${cls}" data-a="${a}" ${extra}>${label}</button>`;
const fig = (src, cap) => `<figure class="cm-fig"><img src="images/${src}" alt="" data-zoom><figcaption><i>${cap}</i></figcaption></figure>`;
const STAGES = [["diag", "1 · Diagnose"], ["repair", "2 · Repair"], ["test", "3 · Test"], ["mlog", "4 · Log"]];
/* ---------- the 7-step workflow (right panel of the large window) ---------- */
const STEPS = ["Fault Description", "Initial Inspection", "Diagnostic Procedure", "Testing", "Corrective Action", "Final Verification", "Maintenance Report"];
const ROWS = ORDER.map((k) => SCN[k].row);
const CPTS = [["lens", "Probe face (lens)", 7, 50], ["body", "Probe housing", 17, 50], ["sr1", "Strain relief (probe end)", 25, 50], ["mid", "Cable, middle section", 50, 24], ["near", "Cable, near the connector", 71, 64], ["sr2", "Strain relief (connector end)", 83, 66], ["conn", "Connector pins", 94, 74]];
const CNORM = { lens: "The lens is intact: no cracks, no delamination.", body: "The housing is intact: no cracks or loose parts.", sr1: "The strain relief is firm; the cable is not kinked at the probe end.", mid: "The insulation is smooth, with no cuts or crushed parts.", near: "No kinks or crushing; the cable runs freely to the connector.", sr2: "The strain relief is firm and the insulation is whole.", conn: "The pins are straight, clean and not corroded." };
const CBAD = { sr2: "DAMAGED: the strain relief is cracked and the cable insulation is torn; a wire is broken. Flexing the cable here makes the dark lines change." };
const cableBad = () => (ST && ST.id === "lines" && ST.variant === "cable" ? "sr2" : null);
const cableAll = () => !!ST && CPTS.every(([k]) => ST.cable && ST.cable[k]);
const nFound = () => Object.keys(ST.found).filter((k) => k.indexOf("chk_") !== 0).length;
function stepDone(n) {
  if (!ST) return false;
  if (ST.skip && n <= 5) return true;
  switch (n) {
    case 1: return !!ST.s1;
    case 2: return nFound() >= 3;
    case 3: return !!ST.dxOk && seqDone() && (ST.id !== "lines" || cableAll());
    case 4: return !!ST.s4;
    case 5: return !!ST.repaired;
    case 6: return !!(ST.result && ST.result.ok);
    case 7: return !!ST.saved;
  }
  return false;
}
const unlocked = () => { let n = 1; while (n < 7 && stepDone(n)) n++; return n; };
const goStage = (s) => { ST.step = Math.min({ diag: 1, repair: 5, test: 6, mlog: 7 }[s] || 1, unlocked()); };
const TESTS = {
  noimage: { power: "Outlet / inlet test: 0 V reaches the machine and the power LED is off. Fault confirmed: no mains power.", probe: "Probe test: the system does not detect any probe on port 1. Fault confirmed: loose probe connection.", settings: "Settings test: Gain = 0 and Depth = minimum. Fault confirmed: the settings were reset." },
  lines: { crystal: "Element test: three groups of elements give no signal. Fault confirmed: dead crystal elements in the probe.", cable: "Continuity test: one wire of the cable has no continuity. Fault confirmed: broken cable wire." },
  noisy: { dirty: "Image test: poor coupling and high noise. Fault confirmed: the probe face is dirty.", gain: "Brightness test: the image is about 40% of normal. Fault confirmed: gain is too low.", ground: "Interference test: mains noise is present and the ground wire is open. Fault confirmed: bad grounding." },
  software: { glitch: "Software check: the application is frozen, but the files are intact. Fault confirmed: temporary glitch.", corrupt: "File check: a system file fails its checksum. Fault confirmed: corrupted files.", old: "Version check: v1.2 installed, v2.1 available. Fault confirmed: old version with a known bug." }
};
const testText = () => ((TESTS[ST.id] || {})[ST.variant]) || ("Test run: the fault is reproduced. Cause confirmed: " + SCN[ST.id].causes[ST.variant] + ".");
const cableSvg = () => `<div class="cm-cable"><svg viewBox="0 0 420 170" aria-hidden="true"><rect x="8" y="48" width="86" height="78" rx="18" fill="#2c3a48" stroke="#41546a" stroke-width="2"/><rect x="12" y="54" width="14" height="66" rx="6" fill="#7fd6e4"/><rect x="88" y="76" width="22" height="22" rx="5" fill="#41546a"/><path d="M108 87 C170 87 170 24 235 42 S320 140 355 112" stroke="#aebdcb" stroke-width="8" fill="none" stroke-linecap="round"/><rect x="338" y="92" width="26" height="42" rx="6" fill="#41546a"/><rect x="360" y="86" width="52" height="54" rx="7" fill="#2fb8c4"/>${[0, 1, 2, 3].map((i) => `<rect x="394" y="${94 + i * 11}" width="14" height="6" rx="2" fill="#0d141b"/>`).join("")}</svg>${CPTS.map(([k, t, x, y]) => `<button type="button" class="cm-pt${ST.cable[k] ? " " + ST.cable[k] : ""}" data-a="cab" data-k="${k}" style="left:${x}%;top:${y}%" title="${t}" aria-label="Inspect: ${t}">${ST.cable[k] === "bad" ? "!" : ST.cable[k] === "ok" ? "✓" : CPTS.findIndex((p) => p[0] === k) + 1}</button>`).join("")}</div>`;
function pCable() {
  const n = Object.keys(ST.cable).length, bad = Object.keys(ST.cable).filter((k) => ST.cable[k] === "bad");
  let h = `<h5>Probe cable inspection (${n}/${CPTS.length} points)</h5><p class="cm-muted">The probe is connected to its cable. Click each numbered point along the probe and its cable; every point shows its condition.</p>${cableSvg()}`;
  if (ST.cableMsg) h += `<p class="${ST.cable[ST.cableLast] === "bad" ? "cm-bad" : "cm-ok"}"><b>${(CPTS.find((p) => p[0] === ST.cableLast) || [0, ""])[1]}:</b> ${ST.cableMsg}</p>`;
  if (n === CPTS.length) { h += `<div class="cm-res ${bad.length ? "bad" : "good"}"><b>Inspection summary:</b> ${CPTS.length} points checked, ${bad.length} damaged. ${bad.length ? "Cable status: DAMAGED at " + CPTS.find((p) => p[0] === bad[0])[1] + ": the cable must be replaced." : "Cable status: INTACT: no external damage, so the fault is inside the probe (crystal elements)."}</div>`; if (bad.length) h += fig("cm-probe-cable.jpg", "Ultrasound probe (GE 4C-D) with a damaged cable strain relief. Source: doc-market.eu"); }
  return h;
}
function pS1() {
  const s = SCN[ST.id];
  let h = `<p class="cm-sym"><b>Fault report:</b> ${s.symptom}</p><p>Look at the ultrasound screen on the left, then <b>classify the fault</b> (the rows of the Common Faults table):</p><div class="cm-chips col">${ROWS.map((r) => `<button type="button" class="cm-chip${ST.s1pick === r ? " on" : ""}" data-a="s1" data-k="${esc(r)}"${ST.s1 ? " disabled" : ""}>${r}</button>`).join("")}</div>`;
  if (ST.s1msg) h += `<p class="${ST.s1 ? "cm-ok" : "cm-bad"}">${ST.s1msg}</p>`;
  return h;
}
function pS2() {
  const s = SCN[ST.id], n = nFound();
  let h = `<p>Inspect the machine: click a part on the machine, or choose it here. Inspect at least <b>3 parts</b> (${Math.min(n, 3)}/3).</p><div class="cm-chips">${Object.entries(COMPS).map(([k, t]) => `<button type="button" class="cm-chip${ST.found[k] ? " got" : ""}" data-a="insp" data-c="${k}">${ST.found[k] ? "✓ " : ""}${t}</button>`).join("")}</div>`;
  const F = Object.entries(ST.found).filter(([k]) => k.indexOf("chk_") !== 0); if (F.length) h += `<ul class="cm-find">${F.map(([k, t]) => `<li><b>${COMPS[k]}:</b> ${t}</li>`).join("")}</ul>`;
  return h;
}
function pS3() {
  const s = SCN[ST.id];
  let h = "";
  if (s.seq) h += `<h5>Troubleshooting steps (in this order)</h5><div class="cm-chips">${s.seq.map((k, i) => `<button type="button" class="cm-chip${ST.done[k] ? " got" : ""}" data-a="chk" data-k="${k}">${ST.done[k] ? "✓ " : (i + 1) + ". "}${s.checks[k][0]}</button>`).join("")}</div>`;
  const F = Object.entries(ST.found).filter(([k]) => k.indexOf("chk_") === 0); if (F.length) h += `<ul class="cm-find">${F.map(([k, t]) => `<li><b>${s.checks[k.slice(4)][0]}:</b> ${t}</li>`).join("")}</ul>`;
  if (ST.msg && !ST.repaired) h += `<p class="cm-bad">${ST.msg}</p>`;
  if (ST.id === "lines") h += pCable();
  const opts = s.dxOpts || Object.assign({}, s.causes, s.dxExtra || {}), lock = !seqDone() || (ST.id === "lines" && !cableAll());
  h += `<h5>What is the cause?</h5>${lock ? `<p class="cm-muted">Finish the ${s.seq ? "troubleshooting steps and the cable inspection" : "inspection"} first.</p>` : `<p class="cm-muted">Use your findings: ${nFound()} part(s) inspected.</p>`}<div class="cm-chips col">${Object.entries(opts).map(([k, t]) => `<button type="button" class="cm-chip${ST.dx === k ? " on" : ""}" data-a="dx" data-k="${k}"${lock ? " disabled" : ""}>${t}</button>`).join("")}</div>`;
  if (ST.dx) h += `<p class="${ST.dxOk ? "cm-ok" : "cm-bad"}">${ST.dxMsg}</p>`;
  return h;
}
function pS4() {
  let h = `<p>Before repairing, run a test that <b>confirms the diagnosis</b> (${ST.dxOk ? SCN[ST.id].causes[ST.variant] ? "your diagnosis" : "" : ""}).</p><p>${btn("ptest", ST.s4 ? "Run the test again" : "▶ Run the diagnostic test", "", "cm-primary")}</p>`;
  if (ST.s4) h += `<div class="cm-res good">${ST.ptext}</div>`;
  return h;
}
function pS5() {
  const s = SCN[ST.id]; let h = "";
  if (s.needsOff) h += `<h5>Safety first</h5><div class="cm-chips">${btn("off", ST.off ? "✔ Machine switched OFF and unplugged" : "⏻ Switch OFF and unplug the machine", "", ST.off ? "on" : "")}${btn("disch", ST.disch ? "✔ Capacitors discharged" : "Wait for the capacitors to discharge", ST.off ? "" : "disabled", ST.disch ? "on" : "")}</div><p class="cm-muted">Use insulated tools, keep hands dry, and never repair a device while a patient is connected.</p>`;
  h += `<h5>Choose the corrective action</h5><div class="cm-chips col">${Object.entries(s.fixes).map(([k, t]) => `<button type="button" class="cm-chip" data-a="rep" data-k="${k}"${ST.repaired ? " disabled" : ""}>${t}</button>`).join("")}</div>`;
  if (ST.msg) h += `<p class="${ST.repaired ? "cm-ok" : "cm-bad"}">${ST.msg}</p>`;
  if (ST.id === "input") h += `<h5>Or repair it with the virtual hands</h5><p>${btn("part", "Open Keyboard Maintenance", 'data-p="24"')} ${btn("part", "Open Trackball Maintenance", 'data-p="25"')}</p><p class="cm-muted">Complete the procedure and press <i>Test Function</i>: a successful test is recorded here.</p>`;
  return h;
}
function pS6() {
  const s = SCN[ST.id], img = ST.id !== "input" && !s.fan; let h = "";
  h += ST.id === "input" ? `<p>Test the keyboard and the trackball: use <i>Test Function</i> in the maintenance simulation, or run the quick test below.</p>` : `<p>Power the machine on, set the gain to the optimal range and scan: the image must be clear.</p>`;
  if (img) h += `<h5>Gain calibration (shown in the large window)</h5><div class="cm-chips">${btn("gain", "Low gain", 'data-v="0.4"')}${btn("gain", "Optimal gain", 'data-v="1"')}${btn("gain", "High gain", 'data-v="2"')}</div><p class="cm-muted">Gain now: ${ST.gain.toFixed(2)} (${ST.gain < 0.8 ? "too low: dark image" : ST.gain > 1.3 ? "too high: saturated image" : "optimal"})</p>`;
  h += `<p>${btn("test", "▶ Power on and run the final test", "", "cm-primary")}</p>`;
  if (ST.result) h += `<div class="cm-res ${ST.result.ok ? "good" : "bad"}">${ST.result.ok ? "✔ " : "✖ "}${ST.result.text}</div>`;
  if (img) h += `<p>${btn("ip", "Open this image in Image Processing")}</p>`;
  return h;
}
function pS7() {
  const s = SCN[ST.id], d = fromST(), bad = ST.id === "lines" ? Object.keys(ST.cable).filter((k) => ST.cable[k] === "bad") : [];
  const rows = [["Fault", s.name], ["Reported symptom", s.symptom], ["Cause found", d.desc.replace(/^.*Cause found: /, "")], ["Parts inspected", nFound() + " of " + Object.keys(COMPS).length]];
  if (ST.id === "lines") rows.push(["Probe cable inspection", bad.length ? "DAMAGED at " + CPTS.find((p) => p[0] === bad[0])[1] : "Intact (fault inside the probe)"]);
  rows.push(["Confirmation test", ST.ptext || "-"], ["Corrective action", ST.action || "-"], ["Parts replaced", ST.parts || d.parts], ["Final verification", ST.result ? ST.result.text : "-"], ["Maintenance status", ST.result && ST.result.ok ? "REPAIRED: returned to service" : "Not completed"]);
  let h = `<div class="cm-res good">✔ Maintenance completed successfully: the fault is repaired and verified.</div><div class="cm-scroll"><table class="cm-tbl"><tbody>${rows.map(([a, b]) => `<tr><th>${a}</th><td>${esc(b)}</td></tr>`).join("")}</tbody></table></div>`;
  h += ST.saved ? `<p class="cm-ok">✔ Saved to the maintenance log (tab 7 · Maintenance Documentation).</p>` : `<p>${btn("rsave", "Save this report to the maintenance log", "", "cm-primary")}</p>`;
  h += `<p>${btn("restart", "Restart this fault")} ${btn("choose", "Choose another fault")} ${btn("tab", "Open the full maintenance log", 'data-t="mlog"')}</p>`;
  return h;
}
function wfIntro() {
  return `<h4 class="cm-h">Maintenance workflow</h4><p>Choose a fault in the <b>Fault Panel</b> (left). A hidden cause is placed in the virtual ultrasound machine. You will work through seven steps: <i>${STEPS.join(" → ")}</i>. Each step unlocks only when the previous one is complete.</p><div class="cm-cards">${MAIN.map((k) => `<button type="button" class="cm-card" data-sc="${k}"><b>${SCN[k].name}</b><span>${SCN[k].symptom}</span></button>`).join("")}</div>`;
}
function wfHTML() {
  const s = SCN[ST.id], un = unlocked(); ST.step = Math.min(ST.step || 1, un); const cur = ST.step;
  let done = 0; for (let i = 1; i <= 7; i++) if (stepDone(i)) done++;
  let h = `<div class="cm-wfh"><b>${s.name}</b><span>${done}/7 steps · ${Math.round(done / 7 * 100)}%</span></div><div class="cm-prog" role="progressbar" aria-valuemin="0" aria-valuemax="7" aria-valuenow="${done}"><i style="width:${done / 7 * 100}%"></i></div>`;
  h += `<div class="cm-steps">${STEPS.map((t, i) => `<button type="button" class="cm-chip cm-st${cur === i + 1 ? " on" : ""}${stepDone(i + 1) ? " got" : ""}" data-a="step" data-n="${i + 1}"${i + 1 > un ? " disabled" : ""} title="${t}">${stepDone(i + 1) ? "✓" : i + 1}<span> ${t}</span></button>`).join("")}</div>`;
  h += `<h4 class="cm-h">Step ${cur} of 7 · ${STEPS[cur - 1]}</h4>` + [pS1, pS2, pS3, pS4, pS5, pS6, pS7][cur - 1]();
  if (cur < 7) h += stepDone(cur) ? `<p class="cm-ok">✔ Step ${cur} complete.</p><p>${btn("next", "Next: " + STEPS[cur] + " →", "", "cm-primary")}</p>` : `<p class="cm-muted">Complete this step to unlock the next one.</p>`;
  if (cur < 7) h += `<p class="cm-foot">${btn("restart", "Restart this fault")} ${btn("choose", "Choose another fault")}</p>`;
  return h;
}
function refresh() {
  const wf = view && view.querySelector(".cm-wf");
  if (wf) { const sc = wf.scrollTop; wf.innerHTML = ST ? (SCN[ST.id].fan ? `<h4 class="cm-h">${SCN[ST.id].name}</h4><p>${SCN[ST.id].symptom}</p><p>Work in the 3D Power Supply above: use <i>Simulate fan fault</i>, inspect the fan, then repair it.</p><p class="${ST.repaired ? "cm-ok" : "cm-p"}">${ST.repaired ? "✔ " + ST.action : "Status: in progress."}</p>` : wfHTML()) : wfIntro(); wf.scrollTop = sc; }
  const el = body && body.querySelector(".cm-live"); if (!el) return;
  el.innerHTML = tabKey === "mlog" ? pLog() : `<h4 class="cm-h">${STAGES.find(([k]) => k === tabKey)[1].slice(4)}</h4><p>This activity runs in the <b>large window at the top</b> (no scrolling needed): the seven-step workflow (fault description, inspection, diagnosis, testing, repair, verification and report) appears there, next to the virtual ultrasound machine.</p>${btn("stage", "Open it in the large window", `data-s="${tabKey}"`, "cm-primary")}`;
}
const FIELDS = [["device", "Device name"], ["model", "Model"], ["loc", "Location"], ["when", "Date and time of the fault"], ["desc", "Fault description"], ["action", "Action taken"], ["parts", "Parts replaced"], ["test", "Test results"], ["eng", "Engineer name"], ["sig", "Signature"]];
function pLog() {
  const d = draft || {};
  let h = `<h4 class="cm-h">Maintenance Documentation (maintenance log)</h4><p>Record the repair: device, date and time of the fault, fault description, action taken and parts replaced, test results, engineer name and signature.</p><form class="cm-form" onsubmit="return false">${FIELDS.map(([k, t]) => `<label><span>${t}</span>${k === "desc" || k === "action" || k === "test" ? `<textarea data-f="${k}" rows="2">${esc(d[k] || "")}</textarea>` : `<input data-f="${k}" value="${esc(d[k] || "")}">`}</label>`).join("")}</form>
  <p>${btn("save", "Save record", "", "cm-primary")} ${ST ? btn("fill", "Fill from my last practice") : ""} ${btn("clear", "Clear form")}</p>`;
  if (LOG.length) h += `<h5>Saved records (${LOG.length})</h5><div class="cm-scroll"><table class="cm-tbl"><thead><tr><th>Date</th><th>Device</th><th>Fault</th><th>Action / parts</th><th>Test</th><th>Engineer</th></tr></thead><tbody>${LOG.map((r) => `<tr><td>${esc(r.when)}</td><td>${esc(r.device)}</td><td>${esc(r.desc)}</td><td>${esc(r.action)} / ${esc(r.parts)}</td><td>${esc(r.test)}</td><td>${esc(r.eng)} ${esc(r.sig)}</td></tr>`).join("")}</tbody></table></div>`;
  return h;
}
function collect(root) { const o = {}; root.querySelectorAll("[data-f]").forEach((e) => { o[e.dataset.f] = e.value.trim(); }); return o; }

/* ---------- content: the Word document tabs + the practice tabs ---------- */
const PRACTICE = {
  function: ["Practice this topic", `${["noimage", "lines", "noisy", "input", "overheat", "software"].map((k) => `<button type="button" class="cm-b" data-sc="${k}">${SCN[k].name}</button>`).join("")}`],
  steps: ["Practice this topic", `<button type="button" class="cm-b cm-primary" data-t="diag">Run the six steps: Interactive Fault Diagnosis</button><button type="button" class="cm-b" data-t="repair">Repair</button><button type="button" class="cm-b" data-t="test">Testing and calibration</button><button type="button" class="cm-b" data-t="mlog">Documentation (step 6)</button>`],
  safety: ["Practice this topic", `<button type="button" class="cm-b" data-t="repair">Practise the safety checks in the repair simulation</button>`],
  relation: ["Open the related sections", `<button type="button" class="cm-b" data-p="24">Keyboard Maintenance</button><button type="button" class="cm-b" data-p="25">Trackball Maintenance</button><button type="button" class="cm-b" data-p="18">Image Processing</button>`],
  faults: ["Practise each fault", `${["noimage", "lines", "noisy", "input", "overheat", "software"].map((k) => `<button type="button" class="cm-b" data-sc="${k}">${SCN[k].row}</button>`).join("")}`],
  pictures: ["Practice with these faults", `<button type="button" class="cm-b" data-sc="lines">Dark bands (probe defect)</button><button type="button" class="cm-b" data-sc="noisy">Noisy / dark image (gain)</button><button type="button" class="cm-b" data-t="test">Gain: low, high and optimal</button><button type="button" class="cm-b" data-p="18">Image Processing</button>`],
  example: ["Practice this case", `<button type="button" class="cm-b cm-primary" data-sc="lines">Vertical dark lines: troubleshoot it</button>`],
  log: ["Practice this topic", `<button type="button" class="cm-b cm-primary" data-t="mlog">Fill in a maintenance log</button>`]
};
function act(e, el) {
    const t = e.target.closest("[data-sc],[data-t],[data-p],[data-a],img[data-zoom]"); if (!t) return;
    if (t.matches("img[data-zoom]")) return overlay(`<img src="${t.src}" alt="">`);
    if (t.dataset.sc) { start(t.dataset.sc); if (api.viewer) api.viewer.scrollIntoView({ behavior: "smooth", block: "nearest" }); return; }
    if (t.dataset.t) { if (ST && view && /^(diag|repair|test|mlog)$/.test(t.dataset.t)) { goStage(t.dataset.t); refresh(); if (api.viewer) api.viewer.scrollIntoView({ behavior: "smooth", block: "nearest" }); return; } return api.openTab(t.dataset.t); }
    if (t.dataset.p) return api.openPart(+t.dataset.p);
    const a = t.dataset.a, k = t.dataset.k;
    if (a === "tab") { if (ST && view && /^(diag|repair|test|mlog)$/.test(t.dataset.t)) { goStage(t.dataset.t); refresh(); } else api.openTab(t.dataset.t); }
    else if (a === "stage") { if (!ST) return api.hint("Choose a fault scenario first (buttons at the top of the large window)."); goStage(t.dataset.s); refresh(); if (api.viewer) api.viewer.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
    else if (a === "part") api.openPart(+t.dataset.p);
    else if (a === "step") { if (ST && +t.dataset.n <= unlocked()) { ST.step = +t.dataset.n; refresh(); } }
    else if (a === "next") { if (ST && stepDone(ST.step)) { ST.step = Math.min(7, ST.step + 1); refresh(); const w = view && view.querySelector(".cm-wf"); if (w) w.scrollTop = 0; } }
    else if (a === "s1") { const r = SCN[ST.id].row; ST.s1pick = k; ST.s1 = k === r; ST.s1msg = ST.s1 ? "Correct: " + r + ". Now inspect the machine." : "Not matching the reported symptom. Read the fault report again."; refresh(); }
    else if (a === "cab") { if (ST && ST.id === "lines") { const bad = cableBad() === k; ST.cable[k] = bad ? "bad" : "ok"; ST.cableLast = k; ST.cableMsg = bad ? CBAD[k] : CNORM[k]; refresh(); } }
    else if (a === "ptest") { ST.s4 = true; ST.ptext = testText(); refresh(); }
    else if (a === "rsave") { const r = Object.assign({}, fromST()); if (ST.parts) r.parts = ST.parts; LOG.push(r); try { localStorage.setItem("cm-log", JSON.stringify(LOG)); } catch (_) { } ST.saved = true; refresh(); }
    else if (a === "choose") { ST = null; setFanMode(false); drawView(); showBar(); refresh(); }
    else if (a === "insp") ST && inspect(t.dataset.c);
    else if (a === "chk") check(k);
    else if (a === "dx") diagnose(k);
    else if (a === "rep") { repair(k); if (ST && ST.repaired && ST.id === "software") { ST.booting = true; drawView(); setTimeout(() => { if (ST) ST.booting = false; drawView(); }, 1400); } }
    else if (a === "off") { ST.off = !ST.off; if (!ST.off) ST.disch = false; refresh(); }
    else if (a === "disch") { t.textContent = "Discharging…"; setTimeout(() => { if (ST) { ST.disch = true; refresh(); } }, 1500); }
    else if (a === "gain") setGain(+t.dataset.v);
    else if (a === "test") runTest();
    else if (a === "ip") toIP();
    else if (a === "restart") start(ST.id);
    else if (a === "save") { const r = collect(el); if (!r.device || !r.desc) { t.textContent = "Fill at least the device and the fault description"; return; } LOG.push(r); try { localStorage.setItem("cm-log", JSON.stringify(LOG)); } catch (_) { } draft = null; refresh(); }
    else if (a === "fill") { draft = ST ? fromST() : null; if (draft && ST.parts) draft.parts = ST.parts; refresh(); }
    else if (a === "clear") { draft = null; refresh(); }
  }
function onRender(el, key) {
  body = el; tabKey = key;
  el.onclick = (e) => act(e, el);
  if (/^(diag|repair|test|mlog)$/.test(key)) refresh();
  if (key === "mlog" && draft === null && ST && ST.result && ST.result.ok) { draft = fromST(); refresh(); }
}
export function getContent() {
  try { const o = JSON.parse(localStorage.getItem("cm-log") || "[]"); if (!LOG.length && Array.isArray(o)) o.forEach((r) => LOG.push(r)); } catch (_) { }
  const c = { dir: "ltr", tabs: DOC_TABS.concat([["diag", "4 · Interactive Fault Diagnosis"], ["repair", "5 · Practical Repair Simulation"], ["test", "6 · Testing and Calibration"], ["mlog", "7 · Maintenance Documentation"]]), onRender };
  DOC_TABS.forEach(([k]) => { const p = PRACTICE[k]; c[k] = { html: DOC_HTML[k] + (p ? `<div class="cm-practice"><b>${p[0]}</b><div>${p[1]}</div></div>` : "") }; });
  ["diag", "repair", "test", "mlog"].forEach((k) => { c[k] = { html: '<div class="cm-live"></div>' }; });
  return c;
}
