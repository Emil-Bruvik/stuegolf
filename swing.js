// Turns phone movement into a golf swing: how fast it was, and how much the wrists had turned at impact.
// The phone is the club: its top edge points at the floor.
class SwingSensor {
  constructor({ onState, onSwing }) {
    this.onState = onState; this.onSwing = onSwing;
    this.state = 'off'; this.w = 0; this.q = null; this.putt = false; this.seen = 0;
  }
  // --- small quaternion helpers, [x, y, z, w] ---
  static mul(a, b) {
    return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  }
  static inv(q) { return [-q[0], -q[1], -q[2], q[3]]; }
  static euler(al, be, ga) { // the web's device angles, degrees: turn z, then x, then y
    const r = Math.PI / 360, S = SwingSensor;
    return S.mul(S.mul([0, 0, Math.sin(al * r), Math.cos(al * r)], [Math.sin(be * r), 0, 0, Math.cos(be * r)]), [0, Math.sin(ga * r), 0, Math.cos(ga * r)]);
  }
  static top(q) { // where the phone's top edge points in the room
    const v = SwingSensor.mul(SwingSensor.mul(q, [0, 1, 0, 0]), SwingSensor.inv(q)); return [v[0], v[1], v[2]];
  }
  static ang(a, b) { return Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180 / Math.PI; }
  static mix(a, b, t) {
    const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
    const q = a.map((v, i) => v * (1 - t) + s * b[i] * t), n = Math.hypot(...q); return q.map(v => v / n);
  }

  listen() {
    if (this.on) return; this.on = true;
    addEventListener('devicemotion', e => {
      const r = e.rotationRate; if (!r || r.alpha === null) return;
      this.rate(performance.now(), Math.hypot(r.alpha, r.beta, r.gamma));
    });
    addEventListener('deviceorientation', e => {
      if (e.beta === null) return;
      this.turn(performance.now(), SwingSensor.euler(e.alpha || 0, e.beta, e.gamma));
    });
  }
  rate(t, w) { this.seen++; this.w = w; this.tick(t); }
  turn(t, q) { this.prev = this.q; this.q = q; this.fresh = true; }

  set(s) { if (s !== this.state) { this.state = s; this.onState(s); } }
  arm(putt) { this.putt = putt; this.still = null; this.log = []; this.max = 0; this.best = 999; this.hit = null; this.set('settle'); }
  disarm() { this.set('off'); }

  tick(t) {
    if (this.state === 'off' || !this.q) return;
    const S = SwingSensor, w = this.w, putt = this.putt;
    if (this.state === 'settle') {
      if (w > (putt ? 14 : 22)) this.still = null;
      else { this.still ??= t; if (t - this.still > 500) { this.q0 = this.q; this.d0 = S.top(this.q); this.calm = t; this.set('ready'); } }
      return;
    }
    this.log.push([t, w]); if (this.log.length > 90) this.log.shift();
    if (this.state === 'done') { // let the speed peak pass before reporting
      if (t - this.hit.t > 70) this.finish();
      return;
    }
    if (!this.fresh) return; this.fresh = false;
    const a = S.ang(S.top(this.q), this.d0);
    if (this.state === 'ready') {
      if (w > 6 || a > 8) this.calm = t; // small shifts are followed only while truly standing still
      if (t - (this.calm ?? t) > 300) { this.q0 = this.q; this.d0 = S.top(this.q); }
      else if (a > (putt ? 7 : 32)) { this.max = a; this.best = 999; this.set('back'); }
      return;
    }
    if (this.state === 'back') {
      if (a > this.max && this.best === 999) this.max = a;
      if (a < this.max * .8 && w > (putt ? 18 : 130)) {
        // closest pass to the starting position, looked for between two readings too
        for (let i = 0; i <= 8; i++) {
          const q = S.mix(this.prev, this.q, i / 8), g = S.ang(S.top(q), this.d0);
          if (g < this.best) { this.best = g; this.qi = q; this.ti = t; }
        }
      }
      if (this.best < 999 && a > this.best + 2 && this.best < Math.max(putt ? 6 : 45, this.max * .45)) { this.hit = { t: this.ti, q: this.qi }; this.set('done'); return; }
      if (w < 9) { this.still ??= t; if (t - this.still > 1100) this.arm(putt); } else this.still = null; // gave up: start again
    }
  }
  finish() {
    const S = SwingSensor, { t, q } = this.hit;
    const speed = Math.max(...this.log.filter(l => l[0] > t - 180).map(l => l[1]));
    // wrist turn = the part of the rotation since address that is around the club itself
    const r = S.mul(q, S.inv(this.q0)), d = this.d0;
    let face = 2 * Math.atan2(r[0] * d[0] + r[1] * d[1] + r[2] * d[2], r[3]) * 180 / Math.PI;
    if (face > 180) face -= 360; if (face < -180) face += 360;
    this.set('off');
    this.onSwing({ speed, face: Math.max(-45, Math.min(45, face)) });
  }
}
if (typeof module !== 'undefined') module.exports = SwingSensor;
