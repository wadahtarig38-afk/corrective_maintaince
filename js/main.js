/* Corrective Maintenance - standalone.
   Extracted from the Virtual Medical Imaging Lab's js/main.js. The mount / render functions below are verbatim copies.
   Items 18, 24 and 25 are not menu entries: they are the tools Corrective Maintenance opens from its own buttons. */
const DATA = {
  ultrasound: {
    name: "Ultrasound",
    groups: [
      { label: "Practical Groups", items: [
        { id: 18, title: "Image Processing", model: "imageproc",
          content: { tabs: [["overview", "Overview"]], overview: "Interactive Image Processing lab (above): the educational content from the project PDF is on the left, the simulator (Median filter, CLAHE, Sobel, Prewitt, Roberts, LoG, Canny, SRAD) in the centre, the metrics on the right and the four processing stages at the bottom. The original MATLAB code is in the expandable panel under the educational content." } },
        { id: 24, title: "Keyboard Maintenance", model: "steps3dKeyboard", content: maintContent("keyboard") },
        { id: 25, title: "Trackball Maintenance", model: "steps3d", content: maintContent("trackball") },
        { id: 26, title: "Corrective Maintenance", model: "corrective", content: { dir: "ltr", tabs: [["definition", "Loading…"]], definition: "Loading the Corrective Maintenance lesson…" } }
      ] }
    ]
  }
};

const FIELDS = [
  ["definition", "Definition"],
  ["function", "Function"],
  ["principle", "Working Principle"],
  ["components", "Internal Components"],
  ["relations", "Relation to Other Parts"],
  ["faults", "Faults & Maintenance"],
  ["images", "Images"]
];

const state = { device: "ultrasound", comp: null, field: "definition", query: "" };
const $ = (id) => document.getElementById(id);

const CM_ID = 26;
const findItem = (id) => DATA.ultrasound.groups.flatMap((g) => g.items).find((x) => x.id === id);

function selectComp(c) {
  state.comp = c;
  state.field = ((c.content && c.content.tabs) || FIELDS)[0][0];
  renderInfo(); loadVideo(c);
  unmountModel();
  $("cmBack").hidden = c.id === CM_ID;
  if (c.model === "corrective") mountCorrective();
  else if (c.model === "imageproc") mountImageProc();
  else if (c.model === "steps3dKeyboard") mountSteps("keyboard");
  else if (c.model === "steps3d") mountSteps("trackball");
}

function unmountModel() {
  if (imageProcModule) imageProcModule.unmount();
  if (stepsModule) stepsModule.detach();
  if (correctiveModule) correctiveModule.unmount();
}

/* ---------- Corrective Maintenance (26): Word document + fault scenarios ---------- */
let correctiveModule = null;
async function mountCorrective() {
  const viewer = $("viewer3d"), hint = $("viewerHint");
  hint.textContent = "Loading Corrective Maintenance…";
  try {
    correctiveModule = correctiveModule || await import("./corrective.js");
    const c = state.comp; if (!c || c.model !== "corrective") return;
    correctiveModule.mount(viewer, {
      hint: (t) => { hint.textContent = t; },
      openTab: (k) => { state.field = k; renderInfo(); },
      openPart: (id) => { const it = DATA.ultrasound.groups.flatMap((g) => g.items).find((x) => x.id === id); if (it) selectComp(it); }
    });
    if (!c.content.onRender) { c.content = correctiveModule.getContent(); state.field = c.content.tabs[0][0]; }
    renderInfo();
    hint.textContent = "Choose a fault scenario at the top of this window, inspect the machine, repair it and test it. The lesson (Word document) is in the tabs below.";
  } catch (err) { console.error(err); hint.textContent = "Could not load Corrective Maintenance. Run the project through a local server and check your internet connection (Three.js)."; }
}

/* ---------- Image Processing (group 18): PDF content + interactive simulator ---------- */
let imageProcModule = null;
async function mountImageProc() {
  const viewer = $("viewer3d"), hint = $("viewerHint");
  hint.textContent = "Loading the image processing lab…";
  try {
    imageProcModule = imageProcModule || await import("./imageproc.js");
    if (!state.comp || state.comp.model !== "imageproc") return;
    imageProcModule.mount(viewer);
    viewer.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (err) {
    console.error(err);
    hint.textContent = location.protocol === "file:"
      ? "Could not load the lab: run the project through a local server (e.g. Live Server or: python -m http.server)."
      : "Could not load the image processing lab.";
  }
}

/* ---------- Keyboard (24) / Trackball (25) Maintenance: 3D interactive simulation above the educational content ---------- */
let stepsModule = null;
async function mountSteps(kind) {
  const comp = state.comp;
  try {
    stepsModule = stepsModule || await import("./steps3d.js");
    if (state.comp === comp) { stepsModule.attach($("viewer3d"), kind); $("viewer3d").scrollIntoView({ behavior: "smooth", block: "nearest" }); }
  } catch (err) {
    console.error(err);
    $("viewerHint").textContent = "Could not load the 3D steps (check the internet connection and use Live Server).";
  }
}

/* ---------- Keyboard (24) & Trackball (25) Maintenance: educational content shown under the 3D simulation ----------
   Text follows the original Keyboard & Control Panel Maintenance guide and the Trackball Maintenance material.
   Each menu item is a { html } value rendered by renderInfo(). Function declarations are hoisted, so DATA can call them. */
function maintContent(kind) {
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const kick = (t) => `<p class="edu-kicker">${esc(t)}</p>`;
  const head = (t, sub) => `<h4 class="edu-h">${esc(t)}</h4>` + (sub ? `<p class="edu-sub">${esc(sub)}</p>` : "");
  const ul = (a) => `<ul class="edu-list">${a.map((x) => `<li>${x}</li>`).join("")}</ul>`;
  const ol = (a) => `<ol class="edu-list">${a.map((x) => `<li>${x}</li>`).join("")}</ol>`;
  const pair = (t, d) => `<b>${esc(t)}:</b> ${esc(d)}`;
  const cards = (a) => `<div class="edu-grid">${a.map((c) => `<div class="edu-card">${c.tag ? `<span class="edu-tag">${esc(c.tag)}</span>` : ""}<b>${esc(c.t)}</b><p>${esc(c.d)}</p></div>`).join("")}</div>`;
  const warn = (t) => `<p class="edu-warn">⚠ ${t}</p>`;
  const note = (t) => `<p class="edu-note">${esc(t)}</p>`;
  const para = (t) => `<p>${esc(t)}</p>`;
  const page = (s) => ({ html: `<div class="edu">${s}</div>` });

  if (kind === "keyboard") {
    const SAFETY = [["Power off and unplug", "Shut down the system and disconnect AC power to prevent electric shock."],
      ["Disconnect transducers", "Remove probes so console disinfectants never contact delicate probe lenses."],
      ["Wear medical gloves", "Protect skin from chemical disinfectants and residual bio-contaminants."],
      ["Use screen lock if supported", "Mindray TE, ME, and Hepatus units offer a 10-second power-on lock for wiping."]];
    const CLEAN = [["Clear gel first", "Wipe residual coupling gel with a dry or mildly soapy gauze pad."],
      ["Lightly dampened cloth", "Wring out excess liquid before touching keys."],
      ["Detail tight seams", "Wipe carefully around soft keys, rotary knobs, and TGC slots."],
      ["Brush I/O ports dry", "Use a soft dry brush for dust in probe sockets."],
      ["Dry thoroughly", "Observe contact time, then wipe off residue."]];
    const TRACK = [["Power Off", "Shut down the system before opening the trackball."],
      ["Unlock Ring", "Twist the retaining ring counterclockwise to lift it out."],
      ["Clean Ball & Rim", "Wipe oil, dust, and gel from ball and inner ring."],
      ["Swab Sensors", "Gently swab the two optical lenses without pressing hard."],
      ["Lock Clockwise", "Reseat ball and ring, then turn clockwise until locked."]];
    const SCHED = [["Between Patients", "Touched keys & trackball", "Remove gel; apply OEM LLD wipe", "Prevent cross-contamination"],
      ["Daily", "Keyboard, display & cables", "Full surface wipe-down; coil cables", "Remove residue & inspect wear"],
      ["Weekly", "Trackball, knobs & sliders", "Clean trackball ring; check loose knobs", "Maintain smooth tactile control"],
      ["Monthly", "Filters & electrical safety", "Clean air filters; verify safety & temp", "Prevent overheating & faults"]];
    const COVERS = [["Custom-fit silicone covers", "Block dust, oil, and gel from entering alphanumeric key gaps."],
      ["Wash covers mildly", "Clean medical-grade silicone with lukewarm water and mild soap; air dry fully."],
      ["Avoid harsh alcohol on covers", "High-concentration alcohol degrades silicone elasticity and causes brittleness."],
      ["Inspect TGC sliders & knobs", "Check for bent stems, stiff travel, or dried gel packed inside slider tracks."]];
    const REFS = [
      ["AIUM (2025). Guidelines for Cleaning and Preparing External- and Internal-Use Ultrasound Transducers and Equipment Between Patients.", "https://www.aium.org/resources/official-statements/view/guidelines-for-cleaning-and-preparing-external--and-internal-use-ultrasound-transducers-and-equipment-between-patients-as-well-as-safe-handling-and-use-of-ultrasound-coupling-gel"],
      ["Philips Healthcare. Care and Cleaning of Ultrasound Systems and Transducers (4535 619 08041_A/795).", "https://www.philips.com/c-dam/b2bhc/master/whitepapers/ultrasound-care-and-cleaning/care-and-cleaning-manuals/CC-US.pdf"],
      ["Siemens Healthineers (2020). Cleaning and Disinfecting the Ultrasound System Quick Reference Guide v4.", "https://cdn0.scrvt.com/39b415fb07de4d9656c7b516d8e2d907/1800000007337935/cc921b85ed96/cleaning_and_disinfecting_the_ultrasound_system_quick_reference_guide_v4_hood05162003098798-07337935_1800000007337935.pdf"],
      ["Mindray. Ultrasound System Cleaning, Disinfection & Sterilization Guide (H-046-013806-00).", "https://www.mindray.com/content/dam/xpace/en/documents/mis-guide-manual/cleaning-and-disinfection-guide/system/H-046-013806-00-system-cleaning-disinfection-guide-35.0-en_ce.pdf"],
      ["GE HealthCare LOGIQ Club / MyTrainer. Trackball Cleaning Procedure.", "https://www.logiqclub.net/korea/mytrainer/en/s8/128"],
      ["NSI Keyboards. Servicing and Cleaning Procedure for X-Range Trackballs.", "https://www.nsi-be.com/media/get/original/1017/cleaning-procedure-laser-trackballs.pdf"],
      ["BluWater Imaging (2024). Best Practices for Operating and Maintaining Ultrasound Machines.", "https://bluwaterimaging.com/best-practices-for-operating-and-maintaining-ultrasound-machines/"],
      ["Advanced Ultrasound (2026). How to Repair an Ultrasound Machine: Basics.", "https://advancedultrasound.com/how-to-repair-an-ultrasound-machine-basics/"]];
    return {
      dir: "ltr",
      tabs: [["rationale", "1. Maintenance Rationale"], ["safety", "2. Pre-cleaning Safety Protocol"], ["chemical", "3. Chemical Compatibility"],
        ["surface", "4. Console Surface & Keycap Cleaning"], ["trackball", "5. Trackball Disassembly & Sensor Care"],
        ["schedule", "6. Preventive Maintenance Schedule"], ["covers", "7. Protective Keyboard Covers & TGC Slider Care"],
        ["trouble", "8. Troubleshooting Common Console Issues"], ["summary", "9. Maintenance Summary"], ["refs", "10. References & Manufacturer Guidelines"]],
      rationale: page(head("Ultrasound Keyboard & Control Panel Maintenance", "Infection control, safe cleaning protocols, trackball care, and preventive troubleshooting")
        + note("Clinical Equipment Care · Sonography & Biomedical Guide") + kick("01 · RATIONALE")
        + head("Why console keyboard maintenance matters", "Four clinical and technical risks of neglected control panels")
        + cards([{ tag: "Safety", t: "Infection Control", d: "Low-level disinfection of touched console surfaces interrupts cross-contamination between patients." },
          { tag: "Hardware", t: "Fluid Ingress Prevention", d: "Excess gel or sprayed cleaner seeps under keys and into circuit boards, causing short circuits." },
          { tag: "Workflow", t: "Tactile Reliability", d: "Buildup around keys, trackballs, and sliders causes sticky controls, cursor drift, and stuck-key alarms." },
          { tag: "Compliance", t: "Warranty Protection", d: "Unapproved chemicals or liquid pooling inside housings can permanently damage plastics and void OEM warranties." }])),
      safety: page(kick("02 · PREPARATION") + head("Pre-cleaning safety protocol", "Four mandatory steps before applying any cleaner")
        + ol(SAFETY.map((s) => pair(s[0], s[1])))
        + warn("<b>Never clean live:</b> Energized unsealed panels risk electric shock.")
        + note("Practise steps 1–3 (power off and unplug, disconnect transducers, wear gloves) in the 3D simulation above.")),
      chemical: page(kick("03 · CHEMICAL COMPATIBILITY") + head("Approved cleaners vs. prohibited solvents", "Wrong chemicals cloud displays, crack plastics, and fade key legends")
        + `<div class="edu-two"><div class="edu-ok"><b>Approved Agents</b>` + ul(["Mild detergent on a lightly dampened microfiber cloth", "OEM-approved LLD wipes listed in your Instructions for Use",
          "Isopropyl alcohol (≤70%) where permitted by vendor", "Immediate dry wipe to remove cleaner residue"])
        + `</div><div class="edu-bad"><b>Prohibited Chemicals</b>` + ul(["Strong solvents: acetone, MEK, paint thinner, chlorinated cleaners", "High-strength alcohol (>70% IPA) or hand sanitizers",
          "Aerosol sprays directed onto keys or monitor screens", "Bleach, ammonia, or paper towels on display screens"]).replace(/>70%/g, "&gt;70%")
        + `</div></div>` + warn("Always verify exact wipe compatibility in your OEM Instructions for Use (IFU)")),
      surface: page(kick("04 · CONSOLE TECHNIQUE") + head("Surface and keycap cleaning steps", "Control moisture so fluids never enter seams or housings")
        + ul(CLEAN.map((s) => pair(s[0], s[1]))) + note("Practise these steps (clear gel, dampened cloth, seams, ports, dry) in the 3D simulation above: steps 4–8.")),
      trackball: page(kick("05 · TRACKBALL MAINTENANCE") + head("Trackball disassembly and sensor care", "Five steps to restore smooth tracking without damaging lenses")
        + cards(TRACK.map((s, i) => ({ tag: "STEP " + (i + 1), t: s[0], d: s[1] })))
        + warn("Never spray cleaner into the cavity; hard pressure can shift or scratch optical lenses.")
        + note("Practise these five steps in the Trackball Maintenance simulation (group 25).")),
      schedule: page(kick("06 · PREVENTIVE CADENCE") + head("Recommended maintenance schedule", "Consistent intervals prevent gel hardening and costly control panel replacements")
        + `<div class="edu-table"><table><thead><tr><th>Interval</th><th>Target Area</th><th>Key Maintenance Action</th><th>Primary Purpose</th></tr></thead><tbody>`
        + SCHED.map((r) => `<tr>${r.map((c, k) => `<${k ? "td" : "th scope=\"row\""}>${esc(c)}</${k ? "td" : "th"}>`).join("")}</tr>`).join("") + `</tbody></table></div>`
        + note("Maintain imaging rooms at 68–75°F (20–24°C) and 30–60% relative humidity to protect electronics.")),
      covers: page(kick("07 · BARRIER PROTECTION") + head("Protective keyboard covers and TGC slider care", "Physical shields extend keycap life while slider slots demand careful wiping")
        + ul(COVERS.map((s) => pair(s[0], s[1])))),
      trouble: page(kick("08 · DIAGNOSTICS") + head("Troubleshooting common console issues", "Recognize early warning signs and escalate internal faults")
        + cards([{ tag: "Keys", t: "Stuck Keys & Alarms", d: "Dried gel jams switches, triggering continuous buzzer dings and unresponsive keys." },
          { tag: "Cursor", t: "Erratic Trackball", d: "Lint or residue on the retaining ring or optical lens blocks tracking." },
          { tag: "Hardware", t: "Intermittent Controls", d: "Fluid seepage beneath the panel requires trained biomedical board inspection." },
          { tag: "Display", t: "Cloudy Touchscreens", d: "Caused by unapproved glass cleaners, bleach, or dried disinfectant residue." }])),
      summary: page(kick("SUMMARY") + head("Four habits for lasting consoles")
        + ol(["<b>Power off and unplug</b> before deep cleaning, and disconnect transducers first.", "<b>Wipe, never spray</b> using OEM-approved LLD wipes or lightly dampened microfiber cloths.",
          "<b>Clean the trackball</b> gently by unlocking the ring counterclockwise and swabbing sensors lightly.", "<b>Protect and escalate</b> with custom keyboard covers and prompt biomedical service for fluid ingress."])
        + warn("<b>Follow Your OEM IFU:</b> Always check your specific ultrasound model's Instructions for Use before introducing any new disinfectant.")
        + note("CLINICAL ULTRASOUND MAINTENANCE PROTOCOL")),
      refs: page(kick("REFERENCES") + head("Sources & Manufacturer References")
        + ul(REFS.map((r) => `${esc(r[0])} <a href="${r[1]}" target="_blank" rel="noopener">${esc(r[1])}</a>`)))
    };
  }

  /* ---------- trackball ---------- */
  const COMP = [
    ["1. Trackball (Ball)", "The spherical part operated by the user's fingers. It controls cursor movement by rotating when touched, and its movement is detected by internal sensors.", "dirt accumulation and difficult rotation.", ""],
    ["2. Bearings", "Support the rotating ball, reduce friction and allow smooth movement. They help maintain stable ball movement.", "dirt accumulation and mechanical wear.", "Regular inspection and cleaning of accessible areas help maintain their performance."],
    ["3. Shafts or Rollers", "Transfer the movement of the ball to the sensing system. They rotate when the ball moves, allowing the system to detect cursor movement.", "dirt accumulation, mechanical wear and misalignment.", "Regular cleaning and inspection help maintain their proper operation."],
    ["4. Optical Sensors", "Use light to identify the direction and amount of movement, and transmit this information to the system to control cursor movement.", "dust accumulation and sensor failure.", "Regular and careful cleaning of the sensor area helps maintain proper performance."],
    ["5. Electronic Circuit", "Receives and processes signals from the sensors and transfers movement information to the ultrasound machine.", "damaged electronic components and loose connections.", "Regular inspection of the circuit and electrical connections helps maintain proper operation."],
    ["6. Housing", "The outer structure that contains and protects the internal components. It holds the ball in position while allowing it to rotate freely.", "cracks and dirt accumulation.", "Regular cleaning and inspection help maintain its condition."],
    ["7. Retaining Ring", "Holds the ball inside its housing while allowing it to rotate. It may become loose or break.", "", ""]];
  return {
    dir: "ltr",
    tabs: [["intro", "1. Introduction"], ["functions", "2. Functions of Trackball"], ["principle", "3. Working Principle of the Trackball"],
      ["components", "4. Components of the Trackball"], ["relations", "5. Relationship with Other Parts of the Ultrasound Machine"],
      ["faults", "6. Common Faults and Maintenance"], ["preventive", "7. Preventive Maintenance"]],
    intro: page(head("Ultrasound Trackball Maintenance")
      + note("University of Science and Technology, Faculty of Engineering, Department of Biomedical Engineering")
      + note("Presented by: Marwa Abubakr Alfadil Mohammed, Mozan Imad Eldin Ismail Altayeb, Mahna Alhag Mohammed Margi")
      + para("A trackball is a pointing device used in an ultrasound machine to control the movement of the cursor on the display screen. It consists of a round ball that can be rotated in different directions using the operator's fingers. When the operator moves the ball, the cursor moves on the screen in the same direction. The trackball allows the operator to interact with the ultrasound machine easily and accurately without touching the display screen.")
      + para("It is commonly used during ultrasound examinations to:")
      + ul(["Select different functions.", "Position measurement markers.", "Adjust images.", "Control different options on the machine."])),
    functions: page(head("Functions of Trackball")
      + para("The trackball is an important input device in an ultrasound machine. Its main function is to help the operator control the cursor and interact with different functions displayed on the screen.")
      + ol([pair("Cursor Movement", "Moves the cursor in different directions on the display screen."),
        pair("Selecting Functions", "Allows the operator to select different options and functions in the ultrasound machine."),
        pair("Positioning Measurement Markers", "Helps the operator place measurement points accurately on ultrasound images."),
        pair("Adjusting Measurements", "Allows the operator to move measurement markers when measuring distances and other parameters."),
        pair("Image Control", "Helps the operator select and adjust different elements during image examination."),
        pair("Menu Navigation", "Allows the operator to move between different menus and options on the screen.")])),
    principle: page(head("Working Principle of the Trackball")
      + para("The trackball works by converting the mechanical movement of the ball into electrical signals that are interpreted by the ultrasound machine.")
      + ol([pair("Ball Movement", "The operator rotates the ball in a specific direction using their fingers."),
        pair("Movement Detection", "Internal sensors detect the movement and direction of the rotating ball."),
        pair("Signal Conversion", "The sensors convert the detected movement into electrical signals."),
        pair("Signal Transmission", "These electrical signals are sent to the main control system of the ultrasound machine.")])),
    components: page(head("Components of the Trackball")
      + para("The trackball consists of several mechanical and electronic components that work together to detect movement and control the cursor on the ultrasound screen.")
      + `<div class="edu-grid">${COMP.map((c) => `<div class="edu-card"><b>${esc(c[0])}</b><p>${esc(c[1])}</p>`
        + (c[2] ? `<p><b>Common problems:</b> ${esc(c[2])}</p>` : "") + (c[3] ? `<p>${esc(c[3])}</p>` : "") + `</div>`).join("")}</div>`
      + para("All trackball components work together to convert finger movements into cursor movement on the ultrasound screen.")),
    relations: page(head("Relationship with Other Parts of the Ultrasound Machine")
      + ul([pair("Control Panel", "The trackball is located on the control panel and is used to move the cursor and select different functions."),
        pair("Processing Unit", "The trackball sends signals when it is moved, and the processing unit converts these signals into cursor movement."),
        pair("Monitor (Display)", "The cursor movement appears on the screen, allowing the operator to navigate through different options."),
        pair("Software", "The trackball helps the operator interact with the ultrasound software, select images, perform measurements and adjust examination settings."),
        pair("Control Buttons", "The trackball works together with control buttons to execute commands and select different functions.")])),
    faults: page(head("Common Faults and Maintenance", "Common Faults")
      + ol(["Cursor not moving due to sensor failure.", "Slow or irregular cursor movement due to dirt accumulation.", "Difficulty rotating due to increased friction.",
        "Trackball not responding due to electrical connection problems."])
      + note("Practise the cleaning procedure in the 3D simulation above: Power Off, Unlock Ring, Clean Ball & Rim, Swab Sensors, Lock Clockwise.")),
    preventive: page(head("Preventive Maintenance")
      + ol(["Clean the trackball regularly.", "Avoid excessive pressure.", "Keep liquids and ultrasound gel away.", "Inspect for damage and follow manufacturer instructions."])
      + warn("Never spray cleaner into the cavity; hard pressure can shift or scratch optical lenses."))
  };
}

/* ---------- لوحة المعلومات ---------- */
function renderInfo() {
  const c = state.comp;
  $("viewerTitle").textContent = c ? c.title : "Select a part from the list";
  if (!(c && c.model)) $("viewerHint").textContent = c ? "3D model (Three.js) placeholder for this part" : "The 3D model will appear here";
  $("compTitle").textContent = c ? c.title : "Part Information";
  $("compStatus").textContent = c && c.confirmed === false ? "Note: this topic needs confirmation from the original groups list." : "";

  const tabs = $("infoTabs");
  tabs.textContent = "";
  const body = $("infoBody");
  body.textContent = "";

  if (!c) {
    body.innerHTML = '<p class="empty">Select a part from the list to view its definition, function, and working principle.</p>';
    return;
  }
  ((c.content && c.content.tabs) || FIELDS).forEach(([key, label]) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.className = key === state.field ? "active" : "";
    b.onclick = () => { state.field = key; renderInfo(); };
    tabs.appendChild(b);
  });

  const value = c.content && c.content[state.field];
  if (state.field === "images" && value && value.length) {
    value.forEach((src) => { const i = document.createElement("img"); i.src = src; i.alt = c.title; body.appendChild(i); });
  } else if (value && typeof value === "object" && typeof value.html === "string") {
    const d = document.createElement("div");
    d.innerHTML = value.html;
    if (c.content.dir) { d.dir = c.content.dir; d.style.textAlign = "left"; }
    body.appendChild(d);
  } else if (value && typeof value === "string") {
    const p = document.createElement("p");
    p.textContent = value;
    if (c.content.dir) { p.dir = c.content.dir; p.style.textAlign = "left"; }
    if (c.content.bidi) p.className = "bidi";
    body.appendChild(p);
  } else {
    body.innerHTML = '<p class="empty">Content is being prepared by the responsible group.</p>';
  }
  if (c.content && c.content.onRender) c.content.onRender(body, state.field);
}

/* ---------- الفيديو ---------- */
function loadVideo(c) {
  const player = $("player"), msg = $("videoMsg");
  if (!c.video) {
    player.removeAttribute("src");
    player.load();
    msg.textContent = "No video for this part yet.";
    return;
  }
  msg.textContent = "";
  player.onerror = () => { msg.textContent = "File videos/" + c.video + ".mp4 was not found — place it inside the videos folder."; };
  player.src = "videos/" + c.video + ".mp4";
  player.load();
}

/* ---------- startup: open Corrective Maintenance directly ---------- */
$("cmBack").onclick = () => selectComp(findItem(CM_ID));
selectComp(findItem(CM_ID));
