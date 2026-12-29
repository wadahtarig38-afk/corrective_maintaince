/* Virtual Hand kit for the Power Supply fan maintenance (Corrective Maintenance).
   The same articulated hand (3-joint fingers, opposable thumb, palm, forearm), poses (open / pinch / claw / flat) and
   grab / carry / move actions as the hand in steps3d.js (Keyboard and Trackball maintenance), packaged so a second 3D scene can use it.
   The tween engine can be frozen (Stop) and cancelled (Reset) so no animation overlaps or continues by mistake. */
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function createHandKit(THREE, scene, HAND_S = 1) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const ease = (p) => p * p * (3 - 2 * p);
  const B = (w, h, d, r = .06) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001));
  const skin = new THREE.MeshStandardMaterial({ color: 0xd39b7b, roughness: .58, metalness: 0 });
  const nail = new THREE.MeshStandardMaterial({ color: 0xf0c6b8, roughness: .3, metalness: 0 });
  const capZ = (r, l) => { const g = new THREE.CapsuleGeometry(r, Math.max(.01, l - r), 6, 14); g.rotateX(Math.PI / 2); return g; };
  const FINGERS = [[.36, -1.06, [.44, .27, .2], .108], [.12, -1.1, [.5, .3, .21], .114], [-.12, -1.07, [.47, .28, .2], .108], [-.36, -1.0, [.37, .22, .17], .095]];

  /* ---- tween engine ---- */
  let tweens = [], frozen = false;
  const tween = (dur, fn, end) => { tweens.push({ t: 0, dur, fn, end }); };
  function update(dtMs) {
    if (frozen) return;
    const run = tweens; tweens = [];
    run.forEach((w) => { w.t += dtMs; const p = Math.min(1, w.t / w.dur); w.fn(p); if (p < 1) tweens.push(w); else if (w.end) w.end(); });
  }
  const cancelAll = () => { tweens = []; };

  /* ---- the hand ---- */
  const root = new THREE.Group(), joints = [], meshes = [];
  const mk = (geo, m, parent) => { const o = new THREE.Mesh(geo, m); o.raycast = () => {}; meshes.push(o); parent.add(o); return o; };
  const palm = mk(B(1.0, .3, 1.12, .13), skin, root); palm.position.z = -.56;
  const pad = mk(new THREE.SphereGeometry(.26, 16, 12), skin, root); pad.scale.set(1, .55, 1.35); pad.position.set(-.3, -.07, -.42);
  const ridge = mk(capZ(.09, .82), skin, root); ridge.rotation.y = Math.PI / 2; ridge.position.set(0, .07, -1.04);
  FINGERS.forEach(([off, z0, L, r]) => {
    let parent = root;
    L.forEach((l, k) => {
      const j = new THREE.Group();
      if (k === 0) j.position.set(-off, .02, z0); else j.position.z = -L[k - 1];
      parent.add(j); joints.push(j);
      const rad = r * (1 - .1 * k), seg = mk(capZ(rad, l), skin, j); seg.position.z = -l / 2;
      if (k === 2) { const n = mk(B(rad * 1.35, .03, l * .55, .012), nail, j); n.position.set(0, rad * .8, -l * .62); }
      parent = j;
    });
  });
  const t0 = new THREE.Group(); t0.position.set(-.44, -.06, -.34); t0.rotation.set(0, .75, -.45); root.add(t0);
  const tm = mk(capZ(.15, .38), skin, t0); tm.position.z = -.19;
  let tp = t0;
  [[.3, .13], [.26, .12]].forEach(([l, r], k) => { const j = new THREE.Group(); j.position.z = k ? -.3 : -.38; tp.add(j); joints.push(j); const seg = mk(capZ(r, l), skin, j); seg.position.z = -l / 2; tp = j; });
  const fa = mk(capZ(.42, 1.6), skin, root); fa.position.z = 1.0; fa.scale.set(1.05, .6, 1);
  root.scale.setScalar(HAND_S); scene.add(root);
  const hand = { root, joints, side: -1, angles: new Array(joints.length).fill(0) };

  const mkPose = (f, t) => [...f[0], ...f[1], ...f[2], ...f[3], ...t];
  const same = (a) => [a, a, a, a];
  const POSE = {
    relax: mkPose([[-.2, -.22, -.12], [-.22, -.24, -.12], [-.24, -.26, -.14], [-.26, -.28, -.15]], [-.12, -.1]),
    open: mkPose(same([.05, 0, 0]), [.1, .05]),
    flat: mkPose([[-.06, -.05, -.03], [-.06, -.05, -.03], [-.06, -.05, -.03], [-.08, -.06, -.03]], [-.1, -.05]),
    claw: mkPose([[-.55, -.75, -.5], [-.55, -.75, -.5], [-.6, -.8, -.5], [-.65, -.85, -.55]], [-.55, -.4]),
    pinch: mkPose([[-.5, -.65, -.4], [-.7, -.85, -.5], [-1.2, -1.4, -.8], [-1.25, -1.4, -.8]], [-.7, -.5])
  };
  const applyPose = (a) => { hand.angles = a.slice(); joints.forEach((j, n) => { j.rotation.x = a[n]; }); };
  function poseTo(name, dur, end) { const from = hand.angles.slice(), to = POSE[name], tok = hand.ptok = (hand.ptok || 0) + 1; tween(dur, (p) => { if (hand.ptok !== tok) return; const e = ease(p); applyPose(from.map((v, n) => v + (to[n] - v) * e)); }, end); }
  const _m4 = new THREE.Matrix4();
  function orient(f, n) { f = f.clone().normalize(); n = n.clone().sub(f.clone().multiplyScalar(n.dot(f))).normalize(); const Z = f.clone().negate(), Y = n.clone().negate(), X = new THREE.Vector3().crossVectors(Y, Z); return new THREE.Quaternion().setFromRotationMatrix(_m4.makeBasis(X, Y, Z)); }
  const Q_REST = new THREE.Quaternion();
  const qPitch = (a) => orient(V(0, -Math.sin(a), -Math.cos(a)), V(0, -1, 0));
  const PALM = V(0, -.24, -.85), PINCH = V(-.3, -.24, -1.45);
  const wristFor = (local, q, world) => world.clone().sub(local.clone().multiplyScalar(HAND_S).applyQuaternion(q));
  const REST = V(2.6, 1.9, 6.4);
  root.position.copy(REST); applyPose(POSE.relax);

  function moveHand(pos, q, dur, end, arc = 0) {
    const o = root, p0 = o.position.clone(), q0 = o.quaternion.clone(), to = pos.clone(), q1 = (q || q0).clone(), tok = o.userData.tok = (o.userData.tok || 0) + 1;
    tween(dur, (p) => { if (o.userData.tok !== tok) return; const e = ease(p); o.position.lerpVectors(p0, to, e); o.position.y += Math.sin(Math.PI * e) * arc; o.quaternion.slerpQuaternions(q0, q1, e); }, end);
  }
  const run = (fns, done) => { let n = 0; const next = () => { if (n < fns.length) fns[n++](next); else if (done) done(); }; next(); };
  const wait = (ms) => (n) => tween(ms, () => {}, n);
  /* grasp: open hand above, lower so the palm (or the thumb-index pinch) sits on the grip point, close, hold the object */
  function grab(obj, gripWorld, q, pose, next, pinch) {
    const at = wristFor(pinch ? PINCH : PALM, q, gripWorld);
    run([(n) => { poseTo("open", 350); moveHand(at.clone().add(V(0, .55, 0)), q, 600, n, .4); }, (n) => moveHand(at, q, 240, n), (n) => poseTo(pose, 260, n), (n) => { if (obj) root.attach(obj); n(); }], next);
  }
  /* carry the held object so that its centre ends at targetWorld */
  function carry(obj, targetWorld, dur, next, arc = .5, q = null) {
    root.updateMatrixWorld(true);
    const off = obj.getWorldPosition(V(0, 0, 0)).sub(root.position);
    moveHand(targetWorld.clone().sub(off), q, dur, next, arc);
  }
  const release = (obj, next, pose = "open") => { if (obj) scene.attach(obj); poseTo(pose, 220, () => moveHand(root.position.clone().add(V(0, .5, 0)), null, 260, next)); };
  const toRest = (next) => { poseTo("relax", 600); moveHand(REST, Q_REST, 650, next, .3); };
  function reset() { cancelAll(); root.userData.tok = (root.userData.tok || 0) + 1; hand.ptok = (hand.ptok || 0) + 1; frozen = false; scene.attach(root); root.position.copy(REST); root.quaternion.copy(Q_REST); applyPose(POSE.relax); }
  function dispose() { cancelAll(); scene.remove(root); meshes.forEach((m) => m.geometry.dispose()); skin.dispose(); nail.dispose(); }
  return { V, ease, hand, root, tween, update, cancelAll, run, wait, grab, carry, release, toRest, moveHand, poseTo, wristFor, qPitch, Q_REST, PALM, PINCH, reset, dispose, setFrozen: (f) => { frozen = f; }, isFrozen: () => frozen };
}
