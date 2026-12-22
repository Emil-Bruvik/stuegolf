// Ball flight, terrain and course data. No drawing here, so it can be run in Node.
// Course space: x = right, y = up, z = from tee towards green. Metres and seconds.
const Phys = (() => {
  const G = 9.81, KD = 0.0047, KL = 0.0036;

  // v = ball speed at 100 % (m/s), loft = launch angle (degrees)
  const CLUBS = [
    { id: 'DR', name: 'Driver', v: 64, loft: 13 },
    { id: '3W', name: '3 wood', v: 58, loft: 14 },
    { id: '5I', name: '5 iron', v: 49, loft: 17 },
    { id: '7I', name: '7 iron', v: 43.5, loft: 21 },
    { id: '9I', name: '9 iron', v: 37.5, loft: 27 },
    { id: 'PW', name: 'Pitching wedge', v: 32.5, loft: 33 },
    { id: 'SW', name: 'Sand wedge', v: 25.5, loft: 42 },
    { id: 'PT', name: 'Putter', v: 7.2, loft: 0 },
  ];
  const PUTTER = CLUBS.length - 1;

  // keep = share of forward speed kept on a bounce, e = bounciness, mu = rolling slowdown (m/s2), lie = power kept
  const SURF = {
    tee:     { name: 'Tee',     keep: .62, e: .34, mu: 2.6, lie: 1 },
    fairway: { name: 'Fairway', keep: .62, e: .34, mu: 2.6, lie: 1 },
    green:   { name: 'Green',   keep: .5,  e: .26, mu: .95, lie: 1 },
    rough:   { name: 'Rough',   keep: .42, e: .22, mu: 6,   lie: .88 },
    sand:    { name: 'Bunker',  keep: .1,  e: .02, mu: 16,  lie: .75 },
    water:   { name: 'Water',   keep: 0,   e: 0,   mu: 99,  lie: 1 },
  };

  // bend = sideways shift of the middle of the hole, gx = sideways position of the green.
  // Hazards are ellipses [x, z, rx, rz]. tilt = slope of the green (x, z).
  const HOLES = [
    { name: 'Naustet',   par: 4, len: 310, bend: 18,  gx: 6,   gr: 13, amp: 1.3, seed: 1, tilt: [.012, .008],  sand: [[-14, 300, 6, 8], [30, 205, 7, 10]], water: [] },
    { name: 'Tjernet',   par: 3, len: 132, bend: 0,   gx: 0,   gr: 13, amp: .8,  seed: 2, tilt: [-.014, .01],  sand: [[18, 136, 5, 8]], water: [[-4, 88, 30, 17]] },
    { name: 'Svingen',   par: 4, len: 340, bend: 52,  gx: -28, gr: 13, amp: 1.6, seed: 3, tilt: [.01, -.008],  sand: [[-8, 322, 6, 6], [2, 190, 8, 11]], water: [] },
    { name: 'Gryta',     par: 3, len: 158, bend: 0,   gx: 5,   gr: 14, amp: 1.5, seed: 4, tilt: [.016, .004],  sand: [[-12, 152, 6, 8], [22, 150, 6, 8], [5, 134, 8, 4]], water: [] },
    { name: 'Langstranda', par: 5, len: 450, bend: -22, gx: 14, gr: 14, amp: 1.4, seed: 5, tilt: [-.01, .012], sand: [[-4, 440, 6, 8], [-42, 230, 8, 10]], water: [[34, 300, 17, 42]] },
    { name: 'Snarvegen', par: 4, len: 262, bend: -14, gx: 8,   gr: 12, amp: 1.1, seed: 6, tilt: [.008, .016],  sand: [[-9, 252, 6, 9], [22, 240, 6, 6], [2, 205, 7, 5]], water: [] },
    { name: 'Holmen',    par: 3, len: 108, bend: 0,   gx: 0,   gr: 14, amp: .5,  seed: 7, tilt: [-.008, -.01], sand: [], water: [[-32, 104, 15, 28], [32, 104, 15, 28], [0, 70, 30, 14]] },
    { name: 'Lia',       par: 4, len: 355, bend: -50, gx: 26,  gr: 13, amp: 1.8, seed: 8, tilt: [.014, -.01],  sand: [[8, 345, 6, 8], [-2, 215, 8, 10]], water: [] },
    { name: 'Heimatt',   par: 4, len: 325, bend: 14,  gx: -6,  gr: 15, amp: 1.2, seed: 9, tilt: [-.012, .014], sand: [[14, 318, 6, 9]], water: [[-36, 285, 15, 34]] },
  ];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rng = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const ell = (e, x, z) => Math.hypot((x - e[0]) / e[2], (z - e[1]) / e[3]);

  // Turn a HOLES entry into something playable
  function build(i) {
    const s = HOLES[i], H = { ...s, i, cup: null, line: [], trees: [] };
    for (let k = 0; k <= 40; k++) {
      const t = k / 40, u = 1 - t;
      H.line.push([2 * u * t * s.bend + t * t * s.gx, 2 * u * t * s.len * .5 + t * t * s.len]);
    }
    H.off = (x, z) => { let d = 1e9; for (const p of H.line) d = Math.min(d, Math.hypot(x - p[0], z - p[1])); return d; };
    const r = rng(s.seed * 7919);
    H.cup = { x: s.gx + (r() - .5) * s.gr * .8, z: s.len + (r() - .5) * s.gr * .8 };

    H.h = (x, z) => {
      const dg = Math.hypot(x - s.gx, z - s.len), k = s.seed;
      const roll = s.amp * (Math.sin(x * .045 + k) * Math.cos(z * .03 + k * 1.7) + .5 * Math.sin(z * .06 + k * 2.3));
      const g = smooth(s.gr + 3, s.gr + 28, dg), t = smooth(5, 28, Math.hypot(x, z));
      let h = g * t * roll + (1 - g) * (s.tilt[0] * (x - s.gx) + s.tilt[1] * (z - s.len));
      for (const e of s.sand) h -= .55 * (1 - smooth(.55, 1.05, ell(e, x, z)));
      for (const e of s.water) { const w = 1 - smooth(1, 1.35, ell(e, x, z)); h = h * (1 - w) - 1.1 * w; }
      // the course is a headland: it drops into the fjord on every side
      const edge = Math.max(smooth(86, 112, Math.abs(x)), smooth(-24, -42, z), smooth(s.len + 48, s.len + 86, z));
      return h - 9 * edge;
    };
    H.surf = (x, z) => {
      if (H.h(x, z) < -4.6) return 'water';
      for (const e of s.water) if (ell(e, x, z) < 1.08) return 'water';
      for (const e of s.sand) if (ell(e, x, z) < 1) return 'sand';
      if (Math.hypot(x - s.gx, z - s.len) < s.gr) return 'green';
      if (Math.abs(x) < 4 && Math.abs(z) < 5) return 'tee';
      if (Math.hypot(x - s.gx, z - s.len) < s.gr + 5) return 'fairway';
      if (s.par > 3 && z > 38 && H.off(x, z) < 17) return 'fairway';
      return 'rough';
    };
    for (let n = 0; n < 900 && H.trees.length < 60 + s.len * .22; n++) {
      const x = (r() - .5) * 172, z = -20 + r() * (s.len + 62), o = H.off(x, z), dg = Math.hypot(x - s.gx, z - s.len);
      if (o < 27 || dg < s.gr + 13 || z < 14 && Math.abs(x) < 16) continue;
      if (s.water.some(e => ell(e, x, z) < 1.35) || s.sand.some(e => ell(e, x, z) < 1.4)) continue;
      if (H.trees.some(t => Math.hypot(t.x - x, t.z - z) < 3.4)) continue;
      const birch = r() < .24;
      H.trees.push({ x, z, birch, h: birch ? 6 + r() * 3 : 7 + r() * 7, r: birch ? 2 + r() * .7 : 1.8 + r() * 1.2, y: H.h(x, z) });
    }
    return H;
  }

  // A flat, endless field: used to work out how hard a shot needs to be
  const flat = kind => ({ h: () => 0, surf: () => kind, cup: { x: 1e9, z: 1e9 }, trees: [] });

  // dir: radians from +z towards +x. p: 0..1.1. face: degrees, + is right.
  function strike(H, pos, dir, p, face, club, lie = 1) {
    const c = CLUBS[club], putt = club === PUTTER, v = c.v * p * lie, a = c.loft * Math.PI / 180;
    const d = dir + (putt ? face : face * .6) * Math.PI / 180;
    return {
      x: pos.x, z: pos.z, y: H.h(pos.x, pos.z) + (putt ? 0 : .02),
      vx: Math.sin(d) * Math.cos(a) * v, vz: Math.cos(d) * Math.cos(a) * v, vy: Math.sin(a) * v,
      tilt: putt ? 0 : clamp(face * .9, -40, 40) * Math.PI / 180,
      mode: putt ? 'roll' : 'air', carry: null, x0: pos.x, z0: pos.z, apex: 0, t: 0, ev: [],
    };
  }

  function step(H, b, dt, wind) {
    b.t += dt;
    if (b.mode === 'air') {
      const rx = b.vx - (wind ? wind.x : 0), rz = b.vz - (wind ? wind.z : 0), ry = b.vy;
      const v = Math.hypot(rx, ry, rz) || 1e-6, f = Math.hypot(rx, rz) || 1e-6, L = KL * v * v;
      const up = Math.cos(b.tilt) * L, side = Math.sin(b.tilt) * L;
      // lift is square to the flight; its sideways part bends the ball
      b.vx += (-KD * v * rx - up * (ry / v) * (rx / f) + side * rz / f) * dt;
      b.vz += (-KD * v * rz - up * (ry / v) * (rz / f) - side * rx / f) * dt;
      b.vy += (-G - KD * v * ry + up * (f / v)) * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      const g = H.h(b.x, b.z);
      b.apex = Math.max(b.apex, b.y - g);
      for (const t of H.trees) {
        if (b.hit === t || Math.abs(t.x - b.x) > 4 || Math.abs(t.z - b.z) > 4) continue;
        const k = (b.y - t.y) / t.h;
        if (k > .12 && k < 1 && Math.hypot(t.x - b.x, t.z - b.z) < t.r * (t.birch ? .9 : 1 - k * .8)) {
          b.hit = t; b.vx *= -.12; b.vz *= -.12; b.vy = Math.min(b.vy, 0) * .3; b.ev.push('tree');
        }
      }
      if (b.y <= g && b.vy < 0) {
        const k = H.surf(b.x, b.z), s = SURF[k];
        if (b.carry === null) b.carry = Math.hypot(b.x - b.x0, b.z - b.z0);
        b.y = g; b.tilt = 0;
        if (k === 'water') { b.mode = 'water'; b.ev.push('water'); return; }
        if (Math.hypot(b.x - H.cup.x, b.z - H.cup.z) < .2) { b.mode = 'holed'; b.ev.push('holed'); return; }
        const steep = Math.abs(b.vy) / Math.hypot(b.vx, b.vy, b.vz), keep = s.keep * (1.25 - .75 * steep);
        b.vx *= keep; b.vz *= keep; b.vy = -b.vy * s.e; b.ev.push('bounce');
        if (b.vy < 1) { b.vy = 0; b.mode = 'roll'; }
      }
    } else if (b.mode === 'roll') {
      const k = H.surf(b.x, b.z), s = SURF[k], v = Math.hypot(b.vx, b.vz), e = .25;
      if (k === 'water') { b.mode = 'water'; b.ev.push('water'); return; }
      const sx = -G * .71 * (H.h(b.x + e, b.z) - H.h(b.x - e, b.z)) / (2 * e);
      const sz = -G * .71 * (H.h(b.x, b.z + e) - H.h(b.x, b.z - e)) / (2 * e);
      if (v < .07 && Math.hypot(sx, sz) < s.mu * 1.2 || b.t > 40) { b.mode = 'stop'; b.vx = b.vz = 0; return; }
      const m = Math.min(s.mu * dt, v) / (v || 1);
      b.vx += sx * dt - b.vx * m; b.vz += sz * dt - b.vz * m;
      b.x += b.vx * dt; b.z += b.vz * dt; b.y = H.h(b.x, b.z);
      if (v < 2.9 && Math.hypot(b.x - H.cup.x, b.z - H.cup.z) < .15) { b.mode = 'holed'; b.ev.push('holed'); }
    }
  }
  const moving = b => b.mode === 'air' || b.mode === 'roll';

  function reach(club, p, lie, kind) {
    const F = flat(kind), b = strike(F, { x: 0, z: 0 }, 0, p, 0, club, lie);
    while (moving(b)) step(F, b, 1 / 120);
    return b.z;
  }
  const memo = {};
  const full = (club, lie, kind) => memo[club + kind + lie] ??= reach(club, 1, lie, kind);
  // Strength (0..1.1) that sends this club `dist` metres
  function need(club, dist, lie, kind) {
    let a = .02, b = 1.1;
    for (let i = 0; i < 13; i++) { const m = (a + b) / 2; reach(club, m, lie, kind) < dist ? a = m : b = m; }
    return (a + b) / 2;
  }

  return { CLUBS, PUTTER, SURF, HOLES, build, strike, step, moving, full, need, reach, clamp, smooth, rng, ell };
})();
if (typeof module !== 'undefined') module.exports = Phys;
