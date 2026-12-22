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
    deep:    { name: 'Heavy rough', keep: .28, e: .12, mu: 10, lie: .72 },
    rock:    { name: 'Rock',    keep: .7,  e: .5,  mu: 5,   lie: .8 },
    water:   { name: 'Water',   keep: 0,   e: 0,   mu: 99,  lie: 1 },
    out:     { name: 'Out of bounds', keep: 0, e: 0, mu: 99, lie: 1 },
  };

  // bend = sideways shift of the middle of the hole, gx = sideways position of the green.
  // Hazards are ellipses [x, z, rx, rz]. tilt = slope of the green (x, z).
  // Optional: path = corner points in place of bend, play = length along the hole, fw = half the fairway width,
  // up = [height at tee, height at green, from z, to z], creek = [z, slant], knoll = rock [x, z, rx, rz, height, trees?],
  // deep = heavy rough, und = waves on the green, drop = metres down behind the green,
  // lake = places where the shore comes close: [side, from z, to z, shore x].
  const FJORD = [
    { name: 'Naustet',   par: 4, len: 310, bend: 18,  gx: 6,   gr: 13, amp: 1.3, seed: 1, tilt: [.012, .008],  sand: [[-14, 300, 6, 8], [30, 205, 7, 10]], water: [[36, 290, 14, 22]], lake: [['L', 90, 215, 48]] },
    { name: 'Tjernet',   par: 3, len: 132, bend: 0,   gx: 0,   gr: 13, amp: .8,  seed: 2, tilt: [-.014, .01],  sand: [[18, 136, 5, 8]], water: [[-4, 88, 30, 17]], lake: [['R', 60, 170, 42]] },
    { name: 'Svingen',   par: 4, len: 340, bend: 52,  gx: -28, gr: 13, amp: 1.6, seed: 3, tilt: [.01, -.008],  sand: [[-8, 322, 6, 6], [2, 190, 8, 11]], water: [[-30, 212, 17, 32]], lake: [['L', 275, 400, 58]] },
    { name: 'Gryta',     par: 3, len: 158, bend: 0,   gx: 5,   gr: 14, amp: 1.5, seed: 4, tilt: [.016, .004],  sand: [[-12, 152, 6, 8], [22, 150, 6, 8], [5, 134, 8, 4]], water: [[-22, 112, 16, 14]], lake: [['R', 90, 210, 46]] },
    { name: 'Langstranda', par: 5, len: 450, bend: -22, gx: 14, gr: 14, amp: 1.4, seed: 5, tilt: [-.01, .012], sand: [[-4, 440, 6, 8], [-42, 230, 8, 10]], water: [[34, 300, 17, 42]], lake: [['L', 350, 520, 40], ['R', 60, 190, 44]] },
    { name: 'Snarvegen', par: 4, len: 262, bend: -14, gx: 8,   gr: 12, amp: 1.1, seed: 6, tilt: [.008, .016],  sand: [[-9, 252, 6, 9], [22, 240, 6, 6], [2, 205, 7, 5]], water: [[36, 198, 15, 22]], lake: [['L', 50, 185, 46]] },
    { name: 'Holmen',    par: 3, len: 108, bend: 0,   gx: 0,   gr: 14, amp: .5,  seed: 7, tilt: [-.008, -.01], sand: [], water: [[-32, 104, 15, 28], [32, 104, 15, 28], [0, 70, 30, 14]] },
    { name: 'Lia',       par: 4, len: 355, bend: -50, gx: 26,  gr: 13, amp: 1.8, seed: 8, tilt: [.014, -.01],  sand: [[8, 345, 6, 8], [-2, 215, 8, 10]], water: [[25, 188, 16, 34]], lake: [['R', 300, 430, 56]] },
    { name: 'Heimatt',   par: 4, len: 325, bend: 14,  gx: -6,  gr: 15, amp: 1.2, seed: 9, tilt: [-.012, .014], sand: [[14, 318, 6, 9]], water: [[-36, 285, 15, 34]], lake: [['R', 60, 210, 46]] },
  ];

  // Voss Golfklubb, from the 58 tees. Par and length of every hole are the club's own scorecard. Holes 4, 5, 8 and 9
  // follow the club's written hole guide. Its guide to 1, 2, 3, 6 and 7 was not to be found, so their shapes are made up. The ponds (water) are added for fun.
  const V = { name: 'Voss GK', land: true, water: [], sand: [] };
  const VOSS = [
    { ...V, par: 4, play: 385, len: 383, bend: 26,  gx: 10,  gr: 14, amp: 1.1, seed: 21, tilt: [.008, .012], fw: 18, up: [2, 1], sand: [[-9, 370, 6, 7], [32, 200, 6, 9]], water: [[-32, 262, 14, 28]], houses: true },
    { ...V, par: 4, play: 349, len: 346, bend: -34, gx: -14, gr: 13, amp: 1.2, seed: 22, tilt: [.012, .008], lake: [['R', 110, 390, 40]], sand: [[5, 334, 6, 7]], water: [[-46, 316, 13, 24]] },
    { ...V, par: 3, play: 112, len: 112, bend: 0,   gx: 0,   gr: 12, amp: .8,  seed: 23, tilt: [-.012, .012], up: [3, 1.5], sand: [[-16, 108, 5, 8], [14, 103, 6, 5]], water: [[20, 72, 14, 15]] },
    { ...V, par: 5, play: 467, len: 464, bend: 18,  gx: -10, gr: 14, amp: 1.3, seed: 24, tilt: [-.008, .014], und: .13, up: [1, 7, 392, 446], creek: [368, .12],
      sand: [[-7, 286, 5, 6], [8, 292, 5, 6], [-1, 304, 6, 5], [14, 310, 5, 6], [-27, 455, 5, 8], [8, 450, 6, 6]], knoll: [[50, 212, 17, 26, 7]], ruin: [-36, 150], water: [[-40, 322, 13, 24]] },
    { ...V, par: 3, play: 145, len: 145, bend: 0,   gx: 0,   gr: 13, amp: .5,  seed: 25, tilt: [.01, .012], up: [12, 1, 14, 84], creek: [114, .08], sand: [[18, 146, 5, 8]], water: [[-30, 112, 16, 13]] },
    { ...V, par: 4, play: 320, len: 318, bend: 30,  gx: 16,  gr: 13, amp: 1.4, seed: 26, tilt: [-.01, .014], up: [1, 6, 150, 296], sand: [[0, 306, 6, 7], [32, 312, 5, 8]], water: [[54, 112, 14, 32]] },
    { ...V, par: 4, play: 272, len: 270, bend: -20, gx: -6,  gr: 12, amp: 1.2, seed: 27, tilt: [.014, .006], up: [6, 1, 20, 150], sand: [[-22, 262, 6, 7], [9, 250, 6, 6], [-10, 196, 7, 7]], water: [[25, 190, 13, 27]] },
    { ...V, par: 4, play: 380, len: 352, path: [[0, 0], [10, 262], [-60, 352]], gx: -60, gr: 17, amp: .8, seed: 28, tilt: [0, .016], fw: 22, up: [6, 1, 30, 200],
      sand: [[-40, 338, 6, 6], [-58, 329, 7, 5], [-38, 358, 5, 7]], knoll: [[-44, 236, 25, 40, 8, true]], deep: [[-88, 350, 9, 24]], water: [[47, 196, 13, 36]] },
    { ...V, par: 5, play: 480, len: 478, bend: -16, gx: 4,   gr: 14, amp: .9, seed: 29, tilt: [.01, .012], und: .14, up: [1, 7, 404, 460], creek: [328, -.1], drop: 6, lake: [['R', 60, 400, 38]],
      sand: [[-14, 420, 6, 6], [15, 430, 6, 6], [-17, 446, 5, 7], [23, 454, 5, 7], [-14, 470, 5, 8], [22, 476, 5, 8]], deep: [[-46, 130, 16, 80], [-48, 290, 16, 80]], houses: true },
  ];
  // Disc golf at the same two places: own holes, invented. guard = trees that block the straight line. gr = the 10 m putting circle, fw = half the gap in the trees.
  const D = { disc: true, gr: 10, fw: 8, amp: 1, tilt: [0, 0], sand: [], water: [], bend: 0, gx: 0 };
  const FJORD_DISC = [
    { ...D, name: 'Naustet',     par: 3, len: 74,  bend: 6,   gx: 4,  seed: 41, guard: [[1, 40]], lake: [['L', 20, 120, 24]] },
    { ...D, name: 'Tjernet',     par: 3, len: 62,  seed: 42, fw: 11, water: [[-2, 36, 26, 13]] },
    { ...D, name: 'Svingen',     par: 4, len: 138, path: [[0, 0], [14, 72], [-26, 138]], gx: -26, seed: 43, fw: 9, amp: 1.5 },
    { ...D, name: 'Gryta',       par: 3, len: 70,  gx: -4, seed: 44, guard: [[-2, 34, 1]], up: [9, 0, 8, 58], water: [[18, 62, 9, 14]] },
    { ...D, name: 'Langstranda', par: 4, len: 172, bend: -18, gx: 8, seed: 45, guard: [[-6, 96], [2, 140, 1]], fw: 11, lake: [['R', 20, 230, 27]] },
    { ...D, name: 'Snarvegen',   par: 3, len: 88,  bend: -26, gx: -6, seed: 46, guard: [[-4, 60]], fw: 7, amp: 1.4 },
    { ...D, name: 'Holmen',      par: 3, len: 56,  seed: 47, fw: 14, amp: .5, water: [[-25, 54, 11, 22], [25, 54, 11, 22], [0, 30, 26, 10]] },
    { ...D, name: 'Lia',         par: 3, len: 98,  bend: 22, gx: 10, seed: 48, guard: [[8, 58, 1]], up: [0, 7, 30, 90], fw: 8, amp: 1.6 },
    { ...D, name: 'Heimatt',     par: 3, len: 82,  gx: -3, seed: 49, fw: 10, water: [[17, 78, 9, 17]], lake: [['L', 40, 150, 30]] },
  ];
  const W = { ...D, name: 'Voss', land: true };
  const VOSS_DISC = [
    { ...W, par: 3, len: 78,  bend: -8, gx: -4, seed: 51, guard: [[-2, 46, 1]], up: [2, 1], fw: 10, houses: true },
    { ...W, par: 3, len: 66,  gx: 2, seed: 52, fw: 8, lake: [['R', 10, 120, 24]] },
    { ...W, par: 3, len: 94,  bend: 26, gx: 8, seed: 53, guard: [[6, 50]], fw: 7, amp: 1.4 },
    { ...W, par: 4, len: 164, bend: 14, gx: -10, seed: 54, guard: [[6, 60, 1]], up: [1, 7, 118, 154], creek: [102, .12], knoll: [[-24, 66, 12, 18, 5, true]], fw: 10, ruin: [30, 44] },
    { ...W, par: 3, len: 90,  seed: 55, up: [14, 1, 8, 62], creek: [68, .08], fw: 11, water: [[-22, 66, 12, 9]] },
    { ...W, par: 3, len: 72,  bend: -20, gx: -10, seed: 56, guard: [[-4, 34]], up: [0, 6, 20, 64], fw: 7 },
    { ...W, par: 3, len: 58,  gx: 3, seed: 57, guard: [[2, 30, 1]], fw: 9, water: [[-14, 50, 9, 16]] },
    { ...W, par: 4, len: 142, path: [[0, 0], [6, 82], [-36, 142]], gx: -36, seed: 58, up: [5, 1, 14, 80], knoll: [[-32, 70, 16, 24, 7, true]], fw: 9 },
    { ...W, par: 4, len: 176, bend: -10, gx: 5, seed: 59, creek: [120, -.1], up: [1, 6, 132, 166], drop: 5, fw: 12, lake: [['R', 20, 240, 32]], houses: true },
  ];
  // pin = the holes used for nearest the pin, tour = the hole behind the menu
  const COURSES = [
    { name: 'Stuegolf fjord', golf: { holes: FJORD, pin: [1, 3, 6, 1, 3], tour: 4 }, disc: { holes: FJORD_DISC, pin: [1, 6, 3, 1, 6], tour: 1 } },
    { name: 'Voss GK', golf: { holes: VOSS, pin: [2, 4, 2, 4, 2], tour: 8 }, disc: { holes: VOSS_DISC, pin: [1, 4, 6, 1, 4], tour: 1 } },
  ];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rng = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const ell = (e, x, z) => Math.hypot((x - e[0]) / e[2], (z - e[1]) / e[3]);
  // Bunkers and ponds are ellipses with an uneven outline: wob = how far out the edge is in direction a
  const wob = (e, a) => 1 + .1 * Math.sin(3 * a + e[0]) + .07 * Math.sin(5 * a + e[1]);
  const blob = (e, x, z) => { const k = ell(e, x, z); return k > 1.9 ? k : k / wob(e, Math.atan2((z - e[1]) / e[3], (x - e[0]) / e[2])); };
  const depth = e => Math.min(1.75, .17 * Math.min(e[2], e[3]) + .35);

  // Turn a course entry into something playable
  function build(i, course = 0, sport = 'golf') {
    const s = COURSES[course][sport].holes[i], H = { knoll: [], deep: [], fw: 17, up: [0, 0], ...s, i, course, cup: null, line: [], trees: [] }, L = s.len;
    for (let k = 0; k <= 40; k++) {
      const t = k / 40, u = 1 - t;
      if (s.path) { // two straights with a rounded corner
        const [a, c, e] = s.path, z = e[1] * t, on = (p, n) => p[0] + (n[0] - p[0]) * (z - p[1]) / (n[1] - p[1]), w = smooth(c[1] - 22, c[1] + 22, z);
        H.line.push([on(a, c) * (1 - w) + on(c, e) * w, z]);
      } else H.line.push([2 * u * t * s.bend + t * t * s.gx, 2 * u * t * L * .5 + t * t * L]);
    }
    H.off = (x, z) => { let d = 1e9; for (const p of H.line) d = Math.min(d, Math.hypot(x - p[0], z - p[1])); return d; };
    const r = rng(s.seed * 7919);
    H.cup = s.disc ? { x: s.gx, z: L } : { x: s.gx + (r() - .5) * s.gr * .8, z: L + (r() - .5) * s.gr * .8 };
    H.play ??= Math.round(Math.hypot(H.cup.x, H.cup.z));
    const [t0, g0, z0 = L * .3, z1 = L * .9] = H.up, base = z => t0 + (g0 - t0) * smooth(z0, z1, z);
    H.creekAt = x => s.creek[0] + s.creek[1] * x + 3 * Math.sin(x * .07 + s.seed);
    // Where the shore runs on each side (k = 1 right, -1 left); 1e3 where that side is land
    const lakes = k => (s.lake || []).filter(l => l[0] === (k > 0 ? 'R' : 'L'));
    H.shore = (k, z) => { const ls = lakes(k); if (s.land && !ls.length) return 1e3; let x = 86; for (const [, a, b, w] of ls) x -= Math.max(0, x - w) * smooth(a - 45, a, z) * (1 - smooth(b, b + 45, z)); return x; };
    // how far out of the course a point is, 0..1: into water, and up the wooded hillside
    H.edge = (x, z) => {
      const ends = Math.max(smooth(-24, -42, z), smooth(L + 48, L + 86, z)), k = x > 0 ? 1 : -1, ax = Math.abs(x), e = H.shore(k, z), wet = e < 1e3 ? smooth(e, e + (s.land ? 18 : 26), ax) : 0;
      if (!s.land) return [Math.max(ends, wet), 0];
      return [wet, Math.max(ends, e < 1e3 ? 0 : s.path && !s.disc ? k < 0 ? smooth(100, 122, ax) : smooth(80, 112, ax) : smooth(86, 112, ax))];
    };
    const land = (x, z) => { // the ground before ponds and bunkers are dug
      const dx = x - s.gx, dz = z - L, dg = Math.hypot(dx, dz), k = s.seed;
      const roll = s.amp * (Math.sin(x * .045 + k) * Math.cos(z * .03 + k * 1.7) + .5 * Math.sin(z * .06 + k * 2.3));
      const g = smooth(s.gr + 3, s.gr + 28, dg), t = smooth(5, 28, Math.hypot(x, z));
      let h = base(z) + g * t * roll + (1 - g) * (s.tilt[0] * dx + s.tilt[1] * dz + (s.und ? s.und * Math.sin(dx * .42 + k) * Math.cos(dz * .36 + k) : 0));
      for (const e of H.knoll) h += e[4] * (1 - smooth(.15, 1, ell(e, x, z)));
      if (s.drop) h -= s.drop * smooth(L + s.gr + 2, L + s.gr + 24, z);
      return h;
    };
    // a pond lies a little below the lowest point of its bank
    H.ponds = s.water.map(e => { let y = 1e9; for (const k of [1.12, 1.36]) for (let a = 0; a < 6.28; a += .4) y = Math.min(y, land(e[0] + Math.cos(a) * e[2] * k * wob(e, a), e[1] + Math.sin(a) * e[3] * k * wob(e, a))); return { e, y: y - .3 }; });
    const front = H.sand.map(e => Math.atan2((H.cup.z - e[1]) / e[3], (H.cup.x - e[0]) / e[2]));
    H.h = (x, z) => {
      let h = land(x, z);
      for (const { e, y } of H.ponds) { const w = 1 - smooth(1, 1.3, blob(e, x, z)); if (w > 0) h = h * (1 - w) + (y - 1) * w; }
      H.sand.forEach((e, i) => { // a steep-sided bowl with a raised grass lip, highest towards the green
        const b = blob(e, x, z); if (b > 1.5) return;
        const f = .55 + .45 * Math.cos(Math.atan2((z - e[1]) / e[3], (x - e[0]) / e[2]) - front[i]);
        h += .42 * f * Math.exp(-(((b - 1.08) / .13) ** 2)) - depth(e) * (1 - smooth(.6, 1.02, b)) * (.8 + .2 * f);
      });
      if (s.creek) h -= .9 * (1 - smooth(1.2, 6, Math.abs(z - H.creekAt(x))));
      const [lake, hill] = H.edge(x, z);
      if (s.land) h += 13 * hill * (1 - lake); // without it the hole is a headland
      return s.land ? h * (1 - lake) - 9 * lake : h - (9 + Math.max(0, h)) * lake;
    };
    H.surf = (x, z) => {
      const [lake, land] = H.edge(x, z), dg = Math.hypot(x - s.gx, z - L), o = H.off(x, z);
      if (lake > .3 && H.h(x, z) < -4.6) return 'water';
      if (land > .4) return 'out';
      for (const { e, y } of H.ponds) if (blob(e, x, z) < 1.35 && H.h(x, z) < y) return 'water';
      if (s.creek && Math.abs(z - H.creekAt(x)) < 1.9) return 'water';
      for (const e of s.sand) if (blob(e, x, z) < 1) return 'sand';
      if (dg < s.gr) return 'green';
      if (s.disc ? Math.abs(x) < 1.6 && Math.abs(z) < 2.5 : Math.abs(x) < 4 && Math.abs(z) < 5) return 'tee';
      if (dg < s.gr + 5) return 'fairway';
      for (const e of H.knoll) if (ell(e, x, z) < .62) return 'rock';
      if (s.disc ? o < H.fw : s.par > 3 && z > 38 && o < H.fw) return 'fairway';
      for (const e of H.deep) if (ell(e, x, z) < 1) return 'deep';
      return 'rough';
    };
    const wide = s.disc ? 150 : s.land ? 236 : 172, most = s.disc ? 95 + L * 1.35 : s.land ? 90 + L * .34 : 60 + L * .22, gap = s.disc ? 1.5 : 10, open = s.disc ? 7.5 : s.gr + 13;
    for (const [x, z, birch] of s.guard || []) H.trees.push({ x, z, birch: !!birch, h: birch ? 8 : 12, r: birch ? 2.3 : 2.4, y: H.h(x, z) }); // trees in the way, on purpose
    for (let n = 0; n < 3600 && H.trees.length < most; n++) {
      const x = (r() - .5) * wide, z = -20 + r() * (L + (s.land ? 95 : 62)), o = H.off(x, z), dg = Math.hypot(x - s.gx, z - L), [lake, land] = H.edge(x, z), kn = H.knoll.find(e => ell(e, x, z) < .9);
      if (o < H.fw + gap || dg < open || z < 14 && Math.abs(x) < (s.disc ? 5 : 16) || lake > (s.land ? 0 : .02) || kn && !kn[5]) continue;
      if (s.disc && o > H.fw + 9 && r() < .6) continue; // the wood is thickest along the fairway
      if (s.land && !s.disc && !kn && land < .05 && r() < .55) continue; // farmland: most of the wood stands along the edges
      if (s.creek && Math.abs(z - H.creekAt(x)) < 7 || H.deep.some(e => ell(e, x, z) < 1)) continue;
      if (s.water.some(e => blob(e, x, z) < 1.35) || s.sand.some(e => blob(e, x, z) < 1.5)) continue;
      if (H.trees.some(t => Math.hypot(t.x - x, t.z - z) < 3.4)) continue;
      const birch = r() < .24;
      H.trees.push({ x, z, birch, h: birch ? 6 + r() * 3 : (kn ? 11 : 7) + r() * 7, r: birch ? 2 + r() * .7 : 1.8 + r() * 1.2, y: H.h(x, z) });
    }
    return H;
  }

  // A flat, endless field: used to work out how hard a shot needs to be
  const flat = kind => ({ flat: true, h: () => 0, surf: () => kind, cup: { x: 1e9, z: 1e9 }, trees: [] });

  // Putting strength p (0..1.1) stands for metres rolled on a flat green: gentle near the bottom, 25 m at 1
  const puttM = p => 25 * Math.pow(Math.max(0, p), 1.7), puttP = m => Math.pow(Math.max(0, m) / 25, 1 / 1.7);
  // Metres of strength that roll the ball `dist` along dir on the real, sloping green
  function puttNeed(H, pos, dir, dist) {
    const F = { h: H.h, surf: () => 'green', cup: { x: 1e9, z: 1e9 }, trees: [] }; let a = .05, b = dist * 3 + 3;
    for (let i = 0; i < 12; i++) { const m = (a + b) / 2, k = strike(F, pos, dir, puttP(m), 0, PUTTER); while (moving(k)) step(F, k, 1 / 120); (k.x - pos.x) * Math.sin(dir) + (k.z - pos.z) * Math.cos(dir) < dist ? a = m : b = m; }
    return (a + b) / 2;
  }

  // dir: radians from +z towards +x. p: 0..1.1. face: degrees, + is right.
  function strike(H, pos, dir, p, face, club, lie = 1) {
    const c = CLUBS[club], putt = club === PUTTER, v = putt ? Math.sqrt(2 * SURF.green.mu * puttM(p)) : c.v * p * lie;
    const a = (c.loft + (club === PUTTER - 1 && !H.flat && H.surf(pos.x, pos.z) === 'sand' ? 14 : 0)) * Math.PI / 180; // the sand wedge is opened up in a bunker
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
      if (b.y < g && b.vy >= 0 && b.t > .02 && !H.flat) { // flying into a bank, such as the lip of a bunker
        const e = .2, nx = -(H.h(b.x + e, b.z) - H.h(b.x - e, b.z)) / (2 * e), nz = -(H.h(b.x, b.z + e) - H.h(b.x, b.z - e)) / (2 * e);
        if (b.vx * nx + b.vz * nz + b.vy < 0) { b.vx *= -.12; b.vz *= -.12; b.vy = .6; b.y = g + .02; b.lip = true; b.ev.push('bounce'); } else b.y = g;
      }
      if (b.y <= g && b.vy < 0) {
        const k = H.surf(b.x, b.z), s = SURF[k];
        if (b.carry === null) b.carry = Math.hypot(b.x - b.x0, b.z - b.z0);
        b.y = g; b.tilt = 0;
        if (k === 'water' || k === 'out') { b.mode = k; b.ev.push(k); return; }
        if (Math.hypot(b.x - H.cup.x, b.z - H.cup.z) < .2) { b.mode = 'holed'; b.ev.push('holed'); return; }
        const steep = Math.abs(b.vy) / Math.hypot(b.vx, b.vy, b.vz), keep = s.keep * (1.25 - .75 * steep);
        b.vx *= keep; b.vz *= keep; b.vy = -b.vy * s.e; b.ev.push('bounce');
        if (b.vy < 1) { b.vy = 0; b.mode = 'roll'; }
      }
    } else if (b.mode === 'roll') {
      const k = H.surf(b.x, b.z), s = SURF[k], v = Math.hypot(b.vx, b.vz), e = .25;
      if (k === 'water' || k === 'out') { b.mode = k; b.ev.push(k); return; }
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

  // Club and strength for a shot of `dist` metres (height included) towards dir. In a bunker the ball must clear the lip.
  function choose(H, pos, dir, dist, kind, soft) {
    const lie = SURF[kind].lie, first = kind === 'tee' ? 0 : kind === 'sand' ? 2 : 1, on = soft ? 'green' : 'fairway'; let club = first;
    for (let c = first; c < PUTTER; c++) if (full(c, lie, on) >= dist * 1.02) club = c;
    const fits = c => { const b = strike(H, pos, dir, Math.min(1, need(c, dist, lie, on)), 0, c, lie); while (moving(b) && !b.lip && Math.hypot(b.x - pos.x, b.z - pos.z) < 22) step(H, b, 1 / 120); return !b.lip; };
    if (kind === 'sand') while (club < PUTTER - 1 && !fits(club)) club++;
    return club;
  }

  return { choose, puttM, puttP, puttNeed, blob, wob, CLUBS, PUTTER, SURF, COURSES, build, strike, step, moving, full, need, reach, clamp, smooth, rng, ell };
})();
if (typeof module !== 'undefined') module.exports = Phys;
