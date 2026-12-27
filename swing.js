// Turns phone movement into a golf swing, a putt or a disc throw.
//   swing  full golf swing, the phone's top edge pointing at the floor: speed, and how far the wrists had turned
//   putt   a small golf stroke: speed along the stroke only, so shaking and twisting do not count
//   throw  disc, the phone held flat like a disc: speed, spin direction, tilt to the side, nose up or down
//   toss   disc putt: like throw, but found the way a putt is, so that small movements count
class SwingSensor {
  constructor({ onState, onSwing, onTilt }) {
    this.onState = onState; this.onSwing = onSwing; this.onTilt = onTilt || (() => { });
    this.state = 'off'; this.w = 0; this.q = null; this.mode = 'swing'; this.seen = 0; this.side = 1;
  }
  // --- small quaternion helpers, [x, y, z, w]; the room has z up ---
  static mul(a, b) {
    return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  }
  static inv(q) { return [-q[0], -q[1], -q[2], q[3]]; }
  static euler(al, be, ga) { // the web's device angles, degrees: turn z, then x, then y
    const r = Math.PI / 360, S = SwingSensor;
    return S.mul(S.mul([0, 0, Math.sin(al * r), Math.cos(al * r)], [Math.sin(be * r), 0, 0, Math.cos(be * r)]), [0, Math.sin(ga * r), 0, Math.cos(ga * r)]);
  }
  static turnv(q, v) { const p = SwingSensor.mul(SwingSensor.mul(q, [...v, 0]), SwingSensor.inv(q)); return [p[0], p[1], p[2]]; }
  static top(q) { return SwingSensor.turnv(q, [0, 1, 0]); } // where the phone's top edge points
  static dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  static ang(a, b) { return Math.acos(Math.max(-1, Math.min(1, SwingSensor.dot(a, b)))) * 180 / Math.PI; }
  static mix(a, b, t) {
    const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
    const q = a.map((v, i) => v * (1 - t) + s * b[i] * t), n = Math.hypot(...q); return q.map(v => v / n);
  }
  // Sideways tilt of a flat phone, seen from behind the throw: + is right edge down. Nose: + is front edge up.
  static tilt(q) {
    const S = SwingSensor, d = S.top(q), h = Math.hypot(d[0], d[1]) || 1e-6, right = [d[1] / h, -d[0] / h, 0]; let n = S.turnv(q, [0, 0, 1]);
    if (n[2] < 0) n = n.map(v => -v); // screen down is fine too
    return { bank: Math.atan2(S.dot(n, right), n[2]) * 180 / Math.PI, nose: Math.asin(Math.max(-1, Math.min(1, d[2]))) * 180 / Math.PI };
  }

  listen() {
    if (this.on) return; this.on = true; const at = e => e.timeStamp > 0 ? e.timeStamp : performance.now();
    addEventListener('devicemotion', e => { const r = e.rotationRate; if (r && r.alpha !== null) this.rate(at(e), Math.hypot(r.alpha, r.beta, r.gamma)); });
    addEventListener('deviceorientation', e => { if (e.beta !== null) this.turn(at(e), SwingSensor.euler(e.alpha || 0, e.beta, e.gamma)); });
  }
  rate(t, w) { this.seen++; this.w = w; this.calmW = (this.calmW ?? w) * .75 + w * .25; if (this.state !== 'off' && this.q) { this.settle(t); if (this.mode === 'swing') this.swing(t); } }
  turn(t, q) { this.prev = this.q; this.q = q; this.fresh = true; if (this.mode === 'swing' && this.track && this.state !== 'off') { this.track.push([t, q]); if (this.track.length > 500) this.track.shift(); } if (this.state !== 'off') { if (this.flat) this.onTilt(SwingSensor.tilt(q)); if (this.mode !== 'swing' && this.state !== 'settle') this.stroke(t, q); } }

  set(s) { if (s !== this.state) { this.state = s; this.onState(s); } }
  get flat() { return this.mode === 'throw' || this.mode === 'toss'; }
  // side: which way a right- or left-hander's chosen throw spins, used when the movement itself does not show it
  arm(mode, side = 1) { this.mode = mode; this.side = side; this.still = null; this.log = []; this.max = 0; this.best = 999; this.hit = null; this.top0 = null; this.set('settle'); }
  disarm() { this.set('off'); }
  zero(t) { this.q0 = this.q; this.d0 = SwingSensor.top(this.q); this.calm = t; this.log = []; this.track = []; this.max = 0; this.dir = null; this.fwd = 0; this.yaw = null; }

  settle(t) {
    if (this.state !== 'settle') return; const lim = this.mode === 'swing' ? 22 : 26;
    if (this.calmW > lim) this.still = null; else { this.still ??= t; if (t - this.still > (this.mode === 'swing' ? 500 : 420)) { this.zero(t); this.set('ready'); } }
  }

  // ---------- full golf swing: closest pass to the starting position ----------
  swing(t) {
    if (this.state === 'settle') return; const S = SwingSensor, w = this.w;
    this.log.push([t, w]); if (this.log.length > 90) this.log.shift();
    if (this.state === 'done') { if (t - this.hit.t > 70) this.finish(); return; } // let the speed peak pass
    if (!this.fresh) return; this.fresh = false;
    const a = S.ang(S.top(this.q), this.d0);
    if (this.state === 'ready') {
      if (w > 6 || a > 8) this.calm = t; // small shifts are followed only while truly standing still
      if (t - (this.calm ?? t) > 300) { this.q0 = this.q; this.d0 = S.top(this.q); this.track = []; }
      else if (a > 32) { this.max = a; this.best = 999; this.set('back'); }
      return;
    }
    if (this.state !== 'back') return;
    if (a > this.max && this.best === 999) this.max = a;
    if (a < this.max * .8 && w > 130) for (let i = 0; i <= 8; i++) {
      const q = S.mix(this.prev, this.q, i / 8), g = S.ang(S.top(q), this.d0);
      if (g < this.best) { this.best = g; this.qi = q; this.ti = t; }
    }
    if (this.best < 999 && a > this.best + 2 && this.best < Math.max(45, this.max * .45)) { this.hit = { t: this.ti, q: this.qi }; this.set('done'); return; }
    if (w < 9) { this.still ??= t; if (t - this.still > 1100) this.arm('swing'); } else this.still = null; // gave up: start again
  }
  finish() {
    const S = SwingSensor, { t, q } = this.hit, speed = Math.max(...this.log.filter(l => l[0] > t - 180).map(l => l[1]));
    // wrist turn = the part of the rotation since address that is around the club itself
    const r = S.mul(q, S.inv(this.q0)); let face = 2 * Math.atan2(S.dot(r, this.d0), r[3]) * 180 / Math.PI;
    if (face > 180) face -= 360; if (face < -180) face += 360;
    this.set('off'); this.onSwing({ speed, face: Math.max(-45, Math.min(45, face)), ...this.measure() });
  }
  // The perfect swing is steeper than the club lay at address: the hands rise, and the club with them, the more the further round it is. Degrees above the address plane
  static plane(round) { return 15 * (1 - Math.cos(round * Math.PI / 180)) / 2; }
  // The way the club took, against the perfect plane: through the ball and along the target line.
  //   arc    pairs: how far round the swing (degrees, 0 = the ball, minus = back) and how far above the plane the club lay in at address (see plane)
  //   path   the way the club was moving at the ball, plus = from in to out
  //   match  0 to 100, how close the downswing kept to the plane; hand: 1 right-handed, -1 left-handed; low: how steeply the club hung at address
  measure() {
    const S = SwingSensor, D = 180 / Math.PI, d0 = this.d0, T0 = this.track || [], hit = this.hit.t, P = T0.map(([t, q]) => [t, S.top(q)]); if (P.length < 10) return {};
    const h = Math.hypot(d0[0], d0[1]), v = -d0[2]; if (h < .17 || v < .1) return {}; // hanging straight down, or held level: there is no telling where the ball is
    const f = [d0[0] / h, d0[1] / h, 0], at = P.findIndex(p => p[0] >= hit), i = at < 0 ? P.length - 1 : at, a = P[Math.max(0, i - 2)][1], b = P[Math.min(P.length - 1, i + 1)][1], hand = (b[0] - a[0]) * -f[1] + (b[1] - a[1]) * f[0] >= 0 ? 1 : -1;
    const T = [-f[1] * hand, f[0] * hand, 0], n = [f[0] * v, f[1] * v, h]; let last = 0;
    const A = P.map(([t, d]) => { let o = Math.atan2(S.dot(d, T), S.dot(d, d0)) * D; o -= 360 * Math.round((o - last) / 360); last = o; return [t, o, Math.asin(Math.max(-1, Math.min(1, S.dot(d, n)))) * D]; });
    let top = 0; for (let k = 0; k <= i; k++) if (A[k][1] < A[top][1]) top = k; if (A[top][1] > -20) return {};
    let near = A.filter((p, k) => k > top && Math.abs(p[1]) < 42); if (near.length < 3) near = A.slice(Math.max(top, i - 2), i + 2); if (near.length < 2) return {};
    const m = k => near.reduce((s, p) => s + p[k], 0) / near.length, mx = m(1), my = m(2); let xy = 0, xx = 0; for (const p of near) { xy += (p[1] - mx) * (p[2] - my); xx += (p[1] - mx) ** 2; } if (!xx) return {};
    const path = Math.max(-25, Math.min(25, Math.atan(v * xy / xx) * D)), way = A.filter((p, k) => k >= top && p[1] > -120 && p[1] < 25), off = Math.sqrt(way.reduce((s, p) => s + (p[2] - S.plane(p[1])) ** 2, 0) / (way.length || 1)), e = Math.sqrt(.6 * off * off + .4 * path * path);
    const keep = A.slice(A.findIndex(p => p[1] < -4) < 0 ? 0 : Math.max(0, A.findIndex(p => p[1] < -4) - 1)), step = Math.max(1, Math.ceil(keep.length / 56)), arc = []; keep.forEach((p, k) => { if (k % step === 0 || p === A[top] || k === keep.length - 1) arc.push(Math.round(p[1]), Math.round(p[2] * 10) / 10); });
    return { path: Math.round(path * 10) / 10, match: Math.round(100 / (1 + (e / 16) ** 2)), hand, low: Math.round(Math.asin(Math.min(1, v)) * D), arc };
  }

  // ---------- putts and throws: follow one signed angle back and then forward through zero ----------
  stroke(t, q) {
    const S = SwingSensor, d = S.top(q), big = this.mode === 'throw', L = { putt: { min: 2.4, go: 9 }, toss: { min: 7, go: 30 }, throw: { min: 32, go: 170 } }[this.mode];
    if (this.state === 'ready' && !this.dir) { // follow slow drift while standing still
      if (this.calmW > 5) this.calm = t; if (t - this.calm > 450 && S.ang(d, this.d0) < 6) { this.zero(t); return; }
    }
    let s; // how far back we are, in degrees
    if (big) {
      const y = Math.atan2(d[1], d[0]) * 180 / Math.PI; this.y0 ??= y; if (this.yaw === null) { this.yaw = 0; this.y0 = Math.atan2(this.d0[1], this.d0[0]) * 180 / Math.PI; this.yp = this.y0; }
      let dy = y - this.yp; dy -= 360 * Math.round(dy / 360); this.yaw += dy; this.yp = y; if (!this.dir && Math.abs(this.yaw) > 12) this.dir = Math.sign(this.yaw); s = this.yaw * (this.dir || 1);
    } else {
      const u = d.map((v, i) => (v - this.d0[i]) * 57.3), m = Math.hypot(...u); if (this.state === 'ready' ? m > 1.2 : u && m > this.max) { if (this.state === 'ready' || S.dot(u, this.dir) > 0) this.dir = u.map(v => v / m); }
      s = this.dir ? S.dot(u, this.dir) : 0;
    }
    this.log.push([t, s, q]); if (this.log.length > 150) this.log.shift(); this.max = Math.max(this.max, s);
    // smooth speed: slope of a straight line through the last 80 ms
    const near = this.log.filter(l => l[0] > t - (big ? 55 : 80)), n = near.length; let v = 0;
    if (n > 2) { const mt = near.reduce((a, l) => a + l[0], 0) / n, ms = near.reduce((a, l) => a + l[1], 0) / n; let a = 0, b = 0; for (const l of near) { a += (l[0] - mt) * (l[1] - ms); b += (l[0] - mt) ** 2; } v = b ? -a / b * 1000 : 0; } // + is forward
    if (this.state === 'ready') { if (this.max > L.min) this.set('back'); return; }
    if (this.state === 'done') { if (v > this.fwd) this.fwd = v; if (t - this.hit.t > 45) this.release(); return; }
    if (this.state !== 'back') return;
    if (s < this.max - Math.max(1, this.max * .12) && v > this.fwd) { this.fwd = v; this.tf = t; }
    const through = s <= 0, short = this.fwd > L.go * 1.6 && v < this.fwd * .3 && s < this.max * .6; // went through, or was pulled up short
    if ((through || short) && this.fwd > L.go) { this.hit = { t: through ? t : this.tf }; this.set('done'); return; }
    if (this.calmW < 5 && Math.abs(v) < 4) { this.still ??= t; if (t - this.still > 1300) this.arm(this.mode, this.side); } else this.still = null;
  }
  release() {
    const S = SwingSensor, t = this.hit.t, r = { speed: this.fwd, face: 0 };
    if (this.mode === 'putt') { // face: turn around the club, damped because a phone twists easily in the hand
      const l = this.log.reduce((a, b) => Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a), k = S.mul(l[2], S.inv(this.q0)); let f = 2 * Math.atan2(S.dot(k, this.d0), k[3]) * 180 / Math.PI; f -= 360 * Math.round(f / 360); r.face = Math.max(-45, Math.min(45, f));
    } else {
      const at = this.log.filter(l => Math.abs(l[0] - t) < 45).map(l => S.tilt(l[2])), mean = k => at.reduce((a, b) => a + b[k], 0) / (at.length || 1);
      // swung clockwise seen from above = spins clockwise = a right-hander's backhand
      r.spin = this.mode === 'throw' ? (this.dir > 0 ? 1 : -1) : this.side; r.bank = mean('bank'); r.nose = mean('nose');
    }
    this.set('off'); this.onSwing(r);
  }
}
if (typeof module !== 'undefined') module.exports = SwingSensor;
