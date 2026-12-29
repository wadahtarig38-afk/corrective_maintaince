/* Corrective Maintenance - Power Supply cooling-fan overheating simulation (used by powersupply3d.js in fanFault mode).
   The student chooses each maintenance step; the Virtual Hand (js/handkit.js, same hand as Keyboard / Trackball maintenance)
   performs the whole physical action: unplugging the power cable, picking up the screwdriver, unscrewing the grille screws one by one
   into a tray, removing the grille, unplugging the fan connector, lifting the fan out, cleaning or replacing it, and putting everything back.
   Controls: Stop / Resume, Reset (confirmation), Restart, Exit. */
import { createHandKit } from "./handkit.js";

export function createFanSim(c) {
  const { THREE, scene, camera, goalTgt, container, dom, comp, makeFan, st, refreshUI, side, wallsGroup, onExit } = c;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const mm = (color, r = .5, m = .2) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m });
  const bx = (w, h, d, mt, x = 0, y = 0, z = 0, p = scene) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mt); o.position.set(x, y, z); p.add(o); return o; };
  const cy = (r, h, mt, x = 0, y = 0, z = 0, p = scene, seg = 20) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mt); o.position.set(x, y, z); p.add(o); return o; };
  side.style.display = "none"; st.open = true; refreshUI(); wallsGroup.children[3].visible = false;
  const kit = createHandKit(THREE, scene, 0.9), ease = kit.ease;

  /* ---------- the fans: original (in the wall) and a new spare (on the bench) ---------- */
  const FC = V(1.1, 0.68, 2.42), HDR = V(2.0, 0.12, 1.42), FZ = 2.66;
  const g0 = comp.fan.g, base0 = g0.position.clone(), grille = g0.userData.grille, holder0 = g0.userData.holder;
  scene.attach(grille); const gHomeP = grille.position.clone(), gHomeQ = grille.quaternion.clone();
  const BENCH_Y = -0.36, FAN_BENCH = V(1.0, BENCH_Y + 0.95 - 0.68, 4.3), SPARE_POS = V(3.9, BENCH_Y + 0.95 - 0.68, 4.3), OLD_POS = V(-3.7, BENCH_Y + 0.95 - 0.68, 3.3), GPARK = V(-1.55, BENCH_Y + 0.05, 4.4);
  const spareG = makeFan(); spareG.userData.grille.visible = false; spareG.position.copy(SPARE_POS); scene.add(spareG);
  const wireMat = mm(0x15181d, .7, 0), connMat = mm(0xe9e4d6, .5, .05);
  function mkSet(g) {
    const conn = new THREE.Group(); conn.add(bx(.16, .12, .22, connMat), bx(.1, .05, .06, mm(0xd4b24a, .3, .9), 0, -.08, 0)); scene.add(conn);
    const wire = new THREE.Mesh(new THREE.BufferGeometry(), wireMat); scene.add(wire);
    return { g, conn, wire, anchor: V(.75, .35, -.25) };
  }
  const SETS = [mkSet(g0), mkSet(spareG)];
  const header = bx(.26, .08, .3, mm(0x20262d), HDR.x, HDR.y - .08, HDR.z);
  const connPlugged = (s) => { scene.attach(s.conn); s.conn.position.copy(HDR); s.conn.quaternion.set(0, 0, 0, 1); };
  const connHanging = (s) => { s.g.add(s.conn); s.conn.position.set(.9 - 0, .55, -1.0); s.conn.quaternion.set(0, 0, 0, 1); };
  function updateWire(s) {
    const a = s.g.localToWorld(s.anchor.clone()), b = s.conn.getWorldPosition(V(0, 0, 0)), m = a.clone().lerp(b, .5); m.y -= .18 + a.distanceTo(b) * .08;
    s.wire.geometry.dispose(); s.wire.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, m, b]), 10, .022, 5, false);
  }

  /* ---------- bench, tools, screw tray, screws, power cable ---------- */
  bx(10.4, .12, 2.7, mm(0x4a3a2c, .8, 0), 0, -.42, 4.25);
  const tray = bx(1.5, .05, .8, mm(0x9aa4ae, .4, .8), -3.6, BENCH_Y + .03, 4.3);
  [[0, .4, 1.5, .08], [0, -.4, 1.5, .08], [.75, 0, .08, .8], [-.75, 0, .08, .8]].forEach(([x, z, w, d]) => bx(w, .12, d, mm(0x9aa4ae, .4, .8), -3.6 + x, BENCH_Y + .08, 4.3 + z));
  const slot = (i) => V(-4.1 + i * .33, BENCH_Y + .1, 4.3);
  const driver = new THREE.Group(); scene.add(driver);
  { const h = cy(.1, .6, mm(0xe07b2d, .5, .1), 0, 0, .3, driver); h.rotation.x = Math.PI / 2; const s = cy(.03, .8, mm(0xc9ced4, .3, .9), 0, 0, -.4, driver); s.rotation.x = Math.PI / 2; }
  driver.userData = { grip: V(0, 0, .3), tip: V(0, 0, -.82), home: V(-0.2, BENCH_Y + .1, 3.3) }; driver.position.copy(driver.userData.home);
  const brush = new THREE.Group(); scene.add(brush);
  { const h = cy(.07, .5, mm(0x8a5a2b, .7, 0), 0, 0, .25, brush); h.rotation.x = Math.PI / 2; bx(.22, .08, .25, mm(0xf0e2c2, 1, 0), 0, 0, -.62, brush); }
  brush.userData = { grip: V(0, 0, .25), tip: V(0, -.05, -.7), home: V(.55, BENCH_Y + .08, 3.3) }; brush.position.copy(brush.userData.home);
  const screws = [], sHome = [];
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sy]) => {
    const o = new THREE.Group(), inner = new THREE.Group(); o.add(inner); o.userData.inner = inner;
    cy(.1, .05, mm(0xc9ced4, .3, .9), 0, .025, 0, inner); bx(.12, .02, .03, mm(0x333a44), 0, .052, 0, inner); cy(.04, .3, mm(0xaab2ba, .3, .9), 0, -.15, 0, inner);
    o.rotation.x = Math.PI / 2; o.position.set(FC.x + sx * .82, FC.y + sy * .82, FZ + .03); scene.add(o); screws.push(o); sHome.push({ p: o.position.clone(), q: o.quaternion.clone() });
  });
  /* external power cable: inlet -> plug in a wall socket */
  const INLET = V(-4.3, .36, -1.2), PLUG_IN = V(-5.0, .36, .9), PLUG_OUT = V(-4.0, BENCH_Y + .25, 3.0);
  bx(.12, 1.3, 1.2, mm(0x2b3138, .6, .2), -5.35, .36, .9); bx(.04, .1, .12, mm(0x0b0e12), -5.28, .55, .9); bx(.04, .1, .12, mm(0x0b0e12), -5.28, .17, .9);
  const plug = new THREE.Group(); scene.add(plug); bx(.34, .5, .5, mm(0xe9e4d6, .5, .05), 0, 0, 0, plug); cy(.04, .3, mm(0xd4b24a, .3, .9), -.3, .12, 0, plug).rotation.z = Math.PI / 2; cy(.04, .3, mm(0xd4b24a, .3, .9), -.3, -.12, 0, plug).rotation.z = Math.PI / 2;
  plug.position.copy(PLUG_IN);
  const cable = new THREE.Mesh(new THREE.BufferGeometry(), mm(0x15181d, .7, 0)); scene.add(cable);
  function updateCable() {
    const P = plug.position.clone().add(V(.2, 0, 0)), A = INLET, m1 = A.clone().lerp(P, .35).add(V(-.1, -.2, .2)), m2 = A.clone().lerp(P, .7); m2.y -= .15 + A.distanceTo(P) * .06;
    cable.geometry.dispose(); cable.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([A, m1, m2, P]), 20, .04, 6, false);
  }
  const statusLed = bx(.14, .14, .06, mm(0x2a2f36), 3.3, .95, 2.72);

  /* ---------- dust (blades, grille and vent slots) and fan defects ---------- */
  const dustM = [new THREE.MeshStandardMaterial({ color: 0x6b5f50, roughness: 1, metalness: 0, transparent: true, opacity: 0 }), new THREE.MeshStandardMaterial({ color: 0x6b5f50, roughness: 1, metalness: 0, transparent: true, opacity: 0 })];
  const rotor0 = g0.userData.rotor;
  for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, r = .3 + Math.random() * .55, l = new THREE.Mesh(new THREE.SphereGeometry(.07 + Math.random() * .08, 7, 5), dustM[0]); l.scale.y = .35; l.position.set(Math.cos(a) * r, .01, Math.sin(a) * r); rotor0.add(l); }
  const film = new THREE.Mesh(new THREE.CylinderGeometry(.86, .86, .02, 40), dustM[1]); film.position.y = .25; grille.add(film);
  const vm = mm(0x0d1015, .8, 0); for (let i = 0; i < 8; i++) bx(1.5, .08, .05, vm, 2.0, .28 + i * .14, 0.2, g0);
  bx(1.55, 1.1, .02, dustM[1], 2.0, .78, .24, g0);
  const scorch = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .02, 18), mm(0x2a140c, 1, 0)); scorch.position.y = .2; scorch.visible = false; rotor0.add(scorch);
  const blade = g0.userData.blades[2], bladeOrig = { sx: blade.scale.x, rx: blade.rotation.x };

  /* ---------- state ---------- */
  const fs = { fault: null, kind: null, w: 26, temp: 42, powered: true, plugged: true, found: {}, dx: false, dxMsg: "", fixed: false, msg: "", stopped: false, inspecting: false, zoom: false, busy: false };
  const S = { screws: [true, true, true, true], grilleOn: true, connOn: true, fanIn: true, active: 0, cleaned: false, replaced: false };
  let t = 0;
  const focus = (v) => { goalTgt.copy(v); fs.zoom = true; };
  const camGoal = V(0, 0, 0);
  function fire(type, extra) { window.dispatchEvent(new CustomEvent("cm-practice", { detail: Object.assign({ type }, extra) })); }

  /* ---------- hand actions ---------- */
  const tipOff = (tool) => { kit.root.updateMatrixWorld(true); return tool.localToWorld(tool.userData.tip.clone()).sub(kit.root.position); };
  const tipTo = (tool, w, dur, next, arc = 0) => kit.moveHand(w.clone().sub(tipOff(tool)), null, dur, next, arc);
  const up = (d, next, dur = 300) => kit.moveHand(kit.root.position.clone().add(V(0, d, 0)), null, dur, next);
  function pickTool(tool, next) { focus(tool.position); kit.grab(tool, tool.localToWorld(tool.userData.grip.clone()).add(V(0, .05, 0)), kit.Q_REST, "flat", () => up(.7, next)); }
  function putTool(tool, next) { const h = tool.userData.home; kit.carry(tool, h.clone().add(V(0, .45, 0)), 650, () => kit.carry(tool, h, 250, () => { tool.rotation.set(0, 0, 0); kit.release(tool, () => kit.toRest(next)); })); }
  function spin(obj, axis, turns, dur, extra, next) { const a0 = obj.rotation[axis]; kit.tween(dur, (p) => { obj.rotation[axis] = a0 + turns * Math.PI * 2 * ease(p); if (extra) extra(p); }, next); }
  function unscrewOne(i, next) {
    const sc = screws[i], head = sc.position.clone(), tip = head.clone().add(V(0, 0, .06)), h0 = V(0, 0, 0);
    kit.run([
      (n) => { focus(head); tipTo(driver, tip.clone().add(V(0, 0, .6)), 550, n, .3); },
      (n) => tipTo(driver, tip, 300, n),
      (n) => { h0.copy(kit.root.position); const p0 = sc.position.z; kit.tween(950, (p) => { const e = ease(p); sc.position.z = p0 + .3 * e; sc.userData.inner.rotation.y = -e * Math.PI * 8; kit.root.position.z = h0.z + .3 * e; driver.rotation.z = -e * Math.PI * 8; }, n); },
      (n) => { driver.rotation.z = 0; driver.attach(sc); tipTo(driver, slot(i).add(V(0, .6, 0)), 800, n, .5); },
      (n) => tipTo(driver, slot(i).add(V(0, .17, 0)), 300, n),
      (n) => { scene.attach(sc); sc.rotation.set(0, 0, 0); sc.position.copy(slot(i)); S.screws[i] = false; up(.45, n); }
    ], next);
  }
  function screwIn(i, next) {
    const sc = screws[i], hole = sHome[i].p, tip = driver.userData.tip, tipW = () => tipOff(driver);
    kit.run([
      (n) => { focus(slot(i)); tipTo(driver, slot(i).add(V(0, .6, 0)), 650, n, .4); },
      (n) => tipTo(driver, slot(i).add(V(0, .1, 0)), 300, n),
      (n) => { driver.attach(sc); const q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), q0 = sc.quaternion.clone(), p0 = sc.position.clone(), p1 = tip.clone().add(V(0, 0, .03)); kit.tween(350, (p) => { sc.quaternion.slerpQuaternions(q0, q1, ease(p)); sc.position.lerpVectors(p0, p1, ease(p)); }, n); },
      (n) => { focus(hole); tipTo(driver, hole.clone().add(V(0, 0, .6)), 800, n, .5); },
      (n) => tipTo(driver, hole.clone().add(V(0, 0, .06 + .3)), 350, n),
      (n) => { const h0 = kit.root.position.clone(); kit.tween(1000, (p) => { const e = ease(p); kit.root.position.z = h0.z - .3 * e; driver.rotation.z = e * Math.PI * 9; sc.userData.inner.rotation.y = e * Math.PI * 9; }, n); },
      (n) => { driver.rotation.z = 0; scene.attach(sc); sc.userData.inner.rotation.y = 0; sc.position.copy(sHome[i].p); sc.quaternion.copy(sHome[i].q); S.screws[i] = true; up(.2, n); }   /* tightened */
    ], next);
  }
  const seq = (fn, list, next) => kit.run(list.map((i) => (n) => fn(i, n)), next);

  const STEPS = [
    { id: "off", label: "Power OFF and unplug the power cable", why: () => (!fs.plugged ? "done" : ""), done: () => !fs.plugged,
      run(n) {
        fs.powered = false; fs.msg = "Machine shut down: display and fan are OFF.";
        focus(PLUG_IN); const grip = plug.position.clone();
        kit.run([(x) => kit.grab(plug, grip, kit.Q_REST, "pinch", x, true), (x) => kit.carry(plug, PLUG_IN.clone().add(V(1.1, 0, 0)), 700, x, .1), (x) => kit.carry(plug, PLUG_OUT.clone().add(V(0, .6, 0)), 800, x, .5), (x) => kit.carry(plug, PLUG_OUT, 250, x), (x) => kit.release(plug, () => { fs.plugged = false; kit.toRest(x); })], n);
      } },
    { id: "unscrew", label: "Unscrew the 4 grille screws (screwdriver, into the tray)", need: () => (fs.plugged ? "Power must be OFF and unplugged first." : !S.grilleOn ? "" : ""), done: () => S.screws.every((s) => !s),
      ok: () => !fs.plugged && S.grilleOn && S.screws.some((s) => s),
      run(n) { kit.run([(x) => pickTool(driver, x), (x) => seq(unscrewOne, [0, 1, 2, 3].filter((i) => S.screws[i]), x), (x) => putTool(driver, x)], n); } },
    { id: "grille", label: "Remove the protective grille", need: () => (!S.screws.every((s) => !s) ? "Remove all the screws first." : ""), done: () => !S.grilleOn, ok: () => S.grilleOn && S.screws.every((s) => !s),
      run(n) {
        const q1 = new THREE.Quaternion();
        kit.run([(x) => { focus(grille.position); kit.grab(grille, grille.position.clone().add(V(0, .9, .03)), kit.Q_REST, "claw", x); },
          (x) => kit.carry(grille, grille.position.clone().add(V(0, 0, .9)), 600, x),
          (x) => { const q0 = grille.quaternion.clone(); kit.tween(900, (p) => grille.quaternion.slerpQuaternions(q0, q1, ease(p)), () => {}); kit.carry(grille, GPARK.clone().add(V(0, .7, 0)), 900, x, .4); },
          (x) => kit.carry(grille, GPARK, 300, x), (x) => kit.release(grille, () => { S.grilleOn = false; kit.toRest(x); })], n);
      } },
    { id: "disc", label: "Disconnect the fan electrical connector", need: () => (S.grilleOn ? "Remove the grille first." : ""), done: () => !S.connOn || !S.fanIn, ok: () => !S.grilleOn && S.connOn && S.fanIn,
      run(n) { const s = SETS[S.active]; focus(HDR); kit.run([(x) => kit.grab(s.conn, s.conn.getWorldPosition(V(0, 0, 0)), kit.Q_REST, "pinch", x, true), (x) => kit.carry(s.conn, HDR.clone().add(V(0, .7, .3)), 600, x, .2), (x) => kit.release(s.conn, () => { connHanging(s); S.connOn = false; kit.toRest(x); })], n); } },
    { id: "remove", label: "Lift the fan assembly out of the power supply", need: () => (S.connOn ? "Disconnect the fan connector first." : ""), done: () => !S.fanIn, ok: () => !S.connOn && S.fanIn,
      run(n) { const s = SETS[S.active]; kit.run([(x) => { focus(FC); kit.grab(s.g, s.g.position.clone().add(V(0, 1.63, 0)), kit.Q_REST, "claw", x); }, (x) => kit.carry(s.g, s.g.position.clone().add(V(0, 0, 1.3)), 700, x), (x) => kit.carry(s.g, FAN_BENCH.clone().add(V(0, .5, 0)), 900, x, .3), (x) => kit.carry(s.g, FAN_BENCH, 300, x), (x) => kit.release(s.g, () => { S.fanIn = false; focus(FAN_BENCH.clone().add(V(0, .7, 0))); kit.toRest(x); })], n); } },
    { id: "inspect", label: "Inspect the blades, hub and bearing", need: () => (S.fanIn ? "Remove the fan first." : ""), done: () => !!fs.found.look && !!fs.found.spin, ok: () => !S.fanIn,
      run(n) { const s = SETS[S.active], p = s.g.position.clone().add(V(0, .68, .6)); focus(s.g.position.clone().add(V(0, .68, 0))); kit.run([(x) => { kit.poseTo("flat", 300); kit.moveHand(wristAt(p.clone().add(V(-.6, .1, .3))), kit.Q_REST, 700, x, .4); }, (x) => kit.moveHand(wristAt(p.clone().add(V(.6, .1, .3))), null, 900, x), (x) => kit.toRest(x)], () => { fs.found.look = FIND.look(); fs.found.spin = FIND.spin(); n(); }); } },
    { id: "clean", label: "Clean the dust off the blades and grille (brush)", need: () => (S.fanIn ? "Remove the fan first." : fs.dx !== fs.kind ? "Diagnose the fault first." : S.active ? "This is the new fan: it is already clean." : ""), done: () => S.cleaned, ok: () => !S.fanIn && fs.dx === fs.kind && !S.active,
      run(n) {
        const s = SETS[S.active], c0 = s.g.position.clone().add(V(0, .68, .5));
        kit.run([(x) => pickTool(brush, x), (x) => { focus(c0); tipTo(brush, c0.clone().add(V(.5, 0, .2)), 600, x, .3); }, (x) => { const o = tipOff(brush); kit.tween(2800, (p) => { const a = p * Math.PI * 6; kit.root.position.copy(c0.clone().add(V(Math.cos(a) * .5, Math.sin(a) * .5, .2)).sub(o)); dustM.forEach((m) => { m.opacity = Math.max(0, m.opacity - p * .02); }); if (p > .6) dustM.forEach((m) => { m.opacity *= .9; }); }, x); }, (x) => { dustM.forEach((m) => { m.opacity = 0; }); S.cleaned = true; putTool(brush, x); }], n);
      } },
    { id: "replace", label: "Replace the fan with a new one", need: () => (S.fanIn ? "Remove the fan first." : fs.dx !== fs.kind ? "Diagnose the fault first." : S.active ? "The fan was already replaced." : ""), done: () => S.replaced, ok: () => !S.fanIn && fs.dx === fs.kind && !S.active,
      run(n) { const o = SETS[0], s = SETS[1]; kit.run([(x) => { focus(FAN_BENCH.clone().add(V(0, .7, 0))); kit.grab(o.g, o.g.position.clone().add(V(0, .95, 0)), kit.Q_REST, "claw", x); }, (x) => kit.carry(o.g, OLD_POS.clone().add(V(0, .6, 0)), 800, x, .4), (x) => kit.carry(o.g, OLD_POS, 250, x), (x) => kit.release(o.g, x), (x) => kit.grab(s.g, s.g.position.clone().add(V(0, .95, 0)), kit.Q_REST, "claw", x), (x) => kit.carry(s.g, FAN_BENCH.clone().add(V(0, .6, 0)), 900, x, .4), (x) => kit.carry(s.g, FAN_BENCH, 250, x), (x) => kit.release(s.g, () => { S.active = 1; S.replaced = true; kit.toRest(x); })], n); } },
    { id: "reinstall", label: "Reinstall the fan assembly", need: () => (S.fanIn ? "" : (S.cleaned || S.replaced) ? "" : "Clean or replace the fan first."), done: () => S.fanIn && (S.cleaned || S.replaced), ok: () => !S.fanIn && (S.cleaned || S.replaced),
      run(n) { const s = SETS[S.active]; kit.run([(x) => { focus(FAN_BENCH.clone().add(V(0, .7, 0))); kit.grab(s.g, s.g.position.clone().add(V(0, 1.63, 0)), kit.Q_REST, "claw", x); }, (x) => kit.carry(s.g, base0.clone().add(V(0, .1, 1.4)), 1000, x, .5), (x) => { focus(FC); kit.carry(s.g, base0, 500, x); }, (x) => kit.release(s.g, () => { s.g.position.copy(base0); S.fanIn = true; kit.toRest(x); })], n); } },
    { id: "conn", label: "Reconnect the fan electrical connector", need: () => (!S.fanIn ? "Reinstall the fan first." : ""), done: () => S.connOn && S.fanIn && (S.cleaned || S.replaced), ok: () => S.fanIn && !S.connOn,
      run(n) { const s = SETS[S.active]; focus(HDR); kit.run([(x) => kit.grab(s.conn, s.conn.getWorldPosition(V(0, 0, 0)), kit.Q_REST, "pinch", x, true), (x) => kit.carry(s.conn, HDR.clone().add(V(0, .3, 0)), 600, x, .2), (x) => kit.carry(s.conn, HDR, 300, x), (x) => kit.release(s.conn, () => { connPlugged(s); S.connOn = true; kit.toRest(x); })], n); } },
    { id: "grilleOn", label: "Reinstall the protective grille", need: () => (!S.connOn ? "Reconnect the fan connector first." : ""), done: () => S.grilleOn, ok: () => S.connOn && S.fanIn && !S.grilleOn,
      run(n) {
        kit.run([(x) => { focus(GPARK); kit.grab(grille, grille.position.clone().add(V(0, .03, 0)), kit.Q_REST, "flat", x); },
          (x) => { const q0 = grille.quaternion.clone(); kit.tween(900, (p) => grille.quaternion.slerpQuaternions(q0, gHomeQ, ease(p)), () => {}); kit.carry(grille, gHomeP.clone().add(V(0, 0, 1.0)), 1000, x, .5); },
          (x) => { focus(FC); kit.carry(grille, gHomeP, 450, x); }, (x) => kit.release(grille, () => { scene.attach(grille); grille.position.copy(gHomeP); grille.quaternion.copy(gHomeQ); S.grilleOn = true; kit.toRest(x); })], n);
      } },
    { id: "screwsIn", label: "Reinstall and tighten the 4 screws", need: () => (!S.grilleOn ? "Reinstall the grille first." : ""), done: () => S.screws.every((s) => s), ok: () => S.grilleOn && S.screws.some((s) => !s),
      run(n) { kit.run([(x) => pickTool(driver, x), (x) => seq(screwIn, [0, 1, 2, 3].filter((i) => !S.screws[i]), x), (x) => putTool(driver, x)], n); } },
    { id: "plug", label: "Reconnect the external power cable", need: () => (!(S.screws.every((s) => s) && S.grilleOn && S.connOn && S.fanIn) ? "Finish the reassembly first (fan, connector, grille, screws)." : ""), done: () => fs.plugged, ok: () => !fs.plugged && S.screws.every((s) => s) && S.grilleOn && S.connOn && S.fanIn,
      run(n) { focus(PLUG_IN); kit.run([(x) => kit.grab(plug, plug.position.clone(), kit.Q_REST, "pinch", x, true), (x) => kit.carry(plug, PLUG_IN.clone().add(V(1.1, 0, 0)), 900, x, .6), (x) => kit.carry(plug, PLUG_IN, 450, x), (x) => kit.release(plug, () => { fs.plugged = true; plug.position.copy(PLUG_IN); kit.toRest(x); })], n); } }
  ];
  const wristAt = (p) => kit.wristFor(kit.PALM, kit.Q_REST, p);
  const FIND = {
    look: () => (fs.kind === "dust" ? "Blades, hub and grille are covered with a thick layer of dust." : fs.kind === "damaged" ? "One blade is cracked and bent; the other blades are clean." : "Blades and grille are clean; the hub is dark and scorched."),
    spin: () => (fs.kind === "dust" ? "The blades turn stiffly and drag: dust is binding the rotor." : fs.kind === "damaged" ? "The bent blade hits the frame: the rotor is unbalanced and jams." : "The blades spin freely but the motor gives no resistance and never starts."),
    volt: () => (fs.kind === "dust" ? "+12 V is present at the connector: the supply is fine, the fan cannot turn." : fs.kind === "damaged" ? "+12 V is present; the motor draws current but the rotor is jammed." : "+12 V is present at the connector but the motor winding reads open (∞ Ω): the motor is dead.")
  };

  /* ---------- run a step ---------- */
  /* No locked steps: pressing step N performs every unfinished step before it, in order, then N. */
  let goal = null, lastRun = null;
  const isRepair = (id) => id === "clean" || id === "replace";
  /* has this step already been accomplished? Once the fan is cleaned / replaced, the dismantling counts as done. */
  function reached(id, repaired = S.cleaned || S.replaced) {
    const seated = repaired && S.fanIn, wired = seated && S.connOn, guarded = wired && S.grilleOn, screwed = guarded && S.screws.every((x) => x);
    return ({
      off: () => repaired || !fs.plugged, unscrew: () => repaired || !S.screws.some((x) => x), grille: () => repaired || !S.grilleOn,
      disc: () => repaired || !S.connOn || !S.fanIn, remove: () => repaired || !S.fanIn, inspect: () => repaired || (!!fs.found.look && !!fs.found.spin),
      clean: () => S.cleaned, replace: () => S.replaced, reinstall: () => seated, conn: () => wired, grilleOn: () => guarded,
      screwsIn: () => screwed, plug: () => screwed && fs.plugged, poweron: () => fs.fixed
    })[id]();
  }
  function runTo(id) {
    if (fs.busy || fs.stopped || !fs.fault || fs.fixed) return;
    if (id === "clean" && S.replaced) { fs.msg = "This is the new fan: it is already clean."; return panel(true); }
    goal = id; lastRun = null; fs.msg = ""; advance();
  }
  function advance() {
    if (!goal) return;
    const ids = STEPS.map((s) => s.id).concat("poweron"), repaired = !isRepair(goal) && (S.cleaned || S.replaced);
    const repairId = isRepair(goal) ? goal : fs.kind === "dust" ? "clean" : "replace";
    const next = ids.slice(0, ids.indexOf(goal) + 1).filter((id) => !isRepair(id) || (id === repairId && !repaired)).find((id) => !reached(id, repaired));
    if (!next || next === lastRun) { goal = null; return panel(true); }
    lastRun = next;
    if (next === "poweron") { goal = null; return powerOn(); }
    if (isRepair(next) && fs.dx !== fs.kind) {   /* reached without a diagnosis: record the findings and the diagnosis */
      ["look", "spin", "volt"].forEach((k) => { fs.found[k] = FIND[k](); });
      fs.dx = fs.kind; fs.dxMsg = "Diagnosis filled in automatically: " + ({ dust: "dust is clogging the fan: clean it", dead: "the motor is dead: replace the fan", damaged: "a blade is damaged: replace the fan" })[fs.kind] + ".";
    }
    runStep(next, advance);
  }
  function runStep(id, then) {
    const s = STEPS.find((x) => x.id === id);
    if (!s || fs.busy || fs.stopped || !fs.fault || fs.fixed) return;
    if (id !== "off" && fs.plugged) { fs.msg = "⛔ The machine is still connected to electricity: Power OFF and unplug first."; return panel(true); }
    if (s.ok && !s.ok()) { fs.msg = s.need ? s.need() : ""; return panel(true); }
    if (id === "off" && !(fs.plugged || fs.powered)) return;
    fs.busy = true; fs.now = s.label; fs.msg = ""; panel(true);
    const run = ++runNo;
    s.run(() => { if (run !== runNo) return; fs.busy = false; panel(true); if (then) then(); });
  }
  let runNo = 0;
  function powerOn() {
    if (fs.busy || fs.stopped) return;
    if (!fs.plugged) { fs.msg = "Reconnect the external power cable first."; return panel(true); }
    const allIn = S.screws.every((s) => s) && S.grilleOn && S.connOn && S.fanIn;
    if (!allIn) { fs.msg = "Reassembly is incomplete: fan, connector, grille and every screw must be installed."; return panel(true); }
    fs.powered = true;
    const good = (fs.kind === "dust" && (S.cleaned || S.replaced)) || S.replaced;
    if (good) { fs.fixed = true; fs.msg = ""; fire("fan-repaired", { kind: fs.kind, action: S.replaced ? "replace" : "clean" }); }
    else if (!S.replaced) S.cleaned = false;
    if (!good) fs.msg = "The machine is ON but the fan is still not working: " + (fs.kind === "dust" ? "clean or replace the fan." : "this fan is defective and must be replaced; cleaning cannot fix it.");
    panel(true);
  }

  /* ---------- fault / reset / restart / exit ---------- */
  function setFault() {
    fs.fault = true; fs.kind = ["dust", "dead", "damaged"][Math.floor(Math.random() * 3)]; fs.found = {}; fs.dx = false; fs.dxMsg = ""; fs.msg = ""; fs.inspecting = false; fs.fixed = false;
    scorch.visible = fs.kind === "dead"; dustM[0].opacity = dustM[1].opacity = 0; if (fs.kind === "damaged") { blade.scale.x = .55; blade.rotation.x = 1.5; }
    fire("fan-fault", { kind: fs.kind }); panel(true);
  }
  function resetAll() {
    goal = null; lastRun = null; runNo++; kit.reset(); fs.busy = false; fs.stopped = false; kit.setFrozen(false);
    scene.attach(grille); grille.position.copy(gHomeP); grille.quaternion.copy(gHomeQ);
    screws.forEach((s, i) => { scene.attach(s); s.position.copy(sHome[i].p); s.quaternion.copy(sHome[i].q); s.userData.inner.rotation.y = 0; });
    [driver, brush].forEach((tl) => { scene.attach(tl); tl.position.copy(tl.userData.home); tl.quaternion.set(0, 0, 0, 1); tl.rotation.set(0, 0, 0); });
    g0.position.copy(base0); spareG.position.copy(SPARE_POS); connPlugged(SETS[0]); connHanging(SETS[1]); SETS[1].conn.position.set(.9, .12, -1.0);
    plug.position.copy(PLUG_IN); scene.attach(plug);
    Object.assign(S, { screws: [true, true, true, true], grilleOn: true, connOn: true, fanIn: true, active: 0, cleaned: false, replaced: false });
    Object.assign(fs, { fault: null, kind: null, w: 26, temp: 42, powered: true, plugged: true, found: {}, dx: false, dxMsg: "", fixed: false, msg: "", inspecting: false, zoom: false });
    scorch.visible = false; dustM[0].opacity = dustM[1].opacity = 0; blade.scale.x = bladeOrig.sx; blade.rotation.x = bladeOrig.rx;
    goalTgt.set(1.1, .4, 1.2); panel(true);
  }
  const reset = () => { if (window.confirm("Reset the simulation? Every part returns to its original position and your progress is cleared.")) resetAll(); };
  const restart = () => { resetAll(); setFault(); };
  const stop = () => { fs.stopped = !fs.stopped; kit.setFrozen(fs.stopped); panel(true); };

  /* ---------- panel (inside the large window) ---------- */
  const el = document.createElement("div"); el.className = "ps-detail fan-panel"; container.appendChild(el);
  const status = () => { const x = fs.temp; return x >= 85 ? ["OVERHEATING", "bad", "Thermal alarm: the supply will shut down"] : x >= 60 ? ["WARM", "warn", "Temperature rising"] : ["NORMAL", "ok", "Within the safe range"]; };
  let last = "", lastT = "";
  function tempHTML() { const [lab, cls, msg] = status(), pct = Math.round(Math.max(0, Math.min(100, (fs.temp - 20) / 90 * 100))), spinT = !fs.powered ? "OFF" : fs.w > 3 ? "rotating normally" : fs.w > .3 ? "slowing down" : "STOPPED"; return [cls, `<b>${fs.temp.toFixed(0)} °C</b> <span>${lab}</span><div class="fan-bar"><i style="width:${pct}%"></i></div><small>${msg} · fan: ${spinT} · power: ${fs.plugged ? (fs.powered ? "ON" : "OFF, plugged") : "OFF / DISCONNECTED"} · display: ${fs.powered ? "ON" : "OFF"}</small>`]; }
  function html() {
    let h = `<div class="ps-head"><div><strong>Cooling fan · Overheating</strong><span>Corrective Maintenance</span></div></div>
      <div class="fan-btns"><button data-f="stop" class="${fs.stopped ? "on" : ""}">${fs.stopped ? "▶ Resume" : "■ Stop simulation"}</button><button data-f="reset">↺ Reset</button><button data-f="restart">⟲ Restart</button><button data-f="exit">✕ Exit</button></div><div class="fan-temp" id="fanT"></div>`;
    if (fs.fixed) return h + `<div class="fan-ok">✔ Repaired: the fan rotates normally and the temperature is falling back to normal. Maintenance confirmed: every part was reinstalled and tested.</div><p class="fan-p">${S.replaced ? "Action: the fan was replaced." : "Action: the fan and grille were cleaned."} Continue with the test and the maintenance log in the panel on the right.</p>`;
    if (!fs.fault) return h + `<p class="fan-p">Normal operation: the fan moves air over the heatsinks.</p><div class="fan-btns"><button data-f="fault">Simulate fan fault</button></div>`;
    if (fs.busy) return h + `<p class="fan-p"><b>Virtual Hand working:</b> ${fs.now}</p>` + (fs.stopped ? `<p class="fan-bad">Simulation stopped: press Resume to continue, or Reset.</p>` : "");   /* steps hidden while running */
    h += `<p class="fan-p"><b>Problem:</b> the supply is overheating. Click the fan in the 3D view (or use the buttons) to inspect it.</p>`;
    h += `<h5>1 · Inspect</h5><div class="fan-btns"><button data-f="look">Look at the blades</button><button data-f="spin">Turn the blades by hand</button><button data-f="volt">Measure the fan connector</button></div>`;
    Object.values(fs.found).forEach((x) => { h += `<p class="fan-find">▸ ${x}</p>`; });
    h += `<h5>2 · What is the fault?</h5><div class="fan-btns col">${[["dust", "Fan clogged with dust and dragging"], ["dead", "Fan motor has failed (dead)"], ["damaged", "A blade is damaged / the rotor is jammed"], ["psu", "No supply voltage to the fan"]].map(([k, x]) => `<button data-f="dx" data-k="${k}"${fs.dx === k ? ' class="on"' : ""}>${x}</button>`).join("")}</div>`;
    if (fs.dxMsg) h += `<p class="${fs.dx === fs.kind ? "fan-ok" : "fan-bad"}">${fs.dxMsg}</p>`;
    h += `<h5>3 · Maintenance procedure (the Virtual Hand performs each step)</h5><p class="fan-p">Press any step: the steps before it run first.</p><ol class="fan-steps">${STEPS.map((s, i) => { const dn = isRepair(s.id) ? s.done() : reached(s.id); return `<li class="${dn ? "dn" : ""}"><button data-f="step" data-id="${s.id}" ${fs.busy || fs.stopped || dn ? "disabled" : ""}>${dn ? "✔ " : ""}${i + 1}. ${s.label}</button></li>`; }).join("")}<li class="${fs.powered && fs.plugged && S.fanIn && fs.fixed ? "dn" : ""}"><button data-f="poweron" ${fs.busy || fs.stopped ? "disabled" : ""}>14. ⏻ Power ON and test the machine</button></li></ol>`;
    if (fs.stopped) h += `<p class="fan-bad">Simulation stopped: press Resume to continue, or Reset.</p>`;
    if (fs.msg) h += `<p class="${/^✔/.test(fs.msg) ? "fan-ok" : "fan-bad"}">${fs.msg}</p>`;
    return h;
  }
  function panel(force) { const h = html(); if (h !== last || force) { last = h; el.innerHTML = h; lastT = ""; } const [cls, tt] = tempHTML(); if (tt !== lastT) { lastT = tt; const e = el.querySelector("#fanT"); if (e) { e.className = "fan-temp " + cls; e.innerHTML = tt; } } }
  el.addEventListener("click", (ev) => {
    const b = ev.target.closest("button[data-f]"); if (!b || b.disabled) return; const f = b.dataset.f;
    if (f === "stop") stop(); else if (f === "reset") reset(); else if (f === "restart") restart(); else if (f === "exit") { resetAll(); if (onExit) onExit(); }
    else if (fs.stopped) return;
    else if (f === "fault") { if (!fs.busy) setFault(); }
    else if (f === "look" || f === "spin" || f === "volt") { fs.found[f] = FIND[f](); panel(true); }
    else if (f === "dx") { fs.dx = b.dataset.k; fs.dxMsg = fs.dx === fs.kind ? "Correct diagnosis: " + ({ dust: "dust is clogging the fan: clean it", dead: "the motor is dead: replace the fan", damaged: "a blade is damaged: replace the fan" })[fs.kind] + "." : fs.dx === "psu" ? "Not this: +12 V is present at the connector." : "This does not match the findings: re-check the inspection results."; panel(true); }
    else if (f === "step") runTo(b.dataset.id); else if (f === "poweron") runTo("poweron");
  });
  dom.addEventListener("pointerdown", () => { fs.zoom = false; });
  resetAll(); connHanging(SETS[1]);

  /* ---------- per-frame ---------- */
  function step(dt) {
    if (fs.stopped) { updateCable(); SETS.forEach(updateWire); return; }
    t += dt; kit.update(dt * 1000);
    const spinning = (fs.fixed || !fs.fault) && fs.powered && fs.plugged && S.fanIn && S.connOn;
    fs.w += ((spinning ? 26 : 0) - fs.w) * Math.min(1, dt * (spinning ? 2 : 0.7)); if (fs.w < .05 && !spinning) fs.w = 0;
    SETS[S.active].g.userData.rotor.rotation.y += dt * fs.w;
    const target = !fs.powered ? 30 : fs.fault && !fs.fixed ? 98 : 42;
    fs.temp += (target - fs.temp) * Math.min(1, dt * (target > fs.temp ? .16 : .3));
    const on = fs.powered && fs.plugged; statusLed.material.color.setHex(on ? (fs.temp >= 85 ? 0xff3a2a : 0x3fe08a) : 0x2a2f36);
    const heat = Math.max(0, Math.min(1, (fs.temp - 50) / 50)); c.setHeat(heat * (0.8 + 0.2 * Math.sin(t * 5.5)));
    updateCable(); SETS.forEach(updateWire);
    if (fs.zoom) { camGoal.copy(goalTgt).add(V(1.3, 1.8, 4.8)); camera.position.lerp(camGoal, .04); }
    panel(false);
  }
  const fanClick = () => { if (!fs.fault) { return; } fs.inspecting = true; focus(FC); panel(true); };
  const destroy = () => { kit.dispose(); el.remove(); };
  return { step, fanClick, destroy };
}
