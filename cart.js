// The golf cart: it takes the players from the green to the next tee, and waits near the ball while they play.
class Cart {
  constructor(shadeMat) {
    const T = THREE, M = Scene3D.mat, g = this.g = new T.Group(), cream = M('#ece7da'), green = M('#2c4f43'), dark = M('#23282b'), tan = M('#a98760'), steel = M('#b8bfc2'), rubber = M('#1b1d1f'), at = (geo, m, x, y, z, sx = 1, sy = 1, sz = 1, p = g) => { const e = new T.Mesh(geo, m); e.position.set(x, y, z); e.scale.set(sx, sy, sz); p.add(e); return e; };
    const box = new T.BoxGeometry(1, 1, 1), ball = new T.SphereGeometry(1, 20, 14), cyl = new T.CylinderGeometry(1, 1, 1, 22), soft = (w, h, d, r, m, x, y, z, p) => { // a box with rounded edges
      const s = new T.Shape(), a = w / 2 - r, b = d / 2 - r; s.absarc(a, b, r, 0, 1.5708); s.absarc(-a, b, r, 1.5708, 3.1416); s.absarc(-a, -b, r, 3.1416, 4.7124); s.absarc(a, -b, r, 4.7124, 6.2832); const q = new T.ExtrudeGeometry(s, { depth: Math.max(.001, h - .04), bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 3, curveSegments: 6 }); q.rotateX(-Math.PI / 2); q.translate(0, -h / 2 + .02, 0); return at(q, m, x, y, z, 1, 1, 1, p); };
    // body
    soft(1.16, .12, 2.3, .12, dark, 0, .34, 0); soft(1.2, .34, .62, .2, cream, 0, .56, -1.02); soft(1.14, .3, .3, .1, cream, 0, .74, -.86); soft(1.22, .36, .98, .14, cream, 0, .54, .68); soft(1.24, .05, 2.36, .14, green, 0, .42, 0);
    for (const k of [-1, 1]) { at(ball, M('#fff8e2', { emissive: '#6b6448' }), k * .4, .6, -1.32, .075, .06, .03); at(ball, M('#c4382a', { emissive: '#4a100a' }), k * .48, .56, 1.17, .05, .035, .02); }
    at(box, steel, 0, .4, -1.36, .9, .05, .05);
    // wheels
    this.wheels = []; for (const [x, z] of [[-.53, -.86], [.53, -.86], [-.53, .72], [.53, .72]]) { const w = new T.Group(); w.position.set(x, .235, z); const r = at(cyl, rubber, 0, 0, 0, .235, .19, .235, w), h = at(cyl, steel, 0, 0, 0, .125, .2, .125, w); r.rotation.z = h.rotation.z = Math.PI / 2; for (let i = 0; i < 5; i++) { const s = at(box, dark, Math.sign(x) * .1, 0, 0, .012, .2, .035, w); s.rotation.x = i * .6283; } g.add(w); this.wheels.push(w); const f = at(new T.CylinderGeometry(1, 1, 1, 20, 1, true, 0, Math.PI), M('#2c4f43', { side: T.DoubleSide }), x, .27, z, .3, .25, .29); f.rotation.set(0, 0, Math.PI / 2); f.rotation.order = 'YXZ'; }
    // seat, dashboard, steering wheel
    soft(1.12, .16, .52, .08, tan, 0, .7, .18); const back = soft(1.12, .1, .5, .08, tan, 0, 1.03, .47); back.rotation.x = Math.PI / 2 - .16; soft(1.16, .16, .34, .05, dark, 0, .9, -.72); at(box, M('#5b5148'), 0, .985, -.7, 1.1, .012, .28);
    for (const x of [-.44, .1, .24, .44]) at(new T.CylinderGeometry(1, .9, 1, 18, 1, true), M('#0f1214', { side: T.DoubleSide }), x, 1, -.66, .046, .05, .046), at(cyl, M('#0a0c0d'), x, .985, -.66, .042, .012, .042);
    at(ball, M('#ffffff'), .38, 1.0, -.76, .021, .021, .021); at(ball, M('#ffffff'), .345, 1.0, -.74, .021, .021, .021);
    this.steer = new T.Group(); this.steer.position.set(-.3, 1.06, -.45); this.steer.rotation.x = -.95; const spin = this.spin = new T.Group(); this.steer.add(spin); at(new T.TorusGeometry(.17, .014, 10, 30), dark, 0, 0, 0, 1, 1, 1, spin); at(cyl, dark, 0, 0, 0, .04, .03, .04, spin).rotation.x = Math.PI / 2; for (const a of [0, 2.2, 4.1]) { const s = at(box, steel, Math.sin(a) * .085, Math.cos(a) * .085, 0, .016, .17, .008, spin); s.rotation.z = -a; } const col = at(cyl, dark, 0, 0, -.13, .02, .26, .02, this.steer); col.rotation.x = Math.PI / 2; g.add(this.steer);
    // roof on four posts, windscreen with a bar across it
    soft(1.36, .09, 1.9, .16, cream, 0, 1.95, -.06); soft(1.3, .03, 1.82, .14, M('#8b8578'), 0, 1.89, -.06);
    const post = (x, z0, z1) => { const a = new T.Vector3(x, .75, z0), b = new T.Vector3(x, 1.92, z1), e = at(cyl, dark, 0, 0, 0, .017, a.distanceTo(b), .017); e.position.copy(a).add(b).multiplyScalar(.5); e.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize()); }; for (const k of [-1, 1]) post(k * .57, -.93, -.8), post(k * .57, .62, .72);
    const glass = at(new T.PlaneGeometry(1.12, .92), new T.MeshBasicMaterial({ color: '#dbe9f0', transparent: true, opacity: .09, side: T.DoubleSide, depthWrite: false }), 0, 1.44, -.855); glass.rotation.x = .11; const bar = at(cyl, dark, 0, 1.4, -.86, .012, 1.13, .012); bar.rotation.z = Math.PI / 2; at(box, dark, 0, 1.0, -.9, 1.13, .03, .03);
    // the map screen under the roof
    const c = this.sc = document.createElement('canvas'); c.width = 320; c.height = 400; this.map = new T.CanvasTexture(c); this.map.encoding = T.sRGBEncoding; const s = new T.Group(); s.position.set(.02, 1.68, -.74); s.rotation.x = .12; s.scale.setScalar(.92); soft(.31, .024, .38, .02, dark, 0, 0, 0, s).rotation.x = Math.PI / 2; at(new T.PlaneGeometry(.28, .35), new T.MeshBasicMaterial({ map: this.map }), 0, 0, .036, 1, 1, 1, s); g.add(s);
    // two golf bags at the back
    [['#7a2f2a', -.27], ['#2f4a6d', .27]].forEach(([col, x], i) => { const b = new T.Group(); b.position.set(x, .74, .93); b.rotation.x = .14; at(cyl, M(col), 0, .36, 0, .13, .78, .13, b); at(cyl, dark, 0, .76, 0, .137, .06, .137, b); at(cyl, dark, 0, .02, 0, .137, .08, .137, b); soft(.17, .3, .09, .03, M(col), 0, .32, .14, b); for (let k = 0; k < 8; k++) { const a = k * .785 + i, h = .3 + k % 3 * .07; at(cyl, steel, Math.cos(a) * .07, .78 + h / 2, Math.sin(a) * .07, .006, h, .006, b); at(k % 4 ? box : ball, k % 4 ? steel : dark, Math.cos(a) * .085, .79 + h, Math.sin(a) * .07, k % 4 ? .07 : .05, k % 4 ? .035 : .035, k % 4 ? .02 : .05, b); } g.add(b); });
    // soft shadow under it
    const sh = document.createElement('canvas'); sh.width = sh.height = 64; const x = sh.getContext('2d'); x.filter = 'blur(5px)'; x.fillStyle = '#000'; x.fillRect(12, 10, 40, 44); this.shade = new T.Mesh(new T.PlaneGeometry(2.3, 3.7), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sh), color: '#0c2118', transparent: true, opacity: .55, depthWrite: false })); this.shade.rotation.x = -Math.PI / 2; this.shade.position.y = .05; g.add(this.shade);
    this.riders = [-1, 1].map(k => { const p = new Person(shadeMat); p.g.position.x = k * .3; p.shade.visible = p.club.visible = p.disc.visible = false; p.shade.scale.set(0, 0, 0); g.add(p.g); return p; }); g.visible = false; this.roll = 0;
  }
  // stand the cart on the ground at (x, z), heading a (0 = along the hole)
  place(H, x, z, a) {
    const s = Math.sin(a), c = Math.cos(a), h = (f, r) => H.h(x + s * f + c * r, z + c * f - s * r), up = (h(.85, 0) - h(-.75, 0)) / 1.6, side = (h(0, .53) - h(0, -.53)) / 1.06, T = THREE, F = new T.Vector3(s, up, -c).normalize(), R = new T.Vector3(c, side, s), U = R.clone().cross(F).normalize(); R.copy(F).cross(U).normalize();
    this.g.position.set(x, (h(.85, 0) + h(-.75, 0)) / 2 + .02, -z); this.g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(R, U, F.negate())); this.x = x; this.z = z; this.a = a;
  }
  // people: outfits [[look, colour], ...]; the first one drives
  board(people) { this.riders.forEach((p, i) => { p.g.visible = !!people[i]; if (!people[i]) return; p.dress(...people[i]); p.hands[0].children[0].material = p.hands[0].children[1].material = p.skin; }); this.n = Math.min(2, people.length); this.pose(0, 0); }
  pose(turn, t) {
    this.spin.rotation.z = -turn * 1.6; this.riders.forEach((p, i) => { if (!p.g.visible) return; const V = p.V, b = Math.sin(t * 2.1 + i) * .006, lean = turn * .05; p.frame({ at: V(0, .83 + b, .16), spine: V(lean, 1, .1).normalize(), hip: -90, chest: -90, feet: [{ x: -.1, z: -.56, y: .4, yaw: -96, lift: 0 }, { x: .12, z: -.58, y: .4, yaw: -84, lift: 0 }] });
      const rim = a => V(Math.sin(a) * .17, 0, 0).add(V(0, Math.cos(a) * .17 * Math.cos(.95), -Math.cos(a) * .17 * Math.sin(.95))).add(V(0, 1.075, -.43)), hands = i ? [{ at: V(-.12, .93, -.18), pole: V(-.6, -1, .2) }, { at: V(.13, .93, -.2), pole: V(.6, -1, .2) }] : [{ at: rim(-1.15 + turn * .5), pole: V(-.7, -1, .1) }, { at: rim(1.15 + turn * .5), pole: V(.7, -1, .1) }];
      p.draw(hands, V(turn * 2.5 + (i ? Math.sin(t * .6) * 1.6 : 0), 1.3, -6)); p.shade.visible = false; });
  }
  // a smooth drive along points; seconds = how long. Slows down at the end (stop) or starts gently
  route(H, pts, seconds, stop) { const T = THREE; this.H = H; this.curve = new T.CatmullRomCurve3(pts.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal'); this.len = this.curve.getLength(); this.T = seconds; this.stop = stop; this.last = 0; this.g.visible = true; this.drive(0, 0); }
  drive(t, dt) {
    const k = Phys.clamp(t / this.T, 0, 1), u = this.stop ? 1 - Math.pow(1 - k, 1.9) : k * k * (1.6 - .6 * k), p = this.curve.getPointAt(Phys.clamp(u, 0, 1)), d = this.curve.getTangentAt(Phys.clamp(u, .001, .999)), a = Math.atan2(d.x, d.z), v = dt ? (u - this.last) * this.len / dt : 0, q = this.curve.getTangentAt(Phys.clamp(u + 2 / this.len, .001, .999)); let turn = Math.atan2(q.x, q.z) - a; turn -= 6.28319 * Math.round(turn / 6.28319);
    this.last = u; this.place(this.H, p.x, p.z, a); this.roll -= v * dt / .235; this.wheels.forEach((w, i) => { w.rotation.set(this.roll, 0, 0); if (i < 2) { w.rotation.order = 'YXZ'; w.rotation.y = -turn * .8; } }); this.g.position.y += Math.sin(t * 17) * .004 * Math.min(1, v / 4); this.turn = (this.turn || 0) + (Phys.clamp(turn, -1, 1) - (this.turn || 0)) * Math.min(1, dt * 6); this.pose(this.turn, t); return Math.abs(v);
  }
  // leaving a green: from beside it, off behind it. Returns the points, or null if there is no firm ground
static away(H) {
    const ok = p => p.every(([x, z], i) => H.clear(x, z) && (!i || H.clear((x + p[i - 1][0]) / 2, (z + p[i - 1][1]) / 2)));
    for (const f of [1, -1]) for (const out of [.75, .35, 1.2, 0]) for (const k of [1, -1]) for (const w of [7, 10, 5]) { // on past the green, or back beside the fairway; either side
      const X = H.gx + k * (H.gr + w), Z = H.len - f * 6, p = [[X, Z], [X + k, Z + f * 9], [X + k * (2 + out * 7), Z + f * 18], [X + k * (2 + out * 18), Z + f * 29], [X + k * (2 + out * 30), Z + f * 40]]; if (ok(p)) return p;
    }
    return null;
  }
  // somewhere to wait while a shot is played: [x, z] or null
  static wait(H, b, dir, tee) { if (tee) return H.cart ? [...H.cart[H.cart.length - 1], 0] : null; const s = Math.sin(dir), c = Math.cos(dir); for (const [r, f] of [[8, 5], [-9, 6], [10, 9], [-11, 10]]) { const x = b.x + c * r + s * f, z = b.z - s * r + c * f, e = 1.2; if (H.clear(x, z) && Math.hypot(x - H.gx, z - H.len) > H.gr + 12 && Math.hypot(H.h(x + e, z) - H.h(x - e, z), H.h(x, z + e) - H.h(x, z - e)) < .55) return [x, z, dir]; } return null; }
  // the hole on the screen in the cart, seen from above
  chart(H, view, title) {
    const c = this.sc, x = c.getContext('2d'), k = 330 / (H.len + 70); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#1d3a30'; x.fillRect(0, 0, 320, 400); x.save(); x.beginPath(); x.rect(0, 52, 320, 348); x.clip(); const mid = (H.gx + H.mid(H.len / 2)) / 2; x.setTransform(k, 0, 0, -k, 160 - mid * k, 372 - 20 * k); view.paint(x, H); x.fillStyle = '#24502f'; for (const t of H.trees) { x.beginPath(); x.arc(t.x, t.z, t.r, 0, 7); x.fill(); } for (const s of [1, -1]) for (let z = -50; z < H.len + 60; z += 4) { const q = H.shore(s, z); if (q < 1e3) { x.fillStyle = '#2f6c86'; x.fillRect(s > 0 ? q + 4 : -260, z, 260 - q - 4, 5); } }
    x.fillStyle = '#2f6c86'; for (const [a, b, p, q] of H.coves) { x.beginPath(); x.ellipse(a, b, p - 4, q - 4, 0, 0, 7); x.fill(); } if (H.end) x.fillRect(-200, H.len + H.gr + H.end + 8, 400, 200); if (H.trop) for (let z = -48; z < H.len + 90; z += 3) for (let a = -122; a < 122; a += 3) if (H.inland(a, z) < 2.6) { x.fillStyle = H.inland(a, z) < -12 ? '#2f86a6' : '#5cc3c4'; x.fillRect(a, z, 3.3, 3.3); } else if (H.beach(a, z)) { x.fillStyle = '#f0e2bd'; x.fillRect(a, z, 3.3, 3.3); } x.strokeStyle = '#ffffff'; x.lineWidth = 1.4 / k; x.setLineDash([5 / k, 5 / k]); x.beginPath(); H.line.forEach(p => x.lineTo(...p)); x.stroke(); x.setLineDash([]); x.fillStyle = '#e23b22'; x.beginPath(); x.arc(H.cup.x, H.cup.z, 5 / k, 0, 7); x.fill(); x.restore();
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#fffef8'; x.fillRect(0, 0, 320, 54); x.fillStyle = '#12302a'; x.font = '700 25px "Familjen Grotesk", sans-serif'; x.textBaseline = 'middle'; x.fillText(title, 14, 20); x.font = '500 18px "Familjen Grotesk", sans-serif'; x.fillText(`${H.name}, ${H.play} m`, 14, 42); this.map.needsUpdate = true;
  }
}
