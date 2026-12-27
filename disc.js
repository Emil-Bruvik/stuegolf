// How a golf disc flies. Same course space and same kind of moving object as the ball in physics.js.
// spin: 1 = clockwise seen from above (a right-hander's backhand), -1 = the other way (a right-hander's forehand).
// bank: degrees, + is right edge down. hyzer = -bank * spin: the outer edge is down.
const Disc = (() => {
  const G = 9.81, Q = .5 * 1.2 * .0353 / .175, R = Math.PI / 180;
  // Longest first. v = release speed at 100 % (m/s). turn = drift with the spin while fast, fade = the other way when slow (radians/s).
  // hy = the hyzer angle the disc is made for. The understable driver turns so much that it dives when thrown flat;
  // on hyzer it stands up during the flight, glides flat and goes furthest of all.
  const DISCS = [
    { name: 'Understable', v: 30.5, lift: 10, cl: .15, cd: .048, turn: .28, fade: .26, vt: 18, vf: 16, hy: 20 },
    { name: 'Driver',   v: 29,   lift: 9,  cl: .15, cd: .05,  turn: .2,  fade: .62, vt: 21, vf: 18 },
    { name: 'Fairway driver', v: 27, lift: 9.5, cl: .16, cd: .055, turn: .14, fade: .42, vt: 20, vf: 16 },
    { name: 'Midrange', v: 25,   lift: 10, cl: .17, cd: .062, turn: .12, fade: .36, vt: 19, vf: 15 },
    { name: 'Putter',   v: 20.5, lift: 11, cl: .2,  cd: .078, turn: .06, fade: .2,  vt: 16, vf: 12 },
  ];
  const UNDER = 0, DRIVER = 1, PUTTER = 4, HAND = 1.1, CHAIN = [.72, 1.5];

  // v: metres per second. lift: launch angle in degrees. nose: front edge up, degrees
  function fly(H, pos, dir, v, bank, spin, disc, lift, nose = 0) {
    const a = lift * R, p = (lift + nose) * R, f = [Math.sin(dir), 0, Math.cos(dir)], r = [Math.cos(dir), 0, -Math.sin(dir)], c = Math.cos(bank * R), s = Math.sin(bank * R);
    const up = [-f[0] * Math.sin(p), Math.cos(p), -f[2] * Math.sin(p)];
    return {
      disc: true, k: DISCS[disc], x: pos.x, z: pos.z, y: H.h(pos.x, pos.z) + HAND, vx: f[0] * Math.cos(a) * v, vy: Math.sin(a) * v, vz: f[2] * Math.cos(a) * v,
      n: [0, 1, 2].map(i => up[i] * c + r[i] * s), spin, mode: 'air', carry: null, x0: pos.x, z0: pos.z, apex: 0, t: 0, ev: [], catch: .36, skip: Phys.under(H, pos),
    };
  }
  const toss = (H, pos, dir, p, bank, spin, disc, nose = 0) => fly(H, pos, dir, DISCS[disc].v * p, bank, spin, disc, DISCS[disc].lift + nose * .35, Phys.clamp(nose, -12, 12) * .3);
  // A putt meant to reach the chains `m` metres away; `rise` = how much higher the basket stands
  const puttLift = m => 7 + Math.min(9, m * .55);
  const puttV = (m, rise = 0) => { const a = (puttLift(m) + rise * 3) * R, h = 1.06 + rise - HAND; let lo = 2, hi = 24; for (let i = 0; i < 14; i++) { const v = (lo + hi) / 2, F = { flat: true, h: () => -50, surf: () => 'fairway', trees: [] }, b = fly({ h: () => 0, trees: [] }, { x: 0, z: 0 }, 0, v, 0, 1, PUTTER, a / R); while (b.z < m && b.y > -5) step(F, b, 1 / 120); b.z >= m && b.y - HAND > h ? hi = v : lo = v; } return (lo + hi) / 2; };
  const putt = (H, pos, dir, m, bank, spin, rise) => fly(H, pos, dir, puttV(m, rise), bank * .5, spin, PUTTER, puttLift(m) + rise * 3);

  function step(H, b, dt, wind) {
    if (H.moon) dt *= .62; // on the Moon everything floats: the same flight in slow motion
    b.t += dt; const x0 = b.x, z0 = b.z;
    if (b.mode === 'air') {
      const n = b.n, k = b.k, x = b.vx - (wind ? wind.x : 0), y = b.vy, z = b.vz - (wind ? wind.z : 0), v = Math.hypot(x, y, z) || 1e-6, d = [x / v, y / v, z / v];
      const nd = n[0] * d[0] + n[1] * d[1] + n[2] * d[2], al = Phys.clamp(-Math.asin(Phys.clamp(nd, -1, 1)), -.8, .8), CL = Phys.clamp(k.cl + 2 * al, -.9, 1.1), CD = k.cd + 2.1 * (al + .05) ** 2;
      let l = [n[0] - nd * d[0], n[1] - nd * d[1], n[2] - nd * d[2]]; const m = Math.hypot(...l) || 1; l = l.map(q => q / m);
      const A = Q * (H.air ?? 1) * v * v; b.vx += A * (CL * l[0] - CD * d[0]) * dt; b.vy += (A * (CL * l[1] - CD * d[1]) - G) * dt; b.vz += A * (CL * l[2] - CD * d[2]) * dt;
      // the spinning disc slowly leans over: with the spin while fast, against it as it slows
      const w = b.spin * (k.turn * Phys.clamp((v - k.vt) / 6, 0, 1.4) - k.fade * Phys.clamp((k.vf - v) / 6, 0, 1.5)), f = Math.hypot(b.vx, b.vz) || 1, r = [b.vz / f, 0, -b.vx / f];
      const q = n.map((c, i) => c + r[i] * w * dt), e = Math.hypot(...q); b.n = q.map(c => c / e);
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (H.walls?.length) Phys.walls(H, b, x0, z0); if (H.solid?.length) Phys.bump(H, b, x0, z0);
      const g = H.h(b.x, b.z); b.apex = Math.max(b.apex, b.y - g);
      if (H.basket) {
        const c = H.cup, o = Math.hypot(b.x - c.x, b.z - c.z), up = b.y - H.basketY;
        if (o < b.catch && up > CHAIN[0] && up < CHAIN[1] && v < 17) { b.mode = 'holed'; b.ev.push('chains'); return; }
        if (o < .34 && up > .5 && up < 1.66 && !b.clank) { b.clank = true; b.vx *= -.12; b.vz *= -.12; b.vy *= .2; b.ev.push('clank'); }
      }
      Phys.trees(H, b, x0, z0, dt, .12, 1.6);
      if (b.y <= g) {
        const s = H.surf(b.x, b.z); b.y = g; if (b.carry === null) b.carry = Math.hypot(b.x - b.x0, b.z - b.z0);
        if (s === 'water' || s === 'out') { b.mode = s; b.ev.push(s); return; }
        const g2 = .45 - .1 * (H.soft || 0); b.vx *= g2; b.vz *= g2; b.vy = 0; b.mode = 'roll'; b.ev.push('land');
      }
    } else if (b.mode === 'roll') { // sliding to a stop
      const s = H.surf(b.x, b.z), v = Math.hypot(b.vx, b.vz), mu = { sand: 14, deep: 13, rough: 8, rock: 4 }[s] || 6; if (s === 'water' || s === 'out') { b.mode = s; b.ev.push(s); return; }
      if (v < .15) { b.mode = 'stop'; b.vx = b.vz = 0; b.n = [0, 1, 0]; return; }
      const m = Math.min(1, mu * dt / v); b.vx -= b.vx * m; b.vz -= b.vz * m; b.x += b.vx * dt; b.z += b.vz * dt; if (H.trees.length) Phys.trees(H, b, x0, z0, dt, .12); b.y = H.h(b.x, b.z);
      const q = [b.n[0] * .9, b.n[1] + .02, b.n[2] * .9], e = Math.hypot(...q); b.n = q.map(c => c / e);
    }
  }
  const moving = b => b.mode === 'air' || b.mode === 'roll';
  const run = (H, b, keep, wind) => { const path = []; let i = 0; while (moving(b) && b.t < 14) { if (keep && i++ % 6 === 0) path.push([b.x, b.y, b.z]); step(H, b, 1 / 120, wind); } if (keep) path.push([b.x, b.y, b.z]); return path; };
  const memo = {}, F = { flat: true, h: () => 0, surf: () => 'fairway', trees: [] };
  const full = d => memo[d] ??= (() => { const b = toss(F, { x: 0, z: 0 }, 0, 1, -(DISCS[d].hy || 0), 1, d); run(F, b); return Math.hypot(b.x, b.z); })();

  // Find the aim and strength that end at the target when the disc leaves the hand at this angle
  function solve(H, pos, to, disc, bank, spin, wind) {
    const O = { h: H.h, soft: H.soft, air: H.air, moon: H.moon, surf: () => 'fairway', trees: [] }, want = Math.hypot(to.x - pos.x, to.z - pos.z), head = Math.atan2(to.x - pos.x, to.z - pos.z); let dir = head, p = .8;
    for (let k = 0; k < 3; k++) {
      let a = .15, c = 1.1; for (let i = 0; i < 9; i++) { p = (a + c) / 2; const b = toss(O, pos, dir, p, bank, spin, disc); run(O, b, false, wind); Math.hypot(b.x - pos.x, b.z - pos.z) < want ? a = p : c = p; }
      const b = toss(O, pos, dir, p, bank, spin, disc); run(O, b, false, wind); let e = Math.atan2(b.x - pos.x, b.z - pos.z) - head; e -= 2 * Math.PI * Math.round(e / 2 / Math.PI); dir -= e; if (Math.abs(e) < .004) break;
    }
    const b = toss({ ...H, basket: false }, pos, dir, p, bank, spin, disc), path = run({ ...H, basket: false }, b, true, wind);
    return { dir, p, path, clear: !b.hit && !b.leaf && !b.wall && moving(b) === false && b.mode === 'stop', miss: Math.hypot(b.x - to.x, b.z - to.z) };
  }
  return { DISCS, UNDER, DRIVER, PUTTER, HAND, fly, toss, putt, puttV, step, moving, run, full, solve };
})();
if (typeof module !== 'undefined') module.exports = Disc;
