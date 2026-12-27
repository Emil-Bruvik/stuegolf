// The person on the screen: a jointed body, and how it moves for each kind of golf shot and disc throw.
// Seen from the ball: -z is the target. A golfer stands at -x and faces +x, with the left side towards the target.
class Person {
  constructor(shadow) {
    const T = THREE, M = Scene3D.mat, V = this.V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), at = (g, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const e = new T.Mesh(g, m); e.position.set(x, y, z); e.scale.set(sx, sy, sz); return e; };
    const ball = new T.SphereGeometry(1, 18, 14), g = this.g = new T.Group(), skin = this.skin = M('#dfa27c'), dark = this.sole = M('#3a322c'), white = this.leather = M('#f1efe8'), hair = this.hair = M('#4a3225'), cloth = this.cloth = M('#2f4152'), hat = this.hat = M('#5b6672'), lens = M('#15191d', { emissive: '#0d1318' }); this.shirt = M('#e23b22'); this.up = V(0, 1, 0);
    this.trunk = new Loft(this.shirt, 11, 20); this.seat = new Loft(cloth, 5, 20); this.belt = new Loft(this.strap = M('#5a3222'), 3, 20); this.neck = new Loft(skin, 3, 12); this.collar = new Loft(this.shirt, 3, 14);
    this.legs = [0, 1].map(() => new Loft(cloth, 12, 14)); this.arms = [0, 1].map(() => new Loft(skin, 11, 12)); this.sleeves = [0, 1].map(() => new Loft(this.shirt, 7, 14));
    g.add(...[this.trunk, this.seat, this.belt, this.neck, this.collar, ...this.legs, ...this.arms, ...this.sleeves].map(l => l.mesh));
    // head: +z is where the face points
    const h = this.head = new T.Group(); h.add(at(ball, skin, 0, 0, 0, .083, .108, .1), at(ball, skin, 0, -.05, .022, .062, .066, .074), at(ball, skin, 0, -.012, .1, .014, .024, .02), at(ball, hair, 0, .012, -.018, .087, .1, .095));
    for (const k of [-1, 1]) h.add(at(ball, skin, k * .084, -.012, -.004, .013, .028, .019), at(ball, dark, k * .032, .012, .091, .009, .008, .008), at(ball, hair, k * .032, .03, .09, .018, .005, .008));
    // four kinds of headgear, and sunglasses for some
    const dome = new T.SphereGeometry(1, 22, 12, 0, 6.2832, 0, 1.5), rim = (a, b, y, z, m) => { const e = at(new T.CylinderGeometry(1, 1, 1, 22, 1, false, -1.35, 2.7), m, 0, y, z, a, .011, b); e.rotation.x = .16; return e; }, group = (...m) => { const q = new T.Group(); q.add(...m); h.add(q); return q; };
    const flat = at(new T.SphereGeometry(1, 24, 14), hat, 0, .068, .012, .1, .043, .122), low = at(dome, hat, 0, .022, -.012, .0965, .088, .108); flat.rotation.x = .2; low.rotation.x = .08;
    const brim = at(new T.CylinderGeometry(.099, .15, .036, 26, 1, true), hat, 0, .035, .006, 1, 1, 1.08); brim.material = Scene3D.mat('#5b6672', { side: T.DoubleSide }); this.brimM = brim.material;
    this.hats = [group(flat, low, rim(.078, .075, .036, .078, hat)), group(at(dome, hat, 0, .03, -.004, .096, .098, .112), rim(.088, .125, .038, .06, hat), at(ball, hat, 0, .128, -.004, .009, .006, .009)), group(at(new T.CylinderGeometry(.0975, .098, .034, 26, 1, true), brim.material, 0, .05, -.004, 1, 1, 1.15), rim(.09, .125, .042, .062, hat), at(dome, hair, 0, .03, -.01, .0935, .098, .106)), group(at(dome, hat, 0, .03, -.004, .097, .094, .112), brim)];
    const pane = k => { const e = at(ball, lens, k * .034, .008, .088, .027, .0185, .012); e.rotation.y = k * .3; return e; }; this.shades = group(pane(-1), pane(1), at(new T.BoxGeometry(1, 1, 1), lens, 0, .014, .1, .018, .005, .005), ...[-1, 1].map(k => { const e = at(new T.BoxGeometry(1, 1, 1), lens, k * .077, .012, .04, .004, .007, .1); return e; })); g.add(h);
    // belt buckle, and the buttons of the polo shirt
    this.buckle = new T.Group(); this.buckle.add(at(new T.BoxGeometry(1, 1, 1), M('#d8b25a'), 0, 0, 0, .042, .03, .008), at(new T.BoxGeometry(1, 1, 1), this.strap, 0, 0, .002, .027, .017, .008)); this.placket = new T.Group(); this.placket.add(at(new T.BoxGeometry(1, 1, 1), this.trim = M('#8d2a1c'), 0, 0, 0, .026, .105, .006), ...[-.03, .005].map(y => at(ball, white, 0, y, .004, .005, .005, .003))); g.add(this.buckle, this.placket);
    // hands: the lead hand of a golfer wears a glove
    this.white = M('#f4f5f2'); this.hands = [0, 1].map(() => { const q = new T.Group(); q.add(at(ball, skin, 0, 0, 0, .036, .048, .042), at(ball, skin, .022, -.012, .016, .014, .034, .014)); g.add(q); return q; });
    // shoes: the origin is the ball of the foot, +x is forward
    this.shoes = [0, 1].map(() => { const q = new T.Group(); q.add(at(ball, white, -.055, .046, 0, .135, .044, .049), at(ball, white, -.13, .064, 0, .06, .054, .045), at(new T.CylinderGeometry(1, 1, 1, 22), dark, -.05, .012, 0, .132, .022, .047), at(new T.BoxGeometry(1, 1, 1), dark, -.12, .014, 0, .1, .028, .076)); g.add(q); return q; });
    // club: the origin is the hands, -y runs down the shaft, +x is the toe
    const c = this.club = new T.Group(); this.shaft = at(new T.CylinderGeometry(.0075, .0055, 1, 8), M('#d3dade'), 0, 0, 0); this.grip = at(new T.CylinderGeometry(.0145, .011, .27, 10), dark, 0, -.02, 0); c.add(this.shaft, this.grip);
    const steel = M('#b9c3c8'), black = M('#1c2226'), blade = (w, hh, d, tilt) => { const q = new T.Group(), e = at(new T.BoxGeometry(1, 1, 1), steel, w * .42, .022, 0, w, hh, d); e.rotation.z = .2; const f = new T.Group(); f.add(e); f.rotation.x = -tilt; q.add(f, at(new T.CylinderGeometry(.008, .01, .06, 8), steel, -.002, .035, 0)); return q; };
    const bulb = (s, m) => { const q = new T.Group(); q.add(at(ball, m, s * .5, .02, s * .32, s * .62, s * .36, s * .58), at(new T.BoxGeometry(1, 1, 1), steel, s * .5, .02, -s * .2, s * .95, s * .5, .01)); return q; };
    this.heads = { driver: bulb(.115, black), wood: bulb(.088, black), iron: blade(.085, .05, .014, .35), wedge: blade(.09, .062, .015, .75), putter: new T.Group() }; this.heads.putter.add(at(new T.BoxGeometry(1, 1, 1), steel, .035, .014, .012, .12, .028, .034), at(new T.BoxGeometry(1, 1, 1), M('#e23b22'), .035, .0295, .012, .006, .002, .034));
    c.add(...Object.values(this.heads)); g.add(c);
    this.disc = new T.Group(); g.add(this.disc);
    const sh = this.shade = new T.Mesh(new T.CircleGeometry(.5, 24), shadow); sh.rotation.x = -Math.PI / 2; g.add(sh);
    this.old = [this.trunk, this.seat, this.belt, this.neck, this.collar, ...this.legs, ...this.arms, ...this.sleeves].map(l => l.mesh).concat(h, this.buckle, this.placket, ...this.hands, ...this.shoes); this.bodies = {};
    this.phase = 'idle'; this.b = 0; this.clock = 0; this.kind = 'iron'; this.amp = 1;
  }

  // What the player wears: n picks the outfit, col is the player's own colour
  dress(n, col) {
    const F = Body.FITS, i = (n % F.length + F.length) % F.length, id = this.suit || i, key = id + col; if (this.key !== key) {
      this.key = key; const have = this.bodies[id], put = b => { if (this.key !== key) return; for (const q of Object.values(this.bodies)) q.g.visible = q === b; b.colour(col); this.body = b; this.plain(false); this.uncast(); };
      if (have) put(have); else { this.body = null; for (const q of Object.values(this.bodies)) q.g.visible = false; this.plain(false); this.uncast(); Body.ready(id).then(m => { const b = this.bodies[id] ??= new Body(m, id === 'astro' ? Body.ASTRO : F[i]); if (!b.g.parent) { this.g.add(b.g); b.g.visible = false; } put(b); }).catch(() => { if (this.key === key) this.plain(true); }); }
    }
    if (this.worn === n + col) return; this.worn = n + col; const [hat, shades, hc, legs, strap, shoe, sole, skin, hair] = [[0, 1, '#66727d', '#e4e1d8', '#5a3222', '#f1efe8', '#6b5a48', '#d69a74', '#3b2a20'], [1, 0, '#f0eee6', '#c2ac86', '#4a3426', '#f1efe8', '#b9b3a6', '#e2ab88', '#6b4a2e'], [2, 1, '#f0eee6', '#2f3c4d', '#22262b', '#6d4630', '#2f241c', '#8a5a3f', '#1d1614'], [3, 0, '#cdbf9f', '#7d8388', '#2a2d30', '#f1efe8', '#3c4248', '#edbd9b', '#a5743c'], [0, 0, '#7a5b44', '#39465a', '#6a4430', '#7a4d33', '#33261d', '#c48662', '#2a1e18'], [1, 1, '#2c3a4a', '#e4e1d8', '#22262b', '#2c3238', '#e8e5dc', '#b37650', '#241a16']][n % 6];
    this.hats.forEach((q, i) => { q.visible = i === hat; }); this.shades.visible = !!shades; const c = new THREE.Color(col), l = (c.r + c.g + c.b) / 3; c.lerp(new THREE.Color(l, l, l), .22).multiplyScalar(.8); this.shirt.color.copy(c); this.trim.color.copy(c).multiplyScalar(.62);
    for (const [m, h] of [[this.hat, hc], [this.brimM, hc], [this.cloth, legs], [this.strap, strap], [this.leather, shoe], [this.sole, sole], [this.skin, skin], [this.hair, hair]]) m.color.set(h);
  }
  // The simple figure stands in where the real one cannot be loaded
  plain(on) { this.simple = on; for (const m of this.old) m.visible = on; }
  headless(on) { if (this.body) this.body.off = on; if (this.simple) this.head.visible = this.neck.mesh.visible = this.collar.mesh.visible = !on; }
  uncast() { if (this.twins) { this._cast.clear(); this.twins.length = 0; } }
  // The player's own shadow: the whole body pressed flat onto the slope he stands on, away from the sun
  get cast() {
    if (this._cast) return this._cast; const G = this._cast = new THREE.Group(); G.matrixAutoUpdate = false; this.dark = new THREE.MeshBasicMaterial({ color: '#0c2118', transparent: true, opacity: .5, depthWrite: false, side: THREE.DoubleSide, stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 0, stencilZPass: THREE.IncrementStencilOp, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); this.twins = []; return G;
  }
  shadow(sun, n, foot, k) {
    const G = this.cast, L = sun.clone().normalize(), N = this.V(...n).normalize(), d = N.dot(foot) + .025, q = N.dot(L); this.dark.opacity = k; G.visible = k > .03 && q > .05; this.g.updateMatrixWorld(true); this.shade.visible = k < .2; if (!G.visible) return;
    if (!this.twins.length) this.g.traverse(m => { if (m.isMesh && m !== this.shade && !(m.isSkinnedMesh && m.parent !== this.body?.g)) { const t = m.isSkinnedMesh ? new THREE.SkinnedMesh(m.geometry, this.dark) : new THREE.Mesh(m.geometry, this.dark); if (m.isSkinnedMesh) { t.bindMode = 'detached'; t.bind(m.skeleton, new THREE.Matrix4()); } t.matrixAutoUpdate = false; t.frustumCulled = false; t.renderOrder = 2; this.twins.push([m, t]); G.add(t); } });
    const a = [L.x, L.y, L.z], b = [N.x, N.y, N.z], e = (i, j) => (i === j ? 1 : 0) - a[i] * b[j] / q; G.matrix.set(e(0, 0), e(0, 1), e(0, 2), a[0] * d / q, e(1, 0), e(1, 1), e(1, 2), a[1] * d / q, e(2, 0), e(2, 1), e(2, 2), a[2] * d / q, 0, 0, 0, 1); G.matrixWorldNeedsUpdate = true;
    for (const [m, t] of this.twins) { let v = true; for (let o = m; o && o !== this.g; o = o.parent) v &&= o.visible; t.visible = v; if (v) t.matrix.copy(m.matrixWorld); }
  }

  // ---------- body ----------
  // Two bones from a to c with the joint towards pole. Returns the joint, and moves c closer if it is out of reach
  static joint(a, c, l1, l2, pole) { const d = c.clone().sub(a), n = Math.min(d.length(), l1 + l2 - .004); d.normalize(); c.copy(a).addScaledVector(d, n); const k = (l1 * l1 - l2 * l2 + n * n) / (2 * n), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)), p = pole.clone().addScaledVector(d, -pole.dot(d)); if (p.lengthSq() < 1e-6) p.set(0, 0, 1); return a.clone().addScaledVector(d, k).addScaledVector(p.normalize(), h); }
  // forward for a body turned by yaw (degrees, + is to its right from +x) about the axis s
  ahead(yaw, s) { const f = this.V(1, 0, 0); f.addScaledVector(s, -f.dot(s)).normalize(); return f.applyAxisAngle(s, -yaw * Math.PI / 180); }
  // p: at (pelvis), hip, chest (yaw), spine (unit vector), feet [left, right] {x, y, z, yaw, lift}
  frame(p) {
    const V = this.V, u = this.up.clone().lerp(p.spine, .45).normalize(), hf = this.ahead(p.hip, u), cf = this.ahead(p.chest, p.spine), hl = u.clone().cross(hf), cl = p.spine.clone().cross(cf);
    return this.J = { p, u, hf, cf, hl, cl, hips: [1, -1].map(k => p.at.clone().addScaledVector(hl, k * .092).addScaledVector(u, -.03)), sh: [1, -1].map(k => p.at.clone().addScaledVector(p.spine, .455).addScaledVector(cl, k * .166).addScaledVector(cf, .004)), top: p.at.clone().addScaledVector(p.spine, .52) };
  }
  // hands: [left, right] {at, pole}; look: the point the eyes follow; tip: how far the head leans along with the spine
  draw(hands, look) {
    const V = this.V, { p, u, hf, cf, hl, cl, hips, sh, top } = this.J, S = p.spine, ring = (y, w, d, k, back = 0) => { // k: 0 = pelvis, 1 = chest
      const f = hf.clone().lerp(cf, k), s = u.clone().lerp(S, k).normalize(); if (f.lengthSq() < .02) f.copy(cf); f.addScaledVector(s, -f.dot(s)).normalize(); const l = s.clone().cross(f), c = p.at.clone().addScaledVector(u, Math.min(0, y)).addScaledVector(s, Math.max(0, y)).addScaledVector(f, back); return [c, l, f, w, d]; };
    this.seat.set([ring(-.135, .05, .06, 0), ring(-.115, .125, .1, 0), ring(-.05, .168, .124, 0, -.008), ring(.02, .163, .118, .05, -.004), ring(.075, .15, .108, .12)]);
    this.belt.set([ring(.06, .158, .117, .12), ring(.08, .1585, .1175, .14), ring(.1, .157, .1155, .17)]);
    this.trunk.set([ring(.085, .15, .108, .15), ring(.12, .15, .11, .22), ring(.18, .15, .111, .4), ring(.24, .158, .114, .6), ring(.31, .17, .12, .8), ring(.37, .178, .122, .95), ring(.42, .19, .118, 1), ring(.462, .182, .102, 1), ring(.49, .138, .086, 1), ring(.512, .085, .07, 1), ring(.525, .05, .055, 1)]);
    const face = (o, y, k, d, lift = 0) => { const f = hf.clone().lerp(cf, k), s = u.clone().lerp(S, k).normalize(); f.addScaledVector(s, -f.dot(s)).normalize(); o.position.copy(p.at).addScaledVector(s, y).addScaledVector(f, d); const x = s.clone().cross(f); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, s, f)); if (lift) o.rotateX(lift); };
    face(this.buckle, .08, .14, .119); face(this.placket, .452, 1, .098, -.42);
    const hd = top.clone().addScaledVector(S, .085).addScaledVector(this.up, .07).addScaledVector(cf, .035), f = look.clone().sub(hd).normalize(), hu = S.clone().lerp(this.up, .5).normalize();
    this.neck.set([[top.clone().addScaledVector(S, -.03), cl, cf, .052, .054], [top.clone().lerp(hd, .5), cl, cf, .047, .05], [hd.clone(), cl, cf, .046, .05]]); this.collar.set([[top.clone().addScaledVector(S, -.025), cl, cf, .074, .074], [top.clone().addScaledVector(S, .004), cl, cf, .064, .066], [top.clone().addScaledVector(S, .022), cl, cf, .058, .062]]);
    const x = hu.clone().cross(f).normalize(), y = f.clone().cross(x); this.head.position.copy(hd); this.head.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, f));
    const pose = [];
    for (const i of [0, 1]) {
      const q = p.feet[i], yaw = q.yaw * Math.PI / 180, lift = q.lift || 0, ff = V(Math.cos(yaw), 0, Math.sin(yaw)), shoe = this.shoes[i], toe = V(q.x, q.y || 0, q.z), tip = lift * 1.15;
      shoe.position.copy(toe); shoe.quaternion.setFromAxisAngle(this.up, -yaw).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -tip));
      const an = V(-.125, .095, 0).applyQuaternion(shoe.quaternion).add(toe), pole = ff.clone().addScaledVector(hf, .7); pose.push({ position: toe, quaternion: shoe.quaternion, pole, yaw: Math.PI / 2 - yaw }); if (this.body) continue; const kn = Person.joint(hips[i], an, .425, .42, pole);
      this.legs[i].limb(hips[i], kn, an, pole, [[-.02, .05], [.06, .086], [.2, .086], [.35, .081], [.46, .072], [.54, .069], [.62, .069], [.74, .067], [.86, .065], [.97, .066], [1.03, .068], [1.032, .045]]);
      const h = hands[i], el = Person.joint(sh[i], h.at, .285, .265, h.pole);
      this.arms[i].limb(sh[i], el, h.at, h.pole, [[.1, .04], [.25, .042], [.4, .04], [.48, .037], [.54, .037], [.62, .041], [.7, .04], [.8, .034], [.92, .026], [1, .024], [1.02, .01]]);
      this.sleeves[i].limb(sh[i], el, h.at, h.pole, [[-.03, .01], [-.022, .034], [.0, .05], [.05, .058], [.17, .057], [.31, .059], [.315, .042]]);
      const hand = this.hands[i]; hand.position.copy(h.at); if (h.q) hand.quaternion.copy(h.q); else hand.quaternion.setFromUnitVectors(V(0, -1, 0), h.at.clone().sub(el).normalize());
    }
    if (this.body) this.body.pose(this.J, hands, this.head.quaternion.clone(), pose, this.bare);
    this.shade.position.set(p.at.x + .08, .025, p.at.z); this.shade.scale.set(.8, 1.1, 1);
  }

  // ---------- golf ----------
  // Each kind: stance width, how far back the ball lies (metres towards the trail foot is negative), turn of hips and chest, th = arms, ck = wrists (degrees from
  // hanging down), sz = weight towards the target (-), side = leaning away from the target, heel = trail heel up. Three moments: top, impact, finish. t = seconds back, down, through
  static GOLF = {
    driver: { width: .56, fwd: .2, open: 0, low: .9,  hip: [46, -40, -92], chest: [96, -14, -112], th: [134, -1, -134], ck: [122, 1, -128], r: [.97, 1, .66], sz: [.05, -.07, -.17], side: [.05, .16, .02], heel: [0, .22, 1], rise: [0, .012, .05], t: [.9, .25, .85] },
    iron:   { width: .44, fwd: .06, open: 0, low: .885, hip: [42, -36, -88], chest: [88, -18, -106], th: [126, -7, -130], ck: [101, 7, -112], r: [.98, 1, .7], sz: [.03, -.08, -.16], side: [.02, .09, .01], heel: [0, .2, 1], rise: [0, 0, .04], t: [.85, .24, .8] },
    pitch:  { width: .3, fwd: .02, open: 8, low: .87, hip: [18, -20, -52], chest: [50, -14, -66], th: [84, -7, -92], ck: [70, 7, -22], r: [1, 1, .95], sz: [0, -.05, -.09], side: [0, .04, 0], heel: [0, .06, .45], rise: [0, 0, .02], t: [.7, .26, .6] },
    chip:   { width: .17, fwd: -.05, open: 14, low: .85, hip: [3, -6, -16], chest: [17, -6, -22], th: [36, -10, -36], ck: [15, 10, 9], r: [1, 1, 1], sz: [-.04, -.05, -.06], side: [-.03, -.02, -.03], heel: [0, 0, .08], rise: [0, 0, 0], t: [.5, .25, .4] },
    flop:   { width: .46, fwd: .12, open: 24, low: .835, hip: [30, -22, -70], chest: [78, -8, -88], th: [116, 0, -126], ck: [104, 0, -66], r: [.98, 1, .8], sz: [0, -.02, -.08], side: [.03, .08, .02], heel: [0, .05, .5], rise: [0, 0, .03], t: [.85, .28, .75] },
    bunker: { width: .52, fwd: .12, open: 20, low: .82, hip: [28, -22, -66], chest: [74, -10, -90], th: [112, -1, -128], ck: [102, 1, -70], r: [.98, 1, .8], sz: [-.03, -.05, -.1], side: [0, .05, .02], heel: [0, .05, .5], rise: [0, 0, .03], t: [.85, .27, .75], dig: .035 },
    putt:   { width: .28, fwd: .05, open: 0, low: .87, hip: [0, 0, 0], chest: [8, 0, -10], th: [15, 0, -19], ck: [0, 0, 0], r: [1, 1, 1], sz: [0, 0, 0], side: [0, 0, 0], heel: [0, 0, 0], rise: [0, 0, 0], t: [.62, .3, .45] },
  };
  // club: number in the bag; kind: one of the above; amp: how big a swing, 0..1; ground: height of the ground at a point, seen from the ball
  setup(kind, club, amp, ground) {
    const K = this.K = Person.GOLF[kind], n = Phys.PUTTER, w = club >= n - 4 && club < n; this.kind = kind; this.amp = amp; this.ground = ground; const rad = Math.PI / 180;
    const L = kind === 'putt' ? .8 : club === 0 ? 1.03 : club === 1 ? .98 : w ? .79 : .935 - (club - 2) * .0165, lie = (kind === 'putt' ? 71 : club === 0 ? 51 : club === 1 ? 54 : w ? 62 : 56 + (club - 2) * .75) * rad; this.L = L;
    for (const k in this.heads) this.heads[k].visible = k === (kind === 'putt' ? 'putter' : club === 0 ? 'driver' : club === 1 ? 'wood' : w ? 'wedge' : 'iron');
    for (const k in this.heads) this.heads[k].position.y = -L; this.shaft.scale.y = L - .02; this.shaft.position.y = -L / 2; this.club.visible = true; this.disc.visible = false; this.bare = kind === 'putt'; this.hands[0].children[0].material = this.hands[0].children[1].material = kind === 'putt' ? this.skin : this.white;
    const lean = kind === 'chip' ? -.07 : kind === 'pitch' ? -.03 : kind === 'putt' || kind === 'driver' || kind === 'flop' ? 0 : -.03, H = this.V(-Math.cos(lie) * L - .035, Math.sin(lie) * L, lean), a = (kind === 'putt' ? 4 : 13) * rad, R = kind === 'putt' ? .49 : .54;
    this.H0 = H; this.C0 = this.V(H.x - Math.sin(a) * R, H.y + Math.cos(a) * R, K.fwd * .55); this.bend = Math.acos(Phys.clamp((this.C0.y - K.low) / .455, .5, .985)); this.P0 = this.V(this.C0.x - Math.sin(this.bend) * .455, K.low, K.fwd * .8);
    this.toBall = this.V(-.035, 0, 0).sub(H).normalize(); this.fix = null; this.phase = 'idle'; this.b = 0; this.want = 0; this.clock = 0;
    this.fix = this.V(); const e = this.golf(this.mix(1, 1), true); this.fix.set(-.035, 0, 0).sub(e); // so that the club meets the ball exactly
  }
  // Every channel of the pose at the top (b = how far back), or on the way from there to impact (q) and to the finish (f)
  back(b) { const K = this.K, s = Phys.smooth, o = {}, A = b * (.35 + .65 * this.amp); for (const k of ['hip', 'chest', 'th', 'ck', 'r', 'sz', 'side', 'heel', 'rise']) { const v = K[k][0]; o[k] = k === 'r' ? 1 + (v - 1) * A : k === 'ck' ? v * s(.12, .95, A) : k === 'hip' ? v * s(.05, 1.02, A) : ['chest', 'th'].includes(k) ? v * A : v * s(0, 1, A); } if (this.kind === 'chip') o.sz = -.04, o.side = -.03; return o; }
  mix(i, w) { const K = this.K, o = {}; for (const k of ['hip', 'chest', 'th', 'ck', 'r', 'sz', 'side', 'heel', 'rise']) o[k] = K[k][i] * w; return o; }
  pose() {
    const K = this.K, s = Phys.smooth, c = Phys.clamp, lerp = (a, b, t) => a + (b - a) * t;
    if (this.phase === 'idle' || this.phase === 'back') return this.back(this.b);
    const I = this.mix(1, 1), o = {};
    if (this.phase === 'down') { const q = c(this.clock / this.down, 0, 1), top = this.top, soft = this.kind === 'putt' || this.kind === 'chip', e = { hip: s(0, .85, q), sz: s(0, .75, q), side: s(.1, 1, q), chest: soft ? q * q * (2 - q) : s(.12, 1.12, q) / s(.12, 1.12, 1), th: soft ? q * q * (2 - q) : Math.pow(q, 1.55), ck: soft ? q * q : Math.pow(s(.38, 1.06, q) / s(.38, 1.06, 1), 1.25), r: q, heel: s(.5, 1, q), rise: q }; for (const k in I) o[k] = lerp(top[k], I[k], e[k]); return o; }
    const f = c(this.clock / this.thru, 0, 1), size = Math.min(1, .3 + .7 * this.power), out = 1 - Math.pow(1 - f, 2.3), F = this.mix(2, 1), full = this.kind === 'driver' || this.kind === 'iron'; for (const k in I) { const to = k === 'r' ? 1 + (F.r - 1) * size : I[k] + (F[k] - I[k]) * size; o[k] = lerp(I[k], to, k === 'ck' ? s(full ? .16 : .1, .95, f) : k === 'r' ? s(.2, .9, f) : k === 'heel' ? s(.05, .8, f) : out); }
    return o;
  }
  golf(o, dry) {
    const V = this.V, K = this.K, rad = Math.PI / 180, th = o.th * rad, ps = (o.th + o.ck) * rad, t = this.t || 0, br = dry ? 0 : Math.sin(t * 1.7) * .003, stand = Phys.clamp(-o.hip / 90, 0, 1) * (['driver', 'iron'].includes(this.kind) ? 1 : .35);
    // the spine keeps its angle to the ball until well after impact, then the body stands up to face the target
    const be = this.bend * (1 - .72 * stand * stand), spine = V(Math.sin(be), Math.cos(be), o.side).normalize(), at = this.P0.clone().add(V(.05 * stand, o.rise + br, o.sz)); at.y -= K.dig || 0;
    const w = K.width / 2, z0 = K.fwd, foot = (x, z, yaw, lift) => { const y = this.ground && !dry ? Phys.clamp(this.ground(x, z), -.22, .22) : 0; return { x, z, yaw, lift, y: y - (K.dig || 0) * .7 }; }, fx = this.P0.x + .11, off = Math.sin(K.open * rad) * w;
    const j = this.frame({ at, spine, hip: o.hip - K.open * .5, chest: o.chest - K.open * .4, feet: [foot(fx - off, z0 - w, -14 - K.open, 0), foot(fx + off + .05 * o.heel, z0 + w - .05 * o.heel, 4 - 62 * o.heel, o.heel)] });
    const C = at.clone().addScaledVector(spine, .455), d = this.H0.clone().sub(this.C0), R = d.length() * o.r; d.normalize();
    const high = d.clone().negate().add(V(o.th > 0 ? -.62 : -.3, 0, 0)).normalize(), arm = Math.cos(th) >= 0 ? d.clone().multiplyScalar(Math.cos(th)) : high.multiplyScalar(-Math.cos(th)); arm.z += Math.sin(th); const G = C.clone().addScaledVector(arm, R);
    const near = dry ? 0 : this.phase === 'down' ? Phys.smooth(.45, 1, this.clock / this.down) : this.phase === 'thru' ? 1 - Phys.smooth(0, .3, this.clock / this.thru) : 0; if (this.phase === 'idle' && !dry || this.phase === 'back') { const k = 1 - Phys.smooth(0, .3, this.b); G.lerp(this.H0, k); } if (this.fix) G.addScaledVector(this.fix, near);
    // both hands must be able to reach the club
    const cd = this.toBall.clone().multiplyScalar(Math.cos(ps)); cd.z += Math.sin(ps);
    // the player's own path: from inside, the club comes down closer to the body and goes out past the ball; from outside, the other way round. At the ball itself nothing moves
    if (this.path && !dry && (this.phase === 'down' || this.phase === 'thru')) { const k = Math.tan(this.path * 1.4 * rad) * (this.phase === 'down' ? Phys.smooth(0, .4, this.clock / this.down) : 1 - Phys.smooth(.35, .8, this.clock / this.thru)); cd.x -= cd.z * k; G.x -= (G.z - this.H0.z) * k; } if (this.phase === 'idle' || this.phase === 'back') { const k = 1 - Phys.smooth(0, .3, this.b); cd.lerp(V(-.035, 0, 0).sub(G).normalize(), k); } cd.normalize();
    for (let n = 0; n < 3; n++) for (const [i, k] of [[0, -.02], [1, .07]]) { const q = G.clone().addScaledVector(cd, k), e = q.clone().sub(j.sh[i]), l = e.length(), m = .59; if (l > m) G.addScaledVector(e, (m - l) / l); }
    if (dry) return G.clone().addScaledVector(cd, this.L);
    const toe = this.toBall.clone().cross(V(0, 0, 1)); if (toe.x < 0) toe.negate(); const y = cd.clone().negate(), zz = toe.clone().cross(y).normalize(), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(zz), y, zz)); this.club.position.copy(G); this.club.quaternion.copy(q);
    if (near < .5 && Math.abs(o.th + o.ck) < 60) { const low = G.y + cd.y * this.L; if (low < .004) { this.club.position.y += .004 - low; G.y += .004 - low; } } // never into the ground
    const back = j.cf.clone().negate(), lead = V(-.15, -1, -.5).addScaledVector(back, .25), trail = V(-.35, -1, .35).addScaledVector(back, .3); if (this.phase === 'thru') lead.lerp(V(.1, -1, -.9), stand), trail.lerp(V(.5, -.9, -.2), stand);
    const eyes = this.phase === 'thru' ? Phys.smooth(this.kind === 'putt' ? .75 : .28, this.kind === 'putt' ? 1 : .8, this.clock / this.thru) : this.phase === 'idle' ? this.glance() : 0, look = V(.02, 0, 0).lerp(V(-.3, .9, -4), eyes);
    this.draw([{ at: G.clone().addScaledVector(cd, -.02).addScaledVector(toe, -.012), pole: lead, q }, { at: G.clone().addScaledVector(cd, .066).addScaledVector(toe, .006), pole: trail, q }], look);
  }
  // While waiting: now and then a look at the target, and a small waggle of the club
  glance() { if (this.calm) return 0; const k = (this.t % 7.5); return Phys.smooth(3, 3.5, k) * (1 - Phys.smooth(4.7, 5.2, k)); }

  // ---------- disc golf (right-handed; a left-hander is the mirror image) ----------
  // Moments: ready, reach back, hit point, release, follow through. hip, chest: where the body faces (180 = side-on, 270 = the target). d = the hand with the disc, o = the other hand
  static THROW = {
    bh: { t: [.75, .24, .8], feet: [[.04, .34, 165], [.0, -.32, 205]], hip: [180, 140, 205, 238, 282], chest: [180, 112, 172, 226, 306], lean: [.12, .16, .2, .16, .06], sz: [.05, .12, -.05, -.12, -.17], lift: [0, 0, .35, .7, 1], d: [[-.36, 1.02, -.02], [-.24, 1.12, .72], [-.36, 1.08, .1], [-.32, 1.12, -.72], [.52, 1.32, -.42]], o: [[-.34, 1.0, .1], [-.2, .92, .28], [.02, .96, .3], [.2, .95, .25], [.05, .95, .42]] },
    fh: { t: [.6, .22, .7], feet: [[-.12, -.3, 262], [.12, .28, 300]], hip: [285, 312, 275, 258, 250], chest: [292, 330, 285, 258, 236], lean: [.08, .06, .12, .12, .1], sz: [.03, .1, -.03, -.09, -.13], lift: [0, 0, .3, .55, .8], d: [[.34, 1.06, -.16], [.5, 1.2, .42], [.44, 1.02, .04], [.6, 1.04, -.42], [.12, 1.22, -.6]], o: [[-.2, 1.02, -.3], [-.38, 1.18, -.4], [-.36, 1.08, -.12], [-.4, 1.02, .08], [-.34, .98, .16]] },
    toss: { t: [.5, .26, .5], feet: [[-.08, .26, 285], [.08, -.22, 262]], hip: [272, 268, 270, 270, 272], chest: [268, 262, 268, 272, 276], lean: [.1, .22, .14, .08, .06], sz: [.02, .06, -.02, -.08, -.1], lift: [0, 0, .2, .5, .7], d: [[.04, 1.0, -.34], [.0, .82, -.2], [.05, 1.06, -.42], [.1, 1.3, -.68], [.12, 1.42, -.68]], o: [[-.18, .98, -.3], [-.26, .86, -.02], [-.3, .9, .02], [-.34, .94, .1], [-.34, .92, .12]] },
  };
  setupThrow(kind, hand, ground) { this.bare = true; this.K = Person.THROW[kind]; this.kind = kind; this.ground = ground; this.g.scale.x = hand; this.club.visible = false; this.disc.visible = true; this.hands[0].children[0].material = this.hands[0].children[1].material = this.skin; this.phase = 'idle'; this.b = 0; this.want = 0; this.clock = 0; }
  // where the disc leaves the hand, seen from the middle of the body
  get release() { const d = this.K.d[3]; return [d[0] * this.g.scale.x, d[2]]; }
  throwing(bank) {
    const V = this.V, K = this.K, s = Phys.smooth; let u; // u: 0 ready, 1 reach back, 2 hit, 3 release, 4 follow through
    if (this.phase === 'idle' || this.phase === 'back') u = s(0, 1, this.b); else if (this.phase === 'down') { const q = Phys.clamp(this.clock / this.down, 0, 1); u = this.u0 + (3 - this.u0) * (q * .55 + q * q * .45); } else u = 3 + 1 - Math.pow(1 - Phys.clamp(this.clock / this.thru, 0, 1), 2.4);
    const i = Math.min(3, Math.floor(u)), k = u - i, get = (l, n) => { const p = j => n === undefined ? l[Phys.clamp(j, 0, 4)] : l[Phys.clamp(j, 0, 4)][n], a = p(i), b = p(i + 1), m0 = i ? (b - p(i - 1)) / 2 : 0, m1 = i < 3 ? (p(i + 2) - a) / 2 : 0, q = k * k, c = q * k; return (2 * c - 3 * q + 1) * a + (c - 2 * q + k) * m0 + (3 * q - 2 * c) * b + (c - q) * m1; };
    const br = Math.sin((this.t || 0) * 1.7) * .004, hip = get(K.hip), chest = get(K.chest), lean = get(K.lean), hr = hip * Math.PI / 180, spine = V(Math.cos(hr) * lean, 1, Math.sin(hr) * lean).normalize(), at = V(0, .87 + br, get(K.sz) + .02), lift = get(K.lift);
    const foot = ([x, z, yaw], up) => ({ x, z, yaw: yaw + up * (this.kind === 'bh' ? 60 : -14), lift: up, y: this.ground ? Phys.clamp(this.ground(x * this.g.scale.x, z), -.2, .2) : 0 }), rear = K.feet[0][1] > K.feet[1][1] ? 0 : 1;
    const j = this.frame({ at, spine, hip, chest, feet: [foot(K.feet[0], rear === 0 ? lift : 0), foot(K.feet[1], rear === 1 ? lift : 0)] });
    const d = V(get(K.d, 0), get(K.d, 1) + br, get(K.d, 2)), o = V(get(K.o, 0), get(K.o, 1) + br, get(K.o, 2)); for (const [p, m] of [[d, 1], [o, 0]]) { const e = p.clone().sub(j.sh[m]), l = e.length(); if (l > .542) p.addScaledVector(e, (.542 - l) / l); }
    const side = j.cl.clone().multiplyScalar(-1), out = d.clone().sub(j.sh[1]); out.y = 0; out.normalize(); const hold = this.phase === 'thru' ? {} : (() => { const e = this.kind === 'fh' ? .9 : .15, p = this.up.clone().cross(out).applyAxisAngle(out, -e), y = this.up.clone().applyAxisAngle(out, -e); return { axis: y, palm: p, tilt: 0 }; })(), low = d.clone().addScaledVector(this.up, hold.axis ? -.03 : 0);
    this.draw([{ at: o, pole: V(0, -1, 0).addScaledVector(j.cf, -.4).addScaledVector(j.cl, .5) }, { at: low, ...hold, pole: this.kind === 'bh' ? V(0, -.5, 0).addScaledVector(side, .8).addScaledVector(j.cf, .4) : V(0, -1, 0).addScaledVector(j.cf, -.3).addScaledVector(side, .25) }], V(-.3, 1.3, -6).lerp(V(-.5, 1.1, .6), this.kind === 'bh' ? s(.3, 1, Math.min(u, 2 - Math.min(2, u) + .0001 > 1 ? 1 : 1)) * (u < 1 ? s(.2, 1, u) : 1 - s(1, 1.7, u)) * .55 : 0));
    this.disc.position.copy(d).addScaledVector(out, .1); this.disc.visible = this.phase !== 'thru'; this.disc.rotation.set(0, 0, (bank || 0) * Math.PI / 180);
  }

  // ---------- time ----------
  // the player has begun the backswing (on), or gave it up again; to = how far back, 0..1
  wind(on, to = 1) { if (this.phase !== 'idle' && this.phase !== 'back') return; this.phase = 'back'; this.want = on ? to : 0; this.slow = 1; }
  // Swing now. Returns the seconds until the ball is struck
  hit(power) { this.power = power; const need = Math.max(0, .8 - this.b); this.rush = need > .25 ? .34 * need / .8 : 0; this.clock = 0; this.phase = 'rush'; this.b1 = this.b; this.down = this.K.t[1]; this.thru = this.K.t[2]; if (!this.rush) this.go(); return this.rush + this.down; }
  go(over = 0) { this.phase = 'down'; this.clock = over; if (this.K.th) this.top = this.back(this.b); this.u0 = Phys.smooth(0, 1, this.b); }
  step(dt, bank) {
    this.t = (this.t || 0) + dt; this.clock += dt;
    if (this.phase === 'back') { const v = dt / this.K.t[0]; this.b += Phys.clamp(this.want - this.b, -v * 1.6, v); if (!this.want && this.b < .001) this.phase = 'idle'; }
    if (this.phase === 'rush') { this.b = this.b1 + (1 - this.b1) * Phys.smooth(0, 1, this.clock / this.rush); if (this.clock >= this.rush) { this.b = 1; this.go(this.clock - this.rush); } else { this.phase = 'back'; this.K.th ? this.golf(this.pose()) : this.throwing(bank); this.phase = 'rush'; return; } }
    if (this.phase === 'down' && this.clock >= this.down) { this.phase = 'thru'; this.clock -= this.down; }
    this.K.th ? this.golf(this.pose()) : this.throwing(bank);
  }
}

// A smooth tube through rings, each [centre, side, front, half width, half depth]; reshaped every frame
class Loft {
  constructor(mat, rings, seg) {
    const T = THREE, g = this.geo = new T.BufferGeometry(), n = rings * (seg + 1), idx = []; this.seg = seg; this.n = rings; this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 3); this.cs = [...Array(seg + 1)].map((_, i) => [Math.cos(i / seg * 6.28319), Math.sin(i / seg * 6.28319)]);
    for (let i = 0; i < rings - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.BufferAttribute(this.q, 3)); g.setIndex(idx); this.mesh = new T.Mesh(g, mat); this.mesh.frustumCulled = false;
  }
  set(rings) {
    let i = 0; const { p, q } = this; rings.forEach(([c, a, b, ra, rb], n) => { // the normals also lean with the taper
      const u = rings[Math.max(0, n - 1)], w = rings[Math.min(rings.length - 1, n + 1)], tx = w[0].x - u[0].x, ty = w[0].y - u[0].y, tz = w[0].z - u[0].z, l = Math.hypot(tx, ty, tz) || 1, k = Phys.clamp((u[3] - w[3]) / l, -3, 3) / l;
      for (const [cs, sn] of this.cs) { p[i] = c.x + a.x * cs * ra + b.x * sn * rb; p[i + 1] = c.y + a.y * cs * ra + b.y * sn * rb; p[i + 2] = c.z + a.z * cs * ra + b.z * sn * rb; const x = a.x * cs * rb + b.x * sn * ra, y = a.y * cs * rb + b.y * sn * ra, z = a.z * cs * rb + b.z * sn * ra, m = Math.hypot(x, y, z) || 1, X = x / m + tx * k, Y = y / m + ty * k, Z = z / m + tz * k, h = Math.hypot(X, Y, Z) || 1; q[i++] = X / h; q[i++] = Y / h; q[i++] = Z / h; }
    });
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
  // along a limb with one joint: radii = [place, radius], place 0..1 with the joint at .5
  limb(a, j, c, pole, radii) {
    const t1 = j.clone().sub(a), t2 = c.clone().sub(j), l1 = t1.length(), l2 = t2.length(); t1.normalize(); t2.normalize();
    this.set(radii.map(([k, r]) => { const w = Phys.smooth(.4, .6, k), t = t1.clone().lerp(t2, w).normalize(), o = k <= .5 ? a.clone().addScaledVector(t1, k * 2 * l1) : j.clone().addScaledVector(t2, (k * 2 - 1) * l2), f = pole.clone().addScaledVector(t, -pole.dot(t)); if (f.lengthSq() < 1e-6) f.set(1, 0, 0); f.normalize(); const round = 1 - 4 * Math.min(.25, (k - .5) ** 2 * 25); o.addScaledVector(t1.clone().sub(t2), -r * .16 * Math.max(0, round)); return [o, f, t.clone().cross(f), r, r]; }));
  }
}
