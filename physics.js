// Ball flight, terrain and course data. No drawing here, so it can be run in Node.
// Course space: x = right, y = up, z = from tee towards green. Metres and seconds.
const Phys = (() => {
  const G = 9.81, KD = 0.0047, KL = 0.0036;

  // v = ball speed at 100 % (m/s), loft = launch angle (degrees)
  const CLUBS = [
    { id: 'DR', name: 'Driver', v: 64, loft: 13 },
    { id: '3W', name: '3 wood', v: 58, loft: 14 },
    { id: '2I', name: '2 iron', v: 55.4, loft: 14.5 },
    { id: '3I', name: '3 iron', v: 53.1, loft: 15.2 },
    { id: '4I', name: '4 iron', v: 51.1, loft: 16 },
    { id: '5I', name: '5 iron', v: 49, loft: 17 },
    { id: '6I', name: '6 iron', v: 46.2, loft: 19 },
    { id: '7I', name: '7 iron', v: 43.4, loft: 21 },
    { id: '8I', name: '8 iron', v: 40.5, loft: 24 },
    { id: '9I', name: '9 iron', v: 37.5, loft: 27 },
    { id: 'PW', name: 'Pitching wedge', v: 34.2, loft: 33, wedge: true },
    { id: 'GW', name: 'Gap wedge', v: 30.7, loft: 37, wedge: true },
    { id: 'SW', name: 'Sand wedge', v: 26.8, loft: 42, wedge: true, open: 14 }, // open = extra loft from a bunker
    { id: 'LW', name: 'Lob wedge', v: 23.4, loft: 50, wedge: true, open: 8 },
    { id: 'PT', name: 'Putter', v: 7.2, loft: 0 },
  ];
  const PUTTER = CLUBS.length - 1, SAND = PUTTER - 2, first = kind => kind === 'tee' ? 0 : kind === 'sand' ? CLUBS.findIndex(c => c.id === '5I') : 1; // the longest club that is any use from there
  // A wedge can also be hit low (it lands early and runs) or high (it lands softly). Those are kept as extra clubs: number + 20 and + 40
  const SHOTS = [{ name: 'Normal', say: 'Pitch' }, { name: 'Low', say: 'Lands early and runs', v: .86, loft: .5 }, { name: 'High', say: 'Stops quickly', v: 1, loft: 1.32 }];
  CLUBS.slice().forEach((c, i) => { if (c.wedge) for (const k of [1, 2]) CLUBS[i + 20 * k] = { ...c, v: c.v * SHOTS[k].v, loft: Math.min(66, c.loft * SHOTS[k].loft), open: k === 2 ? 4 : 0 }; });

  // keep = share of forward speed kept on a bounce, e = bounciness, mu = rolling slowdown (m/s2), lie = power kept
  const SURF = {
    tee:     { name: 'Tee',     keep: .62, e: .34, mu: 2.6, lie: 1 },
    fairway: { name: 'Fairway', keep: .62, e: .34, mu: 2.6, lie: 1 },
    green:   { name: 'Green',   keep: .5,  e: .26, mu: .95, lie: 1 },
    rough:   { name: 'Rough',   keep: .42, e: .22, mu: 6,   lie: .88 },
    sand:    { name: 'Bunker',  keep: .1,  e: .02, mu: 16,  lie: .75 },
    beach:   { name: 'Beach',   keep: .3,  e: .12, mu: 9,   lie: .84 },
    deep:    { name: 'Heavy rough', keep: .28, e: .12, mu: 10, lie: .72 },
    rock:    { name: 'Rock',    keep: .7,  e: .5,  mu: 5,   lie: .8 },
    water:   { name: 'Water',   keep: 0,   e: 0,   mu: 99,  lie: 1 },
    out:     { name: 'Out of bounds', keep: 0, e: 0, mu: 99, lie: 1 },
  };

  // What the ground is called on this course
  const called = (H, k) => (H.moon && { rough: 'Moon dust', deep: 'Deep dust', sand: 'Crater', rock: 'Rover track' }[k]) || SURF[k].name;

  // Trees. h, r = height and crown radius in metres. lo = where the crown starts (share of the height), taper = how much it narrows upwards
  // lo = where the crown starts, taper = how much narrower it gets, thick = speed lost per metre through the leaves, stem = how far up the hard trunk goes
  const SPECIES = {
    spruce: { h: [7, 14],   r: [1.8, 3],   lo: .16, taper: .8, thick: 0.13, stem: 0.9 },
    pine:   { h: [11, 17],  r: [2.1, 3.1], lo: .56, taper: .3, thick: 0.11, stem: 0.9 },
    larch:  { h: [10, 15],  r: [1.7, 2.4], lo: .2,  taper: .75, thick: 0.09, stem: 0.9 },
    birch:  { h: [6, 10],   r: [2, 2.7],   lo: .36, taper: .15, thick: 0.07, stem: 0.54 },
    aspen:  { h: [10, 15],  r: [1.3, 1.8], lo: .2,  taper: .2, thick: 0.09, stem: 0.38 },
    oak:    { h: [8, 12],   r: [3.3, 4.5], lo: .3,  taper: .1, thick: 0.1, stem: 0.48 },
    rowan:  { h: [4, 6],    r: [1.6, 2.1], lo: .36, taper: .1, thick: 0.09, stem: 0.54 },
    willow: { h: [6, 8],    r: [2.9, 3.7], lo: .16, taper: .15, thick: 0.08, stem: 0.34 },
    apple:  { h: [3.4, 4.6], r: [1.7, 2.3], lo: .34, taper: .1, thick: 0.09, stem: 0.52 },
    sakura: { h: [6, 9],    r: [3, 4.2],   lo: .34, taper: .1, thick: 0.09, stem: 0.52 },
    maple:  { h: [5, 8],    r: [2.2, 3.2], lo: .32, taper: .1, thick: 0.1, stem: 0.5 },
    matsu:  { h: [4.5, 7],  r: [2.2, 3],   lo: .4,  taper: .1, thick: 0.11, stem: 0.9 },
    bamboo: { h: [11, 16],  r: [1, 1.5],   lo: .46, taper: .2, thick: 0.2, stem: 0.6 },
    cedar:  { h: [14, 20],  r: [1.7, 2.5], lo: .22, taper: .8, thick: 0.13, stem: 0.9 },
    ginkgo: { h: [9, 13],   r: [2.2, 3],   lo: .24, taper: .45, thick: 0.09, stem: 0.42 },
    cypress: { h: [7, 11],  r: [3.4, 4.8], lo: .46, taper: .1, thick: 0.1, stem: 0.9 },
    palm:   { h: [9, 15],   r: [2.7, 3.7], lo: .74, taper: .1, thick: 0.05, stem: 0.93 },
    mango:  { h: [6, 10],   r: [3, 4.4],   lo: .22, taper: .1, thick: 0.12, stem: 0.4 },
    snag:   { h: [6, 9],    r: [.5, .7],   lo: .5,  taper: .5, thick: 0, stem: 0.94 },
  };
  // The character of a hole: which trees grow there and what the rough looks like (rough = three greens, deco = what is scattered in it)
  const THEMES = {
    meadow:  { mix: { birch: 4, oak: 2, rowan: 3, aspen: 1 },  rough: ['#4d8f3c', '#5a9d45', '#417f35'], deco: 'flowers' },
    pine:    { mix: { pine: 7, birch: 1, snag: .5 },           rough: ['#5c8a44', '#6d9750', '#4d7a3a'], deco: 'heather' },
    oak:     { mix: { oak: 5, birch: 2, rowan: 1 },            rough: ['#47883a', '#539442', '#3b7633'], deco: 'leaves' },
    links:   { mix: { rowan: 1, birch: .6, snag: .3 },         rough: ['#7f9a4c', '#93a95a', '#6c8a42'], deco: 'fescue', few: .3 },
    spruce:  { mix: { spruce: 8, birch: 1, snag: .4 },         rough: ['#437f39', '#4d8c40', '#387033'], deco: 'moss' },
    marsh:   { mix: { willow: 4, birch: 3, aspen: 1 },         rough: ['#5c9040', '#6f9e4a', '#4b8038'], deco: 'reeds' },
    larch:   { mix: { larch: 6, spruce: 2, birch: 1 },         rough: ['#6b8f42', '#7d9c4c', '#5a8039'], deco: 'leaves' },
    orchard: { mix: { apple: 7, rowan: 1, birch: 1 },          rough: ['#549a40', '#63a84a', '#478a38'], deco: 'flowers' },
    farm:    { mix: { birch: 3, spruce: 3, oak: 1, rowan: 2 }, rough: ['#58983f', '#68a54b', '#4b8938'], deco: 'flowers', sheep: true },
    sakura:  { mix: { sakura: 8, matsu: 1, maple: 1 },         rough: ['#5a9a4a', '#69a955', '#4c8b40'], deco: 'petals', hill: 'sakura' },
    bamboo:  { mix: { bamboo: 14, cedar: 1 },                  rough: ['#55853f', '#64944a', '#467536'], deco: 'moss', hill: 'bamboo', many: 1.7, dense: 1.9 },
    zen:     { mix: { matsu: 5, maple: 2, sakura: 1 },         rough: ['#569447', '#64a252', '#48853c'], deco: 'azalea', hill: 'cedar' },
    momiji:  { mix: { maple: 7, ginkgo: 2, cedar: 1 },         rough: ['#6a9145', '#7a9f50', '#5a813b'], deco: 'leaves', hill: 'maple' },
    tea:     { mix: { sakura: 2, matsu: 2, ginkgo: 1 },        rough: ['#5c9c42', '#6aa94d', '#4f8d39'], deco: 'tea', hill: 'cedar', few: .35 },
    shrine:  { mix: { cedar: 7, maple: 2, sakura: 1 },         rough: ['#4d8541', '#5a934c', '#417537'], deco: 'moss', hill: 'cedar' },
    cypress: { mix: { cypress: 6, pine: 2 },                    rough: ['#6f8f4a', '#7f9b55', '#5f7f40'], deco: 'moss', hill: 'pine', few: .42 },
    dunes:   { mix: { rowan: 1 },                               rough: ['#8a9650', '#9da45c', '#768645'], deco: 'fescue', few: .001 },
    palms:   { mix: { palm: 9, mango: 1 },                      rough: ['#5c9a40', '#6cab4a', '#4c8837'], deco: 'none', hill: 'mango', few: .75 },
    jungle:  { mix: { mango: 5, palm: 5 },                      rough: ['#4a8a38', '#599a42', '#3c782f'], deco: 'none', hill: 'mango', few: 1.15 },
    alm:     { mix: { larch: 2.4, spruce: 6, snag: .3 },          rough: ['#639c45', '#73ab50', '#54893b'], deco: 'flowers', few: .55, cows: true },
    moon:    { mix: { snag: 1 },                                rough: ['#9fa1a7', '#adafb5', '#8f9197'], deco: 'none', few: 0 },
    shore:   { mix: { aspen: 3, willow: 2, birch: 2, spruce: 1 }, rough: ['#4f8f42', '#5d9c4c', '#42803a'], deco: 'reeds' },
  };

  // bend = sideways shift of the middle of the hole, gx = sideways position of the green.
  // Hazards are ellipses [x, z, rx, rz]; a bunker may have its own depth as a fifth number. tilt = slope of the green (x, z).
  // Optional: path = corner points in place of bend, play = length along the hole, fw = half the fairway width,
  // up = [height at tee, height at green, from z, to z], knoll = rock [x, z, rx, rz, height, trees?],
  // rivers = ['X', z, slant, half width] across the hole or ['Z', x, slant, half width] along it, deep = heavy rough,
  // und = waves on the green, drop = metres down behind the green, guard = single trees [x, z, kind],
  // lake = places where the shore comes close: [side, from z, to z, shore x].
  const FJORD = [
    { name: 'Naustet',   theme: 'meadow', par: 4, len: 310, bend: 18,  gx: 6,   gr: 13, amp: 1.3, seed: 1, tilt: [.012, .008],  sand: [[-14, 300, 6, 8], [30, 205, 7, 10], [-7, 198, 6, 9], [24, 250, 5, 6]], water: [[36, 290, 14, 22], [-34, 262, 10, 15]], rivers: [['X', 126, .1, 3.4]], lake: [['L', 90, 215, 48]], guard: [[-16, 160, 'oak'], [34, 172, 'birch']] },
    { name: 'Tjernet',   theme: 'pine',   par: 3, len: 132, bend: 0,   gx: 0,   gr: 13, amp: .8,  seed: 2, tilt: [-.014, .01],  sand: [[18, 136, 5, 8], [-18, 127, 5, 7]], water: [[-4, 83, 30, 15]], lake: [['R', 60, 170, 42]] },
    { name: 'Svingen',   theme: 'oak',    par: 4, len: 340, bend: 52,  gx: -28, gr: 13, amp: 1.6, seed: 3, tilt: [.01, -.008],  sand: [[-8, 322, 6, 6], [2, 190, 8, 11], [39, 196, 5, 8], [36, 222, 5, 7]], water: [[-30, 212, 17, 32], [50, 118, 12, 20]], lake: [['L', 275, 400, 58]], guard: [[-7, 146, 'oak'], [-4, 238, 'oak']] },
    { name: 'Gryta',     theme: 'links',  par: 3, len: 158, bend: 0,   gx: 5,   gr: 14, amp: 1.5, seed: 4, tilt: [.016, .004],  sand: [[-12, 152, 6, 8], [22, 150, 6, 8], [2, 132, 2.8, 2.6, 1.1], [13, 128, 2.6, 2.8, 1.1], [-8, 128, 2.7, 2.7, 1.1]], water: [[-24, 104, 15, 14]], lake: [['R', 90, 210, 46]] },
    { name: 'Langstranda', theme: 'links', par: 5, len: 450, bend: -22, gx: 14, gr: 14, amp: 1.4, seed: 5, tilt: [-.01, .012], sand: [[-4, 440, 6, 8], [-42, 230, 8, 10], [9, 208, 3, 3, 1.1], [-26, 190, 3, 3.2, 1.1], [-22, 350, 6, 7], [17, 366, 3, 3, 1.1], [3, 336, 3, 3, 1.1]], water: [[34, 300, 17, 42]], rivers: [['X', 398, .06, 3]], lake: [['L', 350, 520, 40], ['R', 60, 190, 44]] },
    { name: 'Snarvegen', theme: 'spruce', par: 4, len: 262, bend: -14, gx: 8,   gr: 12, amp: 1.1, seed: 6, tilt: [.008, .016],  sand: [[-9, 252, 6, 9], [22, 240, 6, 6], [2, 205, 7, 5], [-19, 186, 5, 7]], water: [[36, 198, 15, 22]], rivers: [['X', 146, -.14, 4.6]], lake: [['L', 50, 185, 46]], guard: [[17, 168, 'spruce']] },
    { name: 'Holmen',    theme: 'marsh',  par: 3, len: 108, bend: 0,   gx: 0,   gr: 14, amp: .5,  seed: 7, tilt: [-.008, -.01], sand: [[0, 126, 7, 3.4]], water: [[-32, 104, 15, 28], [32, 104, 15, 28], [0, 70, 30, 14], [-26, 34, 9, 13]] },
    { name: 'Lia',       theme: 'larch',  par: 4, len: 355, bend: -50, gx: 26,  gr: 13, amp: 1.8, seed: 8, tilt: [.014, -.01],  sand: [[8, 345, 6, 8], [-2, 215, 8, 10], [-33, 228, 5, 8], [-14, 262, 3, 3, 1.1]], water: [[25, 188, 16, 34], [-46, 150, 11, 18]], rivers: [['X', 300, .12, 2.6]], lake: [['R', 320, 430, 56]], guard: [[6, 160, 'larch']] },
    { name: 'Heimatt',   theme: 'orchard', par: 4, len: 325, bend: 14,  gx: -6,  gr: 15, amp: 1.2, seed: 9, tilt: [-.012, .014], sand: [[14, 318, 6, 9], [20, 192, 6, 8], [-12, 176, 5, 7], [-24, 334, 5, 7]], water: [[-36, 285, 15, 34]], rivers: [['X', 236, .12, 5]], lake: [['R', 60, 210, 46]] },
  ];

  // Voss Golfklubb, from the 58 tees. Par and length of every hole are the club's own scorecard. Holes 4, 5, 8 and 9
  // follow the club's written hole guide. Its guide to 1, 2, 3, 6 and 7 was not to be found, so their shapes are made up.
  // The ponds, the rivers of 2, 6 and 7 and the kinds of trees are added for fun.
  const V = { name: 'Voss GK', land: true, water: [], sand: [] };
  const VOSS = [
    { ...V, theme: 'farm', par: 4, play: 385, len: 383, bend: 26,  gx: 10,  gr: 14, amp: 1.1, seed: 21, tilt: [.008, .012], fw: 18, up: [2, 1], sand: [[-9, 370, 6, 7], [32, 200, 6, 9], [-4, 216, 6, 8], [29, 300, 5, 7]], water: [[-32, 262, 14, 28], [54, 330, 11, 18]], guard: [[-12, 158, 'oak']], houses: true },
    { ...V, theme: 'shore', par: 4, play: 349, len: 346, bend: -34, gx: -14, gr: 13, amp: 1.2, seed: 22, tilt: [.012, .008], lake: [['R', 110, 390, 40]], sand: [[5, 334, 6, 7], [-39, 206, 5, 8], [-6, 188, 5, 7]], water: [[-46, 316, 13, 24]], rivers: [['X', 258, .1, 4]] },
    { ...V, theme: 'spruce', par: 3, play: 112, len: 112, bend: 0,   gx: 0,   gr: 12, amp: .8,  seed: 23, tilt: [-.012, .012], up: [3, 1.5], sand: [[-16, 108, 5, 8], [14, 103, 6, 5], [-4, 94, 3, 2.6, 1.1]], water: [[20, 72, 14, 15]] },
    { ...V, theme: 'farm', par: 5, play: 467, len: 464, bend: 18,  gx: -10, gr: 14, amp: 1.3, seed: 24, tilt: [-.008, .014], und: .13, up: [1, 7, 392, 446], rivers: [['X', 368, .12, 1.9]],
      sand: [[-7, 286, 5, 6], [8, 292, 5, 6], [-1, 304, 6, 5], [14, 310, 5, 6], [-27, 455, 5, 8], [8, 450, 6, 6]], knoll: [[50, 212, 17, 26, 7]], ruin: [-36, 150], water: [[-40, 322, 13, 24], [44, 128, 12, 18]], guard: [[-22, 196, 'oak'], [-24, 240, 'rowan']] },
    { ...V, theme: 'marsh', par: 3, play: 145, len: 145, bend: 0,   gx: 0,   gr: 13, amp: .5,  seed: 25, tilt: [.01, .012], up: [12, 1, 14, 84], rivers: [['X', 114, .08, 1.9]], sand: [[18, 146, 5, 8]], water: [[-30, 112, 16, 13]] },
    { ...V, theme: 'pine', par: 4, play: 320, len: 318, bend: 30,  gx: 16,  gr: 13, amp: 1.4, seed: 26, tilt: [-.01, .014], up: [1, 6, 150, 296], sand: [[0, 306, 6, 7], [32, 312, 5, 8], [3, 198, 5, 8], [37, 184, 5, 8]], water: [[54, 112, 14, 32]], rivers: [['Z', -20, 0, 3]], guard: [[38, 226, 'pine']] },
    { ...V, theme: 'larch', par: 4, play: 272, len: 270, bend: -20, gx: -6,  gr: 12, amp: 1.2, seed: 27, tilt: [.014, .006], up: [6, 1, 20, 150], sand: [[-22, 262, 6, 7], [9, 250, 6, 6], [-10, 196, 7, 7], [-27, 172, 5, 7]], water: [[25, 190, 13, 27], [-44, 222, 11, 18]], rivers: [['X', 112, -.1, 4]] },
    { ...V, theme: 'spruce', par: 4, play: 380, len: 352, path: [[0, 0], [10, 262], [-60, 352]], gx: -60, gr: 17, amp: .8, seed: 28, tilt: [0, .016], fw: 22, up: [6, 1, 30, 200],
      sand: [[-40, 338, 6, 6], [-58, 329, 7, 5], [-38, 358, 5, 7]], knoll: [[-44, 236, 25, 40, 8, true]], deep: [[-88, 350, 9, 24]], water: [[47, 196, 13, 36]] },
    { ...V, theme: 'shore', par: 5, play: 480, len: 478, bend: -16, gx: 4,   gr: 14, amp: .9, seed: 29, tilt: [.01, .012], und: .14, up: [1, 7, 404, 460], rivers: [['X', 328, -.1, 1.9]], drop: 6, lake: [['R', 60, 400, 38]],
      sand: [[-14, 420, 6, 6], [15, 430, 6, 6], [-17, 446, 5, 7], [23, 454, 5, 7], [-14, 470, 5, 8], [22, 476, 5, 8]], deep: [[-46, 130, 16, 80], [-48, 290, 16, 80]], houses: true },
  ];
  // ---------- three famous places, fan-made ----------
  // walls = stone walls [x, z, x, z, height, 'hidden' for the sides of a building], roads = [x, z, x, z, width], coves = [x, z, rx, rz] where the sea bites into the land,
  // end = metres behind the green where the sea begins, rim = height of the land along the edges, crest = height of the hills beyond, cliff = how many metres the drop to the sea takes
  // split = [direction, depth, width] a valley through the green, revet = bunkers faced with stacked turf
  // Pebble Beach: nine of its holes by the sea, lengths from the Gold/White tees of the card. Shapes follow published descriptions; exact positions are estimated
  const PB = { land: true, coast: true, theme: 'cypress', rim: 10, crest: 74, cliff: 7, hill: 'cypress', water: [], sand: [], fw: 16 };
  const PEBBLE = [
    { ...PB, name: 'The 4th', par: 4, len: 280, play: 282, bend: -8, gx: 2, gr: 10, amp: 1, seed: 101, tilt: [.012, .014], up: [9, 13, 70, 250], lake: [['R', -70, 460, 34]], hills: [['C', 60, 230, -.03]], pop: .8, sand: [[-13, 274, 4, 7], [14, 272, 4, 6], [12, 288, 4, 5], [-4, 262, 5, 3], [-23, 168, 5, 8], [-20, 196, 4, 6], [13, 214, 4, 6]], guard: [[-34, 230, 'cypress']] },
    { ...PB, name: 'The 5th', par: 3, len: 123, play: 123, gr: 11, gx: 0, amp: .8, seed: 102, tilt: [-.008, .016], up: [10, 13, 20, 100], lake: [['R', -70, 300, 32]], pop: .6, sand: [[14, 114, 4, 6], [15, 126, 4, 6], [12, 137, 4, 5], [-15, 119, 4, 6]], guard: [[-38, 96, 'cypress'], [-28, 150, 'cypress']] },
    { ...PB, name: 'The 6th', par: 5, len: 424, play: 425, bend: -6, gx: 6, gr: 12, amp: 1.2, seed: 103, tilt: [-.008, .016], fw: 18, up: [17, 8, 10, 130], hills: [['S', 278, 14, 58], ['C', 60, 220, -.03]], lake: [['R', -70, 600, 36]], coves: [[58, 262, 30, 24]], sand: [[-26, 176, 5, 9], [-31, 196, 5, 8], [-24, 214, 5, 7], [-9, 414, 5, 7], [21, 418, 4, 7], [-10, 432, 4, 5], [-12, 344, 5, 7]], guard: [[-30, 330, 'cypress']] },
    { ...PB, land: false, bare: true, rim: 0, houses: false, boats: false, name: 'The 7th', par: 3, len: 90, play: 90, gr: 9, gx: 2, amp: .5, seed: 104, tilt: [.008, .012], up: [19, 7, 4, 50], lake: [['R', -60, 300, 24], ['L', 64, 300, 27]], coves: [[0, 146, 90, 34]], sand: [[-9, 80, 4, 4], [2, 77, 5, 3], [13, 82, 3.4, 5], [14, 94, 3.4, 5], [-10, 93, 3.4, 5], [2, 103, 6, 2.8]] },
    { ...PB, name: 'The 8th', par: 4, len: 344, play: 355, path: [[0, 0], [-16, 214], [22, 344]], gx: 22, gr: 11, amp: 1, seed: 105, tilt: [.006, .024], fw: 18, up: [10, 24, 60, 200], hills: [['S', 296, -11, 50]], lake: [['R', -70, 520, 44]], coves: [[46, 268, 50, 33]], sand: [[7, 334, 4, 6], [10, 350, 4, 6], [34, 356, 4, 5], [22, 329, 6, 3], [36, 340, 3.4, 5]], guard: [[-44, 300, 'cypress']] },
    { ...PB, name: 'The 9th', par: 4, len: 398, play: 399, bend: -10, gx: 6, gr: 11, amp: 1.2, seed: 106, tilt: [-.012, .012], up: [22, 9, 150, 380], hills: [['C', 50, 330, -.065], ['S', 205, 3, 40]], lake: [['R', -70, 560, 33]], sand: [[-9, 388, 5, 7], [-11, 402, 4, 6], [-30, 226, 5, 9], [-27, 248, 5, 8], [18, 386, 3.6, 5]] },
    { ...PB, name: 'The 10th', par: 4, len: 372, play: 373, bend: -8, gx: 8, gr: 11, amp: 1.1, seed: 107, tilt: [-.014, .012], up: [16, 11, 80, 330], hills: [['C', 50, 310, -.075]], lake: [['R', -70, 540, 34]], sand: [[-27, 214, 7, 22], [-6, 364, 5, 7], [-7, 380, 4, 6], [20, 360, 3.6, 5]], guard: [[-38, 290, 'cypress']] },
    { ...PB, name: 'The 17th', par: 3, len: 152, play: 152, gr: 13, gx: 0, amp: .8, seed: 108, tilt: [.006, .008], split: [.7, -.9, 5], up: [11, 8, 20, 110], lake: [['L', 60, 360, 31]], end: 24, sand: [[-8, 134, 10, 4.4], [10, 137, 5, 4], [-15, 162, 4, 5], [2, 170, 6, 3], [17, 156, 3.6, 6]], guard: [[34, 120, 'cypress']] },
    { ...PB, name: 'The 18th', par: 5, len: 484, play: 486, bend: 34, gx: -10, gr: 12, amp: .9, seed: 109, tilt: [.012, .01], fw: 18, up: [8, 7, 60, 300], lake: [['L', 250, 700, 34], ['L', -80, 40, 40]], coves: [[-46, 140, 44, 112]], sand: [[-26, 456, 4, 40], [4, 474, 4, 7], [6, 492, 4, 5], [34, 236, 5, 9], [36, 262, 4, 8], [8, 430, 4, 5]], guard: [[21, 238, 'cypress'], [27, 253, 'cypress'], [14, 450, 'cypress']], walls: [[-31, 410, -31, 510, 1]], props: [['lodge', 34, 520, 1, -.5], ['house', 62, 330, 1, -1.3], ['house', 66, 250, 1.1, -1.6]] },
  ];
  // North Berwick West Links: the holes everyone copies. Mostly the medal tees; the 3rd is shortened a little
  const NB = { land: true, links: true, revet: true, theme: 'dunes', rim: 5, crest: 26, cliff: 13, water: [], sand: [], fw: 18, bare: true };
  const BERWICK = [
    { ...NB, name: 'Point Garry (out)', par: 4, len: 292, play: 293, bend: -8, gx: 8, gr: 16, amp: 1.1, seed: 111, tilt: [-.026, .008], up: [6, 6, 0, 10], hills: [['S', 246, 5.5, 34]], lake: [['R', 120, 460, 38]], roads: [[-90, 150, 60, 138, 2.4]], sand: [[-20, 182, 3, 3.4, 1.3], [17, 208, 3, 3, 1.3]], props: [['clubhouse', -58, 30, 1, .9]] },
    { ...NB, name: 'Sea', par: 4, len: 392, play: 393, bend: -36, gx: 10, gr: 13, amp: 1.5, seed: 112, tilt: [.01, .008], und: .1, up: [11, 5, 12, 90], lake: [['R', -70, 560, 31]], sand: [[-32, 206, 3, 3.4, 1.3], [-6, 238, 3, 3, 1.3], [-10, 378, 3, 3.6, 1.4], [25, 372, 3, 3, 1.3]] },
    { ...NB, name: 'Trap', par: 4, len: 402, play: 402, bend: 10, gx: -4, gr: 15, amp: 1.5, seed: 113, tilt: [.006, .008], und: .22, up: [6, 6, 0, 10], walls: [[-86, 308, -7, 310, 1.05], [1, 310, 86, 306, 1.05]], lake: [['R', -70, 560, 58]], sand: [[-15, 214, 3, 3, 1.3], [22, 232, 3, 3, 1.3], [16, 392, 3, 3.4, 1.4]] },
    { ...NB, name: 'Pit', par: 4, len: 353, play: 354, bend: -12, gx: 4, gr: 10, amp: 1.4, seed: 114, tilt: [.006, .01], pop: -1, up: [8, 6, 20, 160], hills: [['M', -17, 347, 11, 16, 4]], walls: [[-60, 334, 8, 340, 1.05], [8, 340, 60, 331, 1.05]], lake: [['R', -70, 520, 42]], sand: [[-20, 214, 3, 3, 1.3], [-14, 240, 3, 3, 1.3], [12, 226, 3, 3, 1.3]] },
    { ...NB, name: 'Perfection', par: 4, len: 342, play: 343, bend: 18, gx: -6, gr: 13, amp: 1.4, seed: 115, tilt: [.004, -.02], up: [8, 6, 30, 250], hills: [['R', 292, 5, 24]], end: 22, lake: [['L', 200, 520, 46]], sand: [[23, 196, 3, 3.4, 1.4], [-3, 236, 3, 3, 1.4], [15, 206, 3, 3, 1.3]] },
    { ...NB, name: 'Redan', par: 3, len: 173, play: 174, gx: 0, gr: 13, amp: 1, seed: 116, tilt: [.02, -.022], up: [7, 10, 60, 160], hills: [['R', 130, 3.6, 20, .15]], pop: 1.4, lake: [['L', -70, 380, 52]], sand: [[-12, 164, 4, 5.5, 1.9], [13, 158, 3, 3, 1.4], [16, 168, 3, 3, 1.4], [18, 178, 3, 3, 1.4]] },
    { ...NB, name: 'Gate', par: 4, len: 344, play: 345, bend: -8, gx: 2, gr: 17, amp: 1.2, seed: 117, tilt: [0, .004], pop: 1.6, split: [.25, 1.35, 3.6], up: [7, 6, 0, 40], walls: [[-86, 76, 86, 80, 1]], rivers: [['X', 62, .03, 1.3]], sand: [[-18, 220, 3, 3, 1.3], [16, 240, 3, 3, 1.3], [-21, 330, 3, 3.4, 1.4]] },
    { ...NB, name: 'Point Garry (in)', par: 4, len: 388, play: 389, bend: 14, gx: -4, gr: 16, amp: 1.3, seed: 118, tilt: [.018, .008], bowl: .4, up: [7, 6, 20, 120], hills: [['R', 236, 3.6, 24, .5], ['S', 344, 5.5, 34]], lake: [['L', 240, 560, 38]], sand: [[4, 352, 12, 2.8, 1.5], [-14, 196, 3, 3, 1.3], [18, 262, 3, 3, 1.3]] },
    { ...NB, name: 'Home', par: 4, len: 250, play: 251, bend: 0, gx: 0, gr: 16, fw: 30, amp: .9, seed: 119, tilt: [.01, .012], und: .16, up: [13, 6, 6, 60], roads: [[58, -40, 56, 340, 4]], walls: [[52, -30, 50, 250, .9]], props: [['row', 78, 60, 5, -1.571], ['row', 78, 150, 5, -1.571], ['clubhouse', -36, 290, 1.1, .3], ['row', 30, 306, 4, 0]] },
  ];
  // St Andrews, the Old Course: lengths from the green tees of the card
  const SA = { ...NB, rim: 4, crest: 16, fw: 24 };
  const ANDREWS = [
    { ...SA, name: 'Burn', par: 4, len: 316, play: 316, bend: 0, gx: 10, gr: 17, fw: 42, amp: .5, seed: 121, tilt: [.004, .008], rivers: [['X', 292, -.04, 1.5]], roads: [[-110, 118, 110, 118, 5]], end: 160, props: [['clubhouse', -52, -8, 1.4, .8], ['stonebridge', -44, 291, 1, 0], ['hotel', 96, 330, 1, -1.2]] },
    { ...SA, name: 'Dyke', par: 4, len: 336, play: 336, bend: -16, gx: 12, gr: 22, amp: 1.4, seed: 122, tilt: [-.008, .008], und: .13, hills: [['M', 10, 306, 12, 7, -1.3]], sand: [[-28, 196, 3, 3, 1.4], [12, 246, 3.4, 3.4, 1.5], [18, 252, 3, 3, 1.4], [34, 322, 3, 3.6, 1.5], [-10, 330, 3, 3, 1.5]] },
    { ...SA, name: 'Short', par: 3, len: 131, play: 131, gx: 0, gr: 23, amp: 1, seed: 123, tilt: [.004, -.008], und: .12, sand: [[-4, 98, 3.2, 3, 1.5], [4, 101, 3, 3, 1.5]], hills: [['R', 92, 1.8, 16]] },
    { ...SA, name: 'High', par: 3, len: 141, play: 141, gx: 0, gr: 17, amp: 1, seed: 124, tilt: [.004, .034], up: [5, 7, 60, 130], end: 26, sand: [[6, 121, 3.2, 3.4, 1.9], [-19, 136, 4, 5.5, 2], [-7, 116, 3, 3, 1.3]] },
    { ...SA, name: 'Heathery', par: 4, len: 273, play: 273, bend: 4, gx: 0, gr: 15, amp: 1.1, seed: 125, tilt: [0, .004], tier: [3.1416, 1], pop: .5, hills: [['R', 150, 2, 22]], sand: [[2, 168, 3.6, 3, 1.4], [-5, 188, 3, 3, 1.4], [6, 206, 3, 3, 1.4], [-1, 226, 4, 3, 1.5]] },
    { ...SA, name: 'Long', par: 5, len: 450, play: 450, bend: -12, gx: 6, gr: 21, fw: 26, amp: 1.3, seed: 126, tilt: [.006, -.012], pop: 1.4, und: .1, walls: [[38, -30, 40, 330, 1.1]], sand: [[-22, 176, 3, 3, 1.5], [-27, 184, 3, 3, 1.5], [-20, 190, 3, 3, 1.5], [-6, 344, 9, 7, 2.1], [-20, 372, 3, 3, 1.4], [20, 392, 3, 3, 1.4]] },
    { ...SA, name: 'Corner of the Dyke', par: 4, len: 299, play: 299, bend: -6, gx: 2, gr: 18, fw: 22, amp: 1.2, seed: 127, tilt: [-.008, .012], tier: [0, .8], walls: [[36, -30, 38, 330, 1.1]], sand: [[7, 186, 2.8, 2.8, 1.4], [12, 191, 2.8, 2.8, 1.4], [6, 193, 2.8, 2.8, 1.4], [-20, 230, 3, 3, 1.4], [-19, 288, 3, 4, 1.5], [-11, 280, 3, 3, 1.5]] },
    { ...SA, name: 'Road', par: 4, len: 370, play: 381, path: [[0, 0], [4, 205], [36, 370]], gx: 36, gr: 11, fw: 22, amp: .8, seed: 128, tilt: [.006, .008], pop: 1.1, roads: [[66, 336, 40, 398, 4]], walls: [[71, 338, 44, 402, 1.2], [15, 92, 15, 142, 4.2, 1], [15, 142, 40, 142, 4.2, 1], [15, 92, 40, 92, 4.2, 1], [44, 156, 44, 214, 9, 1], [44, 156, 66, 156, 9, 1], [44, 214, 66, 214, 9, 1]], sand: [[23, 362, 3.2, 3.6, 1.8], [-22, 238, 3, 3, 1.4], [-16, 262, 3, 3, 1.4]], props: [['sheds', 27, 117, 1, 0], ['hotel', 56, 185, 1, -1.571]] },
    { ...SA, name: 'Tom Morris', par: 4, len: 316, play: 316, bend: 0, gx: 6, gr: 18, fw: 42, amp: .5, seed: 129, tilt: [.004, .012], hills: [['M', -2, 291, 12, 8, -1.6]], rivers: [['X', 46, .05, 1.5]], roads: [[-110, 196, 110, 196, 5], [48, 190, 46, 350, 5]], props: [['stonebridge', -9, 46, 1, 0], ['row', 66, 236, 6, -1.571], ['row', 66, 322, 5, -1.571], ['row', 26, 360, 5, 0], ['clubhouse', -34, 352, 1.4, .25]] },
  ];
  // Disc golf at the same two places: own holes, invented. guard = trees that block the straight line. gr = the 10 m putting circle, fw = half the gap in the trees.
  const D = { disc: true, gr: 10, fw: 8, amp: 1, tilt: [0, 0], sand: [], water: [], bend: 0, gx: 0 };
  const FJORD_DISC = [
    { ...D, name: 'Naustet',     theme: 'meadow', par: 3, len: 74,  bend: 6,   gx: 4,  seed: 41, guard: [[1, 40, 'oak']], lake: [['L', 20, 120, 24]] },
    { ...D, name: 'Tjernet',     theme: 'pine',   par: 3, len: 62,  seed: 42, fw: 11, water: [[-2, 36, 26, 13]] },
    { ...D, name: 'Svingen',     theme: 'oak',    par: 4, len: 138, path: [[0, 0], [14, 72], [-26, 138]], gx: -26, seed: 43, fw: 9, amp: 1.5, rivers: [['X', 104, .1, 2.6]] },
    { ...D, name: 'Gryta',       theme: 'links',  par: 3, len: 70,  gx: -4, seed: 44, guard: [[-2, 34, 'birch']], up: [9, 0, 8, 58], water: [[18, 62, 9, 14]] },
    { ...D, name: 'Langstranda', theme: 'shore',  par: 4, len: 172, bend: -18, gx: 8, seed: 45, guard: [[-6, 96, 'pine'], [2, 140, 'birch']], fw: 11, rivers: [['X', 122, -.08, 3]], lake: [['R', 20, 230, 27]] },
    { ...D, name: 'Snarvegen',   theme: 'spruce', par: 3, len: 88,  bend: -26, gx: -6, seed: 46, guard: [[-4, 60, 'spruce']], fw: 7, amp: 1.4 },
    { ...D, name: 'Holmen',      theme: 'marsh',  par: 3, len: 56,  seed: 47, fw: 14, amp: .5, water: [[-25, 54, 11, 22], [25, 54, 11, 22], [0, 30, 26, 10]] },
    { ...D, name: 'Lia',         theme: 'larch',  par: 3, len: 98,  bend: 22, gx: 10, seed: 48, guard: [[8, 58, 'larch']], up: [0, 7, 30, 90], fw: 8, amp: 1.6, rivers: [['X', 36, .12, 2.4]] },
    { ...D, name: 'Heimatt',     theme: 'orchard', par: 3, len: 82,  gx: -3, seed: 49, fw: 10, water: [[17, 78, 9, 17]], guard: [[-1, 48, 'apple']], lake: [['L', 40, 150, 30]] },
  ];
  const W = { ...D, name: 'Voss', land: true };
  const VOSS_DISC = [
    { ...W, theme: 'farm',   par: 3, len: 78,  bend: -8, gx: -4, seed: 51, guard: [[-2, 46, 'birch']], up: [2, 1], fw: 10, water: [[20, 60, 8, 13]], houses: true },
    { ...W, theme: 'shore',  par: 3, len: 66,  gx: 2, seed: 52, fw: 8, lake: [['R', 10, 120, 24]] },
    { ...W, theme: 'pine',   par: 3, len: 94,  bend: 26, gx: 8, seed: 53, guard: [[6, 50, 'pine']], fw: 7, amp: 1.4, rivers: [['Z', -11, 0, 2.4]] },
    { ...W, theme: 'oak',    par: 4, len: 164, bend: 14, gx: -10, seed: 54, guard: [[6, 60, 'oak']], up: [1, 7, 118, 154], rivers: [['X', 102, .12, 2.4]], knoll: [[-24, 66, 12, 18, 5, true]], fw: 10, ruin: [30, 44] },
    { ...W, theme: 'spruce', par: 3, len: 90,  seed: 55, up: [14, 1, 8, 62], rivers: [['X', 68, .08, 2.2]], fw: 11, water: [[-22, 66, 12, 9]] },
    { ...W, theme: 'larch',  par: 3, len: 72,  bend: -20, gx: -10, seed: 56, guard: [[-4, 34, 'larch']], up: [0, 6, 20, 64], fw: 7 },
    { ...W, theme: 'marsh',  par: 3, len: 58,  gx: 3, seed: 57, guard: [[2, 30, 'willow']], fw: 9, water: [[-14, 50, 9, 16], [19, 34, 8, 12]] },
    { ...W, theme: 'spruce', par: 4, len: 142, path: [[0, 0], [6, 82], [-36, 142]], gx: -36, seed: 58, up: [5, 1, 14, 80], knoll: [[-32, 70, 16, 24, 7, true]], fw: 9 },
    { ...W, theme: 'shore',  par: 4, len: 176, bend: -10, gx: 5, seed: 59, rivers: [['X', 120, -.1, 3]], up: [1, 6, 132, 166], drop: 5, fw: 12, lake: [['R', 20, 240, 32]], houses: true },
  ];
  // Kawasemi ("kingfisher"), an invented course by a lake below Mount Fuji. props = things to look at: [kind, x, z, size, turn]
  const J = { land: true, jp: true, water: [], sand: [] };
  const JAPAN = [
    { ...J, name: 'Sakura',      theme: 'sakura', par: 4, len: 318, bend: 24,  gx: 8,   gr: 13, amp: 1.1, seed: 61, tilt: [.01, .012],  up: [2, 1], sand: [[-9, 306, 6, 7], [31, 206, 6, 9], [-4, 188, 5, 7]], water: [[-33, 244, 13, 24]], guard: [[-13, 140, 'sakura'], [36, 160, 'sakura']], props: [['lantern', -6, 12], ['lantern', 6, 12], ['tea', 40, 336, 1, -.6]] },
    { ...J, name: 'Taikobashi',  theme: 'zen',    par: 3, len: 138, bend: 0,   gx: 0,   gr: 14, amp: .7,  seed: 62, tilt: [-.012, .012], sand: [[19, 142, 5, 8], [-18, 130, 6, 5]], water: [[0, 88, 33, 17]], props: [['drum', 25, 88, 40], ['lantern', -15, 116], ['lantern', 17, 118]] },
    { ...J, name: 'Takebayashi', theme: 'bamboo', par: 4, len: 332, bend: 58,  gx: 22,  gr: 13, amp: 1.3, seed: 63, tilt: [.012, -.006], fw: 15, sand: [[18, 214, 5, 8], [52, 186, 5, 8], [38, 322, 6, 7]], rivers: [['X', 268, .1, 3]], props: [['lantern', 6, 300], ['torii', 0, 24, .9]] },
    { ...J, name: 'Karesansui',  theme: 'zen',    par: 3, len: 150, bend: 0,   gx: 0,   gr: 14, amp: .9,  seed: 64, tilt: [.012, .012],  up: [5, 1, 20, 110], sand: [[-22, 150, 7, 13], [22, 148, 7, 14], [-3, 127, 12, 4.5], [4, 174, 11, 5]], props: [['tea', -30, 178, 1.1, .5], ['lantern', 14, 128], ['stones', -22, 150], ['stones', 22, 148], ['stones', 4, 174]] },
    { ...J, name: 'Fujimi',      theme: 'sakura', par: 5, len: 456, bend: -20, gx: 10,  gr: 14, amp: 1.3, seed: 65, tilt: [-.01, .012],  fw: 19, sand: [[-1, 444, 6, 7], [-30, 214, 6, 9], [12, 232, 5, 8], [-18, 352, 6, 7], [26, 446, 5, 7]], rivers: [['X', 318, .08, 4.4]], lake: [['R', 40, 270, 40]], guard: [[-32, 150, 'sakura'], [22, 372, 'sakura']], props: [['big', 86, 200, 3.4, -1.2]] },
    { ...J, name: 'Momiji',      theme: 'momiji', par: 4, len: 296, bend: -26, gx: -10, gr: 13, amp: 1.5, seed: 66, tilt: [.01, .016],   up: [1, 8, 120, 272], sand: [[-24, 284, 6, 8], [5, 278, 5, 7], [-32, 190, 5, 8], [4, 202, 5, 7]], rivers: [['Z', 20, 0, 3]], props: [['lantern', -26, 270], ['torii', -44, 230, 1, .8]] },
    { ...J, name: 'Koi',         theme: 'zen',    par: 3, len: 112, bend: 0,   gx: 0,   gr: 14, amp: .5,  seed: 67, tilt: [-.008, -.01], sand: [[1, 130, 7, 3.2]], water: [[-32, 108, 15, 28], [32, 108, 15, 28], [0, 73, 31, 14]], props: [['drum', 33, 104, 36], ['tea', -42, 146, 1, .7], ['lantern', -13, 96], ['lantern', 13, 96]] },
    { ...J, name: 'Chabatake',   theme: 'tea',    par: 4, len: 358, bend: -40, gx: -12, gr: 13, amp: 1.2, seed: 68, tilt: [.012, .008],  up: [13, 1, 10, 120], sand: [[4, 346, 6, 8], [-40, 212, 5, 8], [-6, 226, 5, 8], [-29, 352, 5, 7]], water: [[40, 282, 13, 24]], props: [['tea', 46, 190, 1, -1.2]] },
    { ...J, name: 'Torii',       theme: 'shrine', par: 4, len: 334, bend: 20,  gx: 4,   gr: 15, amp: 1.1, seed: 69, tilt: [-.012, .014], sand: [[-14, 322, 6, 8], [25, 326, 6, 7], [-7, 204, 6, 8], [30, 222, 5, 8]], rivers: [['X', 128, -.1, 3.6]], lake: [['L', 160, 420, 44]], props: [['big', -92, 300, 3.6, 1.2], ['pagoda', 36, 372, 1], ['gates', 32, 236, 9], ['lantern', -12, 306], ['lantern', 20, 306]] },
  ];
  const JD = { ...D, land: true, jp: true };
  const JAPAN_DISC = [
    { ...JD, name: 'Sakura',      theme: 'sakura', par: 3, len: 72,  bend: 8,   gx: 4,  seed: 71, fw: 9, guard: [[2, 40, 'sakura']], props: [['lantern', -4, 7], ['lantern', 4, 7]] },
    { ...JD, name: 'Takebayashi', theme: 'bamboo', par: 3, len: 84,  bend: 16,  gx: 4,  seed: 72, fw: 6.5, props: [['torii', 0, 12, .8]] },
    { ...JD, name: 'Taikobashi',  theme: 'zen',    par: 3, len: 62,  gx: 0,  seed: 73, fw: 11, water: [[0, 34, 24, 12]], props: [['drum', 17, 34, 29], ['lantern', -9, 53]] },
    { ...JD, name: 'Momiji',      theme: 'momiji', par: 4, len: 136, path: [[0, 0], [-12, 72], [26, 136]], gx: 26, seed: 74, fw: 9, amp: 1.4, rivers: [['X', 98, .1, 2.6]], props: [['lantern', 18, 126]] },
    { ...JD, name: 'Sugi',        theme: 'shrine', par: 3, len: 96,  seed: 75, fw: 8, up: [11, 1, 10, 74], guard: [[-1, 52, 'cedar']], props: [['torii', 0, 14, 1]] },
    { ...JD, name: 'Shizuka',     theme: 'bamboo', par: 3, len: 66,  bend: -18, gx: -4, seed: 76, fw: 7, up: [0, 5, 18, 58] },
    { ...JD, name: 'Koi',         theme: 'zen',    par: 3, len: 58,  seed: 77, fw: 14, amp: .5, water: [[-25, 56, 11, 22], [25, 56, 11, 22], [0, 32, 25, 10]], props: [['drum', 25, 54, 27], ['tea', -30, 88, .9, .6]] },
    { ...JD, name: 'Chabatake',   theme: 'tea',    par: 4, len: 158, bend: 22,  gx: -6, seed: 78, fw: 12, up: [10, 1, 8, 70], guard: [[8, 66, 'sakura'], [2, 118, 'matsu']], water: [[-28, 122, 9, 15]] },
    { ...JD, name: 'Torii',       theme: 'shrine', par: 3, len: 88,  bend: -10, gx: 3,  seed: 79, fw: 9, lake: [['L', 30, 170, 30]], guard: [[-3, 50, 'maple']], props: [['big', -74, 86, 3, 1.3], ['pagoda', 30, 122, .9], ['gates', 15, 40, 6]] },
  ];
  const PD = { ...D, land: true, coast: true, theme: 'cypress', rim: 10, crest: 74, cliff: 7, hill: 'cypress', up: [9, 9, 0, 10] };
  const PEBBLE_DISC = [
    { ...PD, name: 'Cypress',      par: 3, len: 76,  bend: 6,   gx: 2,  seed: 131, guard: [[1, 42, 'cypress']], lake: [['R', -70, 220, 28]] },
    { ...PD, name: 'Cove',         par: 3, len: 72,  gx: 4,   seed: 132, fw: 12, lake: [['R', -70, 220, 34]], coves: [[22, 38, 24, 15]] },
    { ...PD, name: 'Cliff walk',   par: 4, len: 150, bend: -12, gx: 4, seed: 133, fw: 11, lake: [['R', -70, 320, 24]], hills: [['C', 20, 130, -.05]], guard: [[-4, 92, 'cypress']] },
    { ...PD, name: 'The point',    par: 3, len: 64,  gx: 0,   seed: 134, fw: 14, up: [17, 7, 3, 40], land: false, bare: true, rim: 0, houses: false, boats: false, lake: [['R', -60, 260, 24], ['L', 40, 260, 24]], coves: [[0, 116, 80, 32]] },
    { ...PD, name: 'Chasm',        par: 4, len: 142, path: [[0, 0], [-12, 74], [16, 142]], gx: 16, seed: 135, fw: 11, lake: [['R', -70, 300, 34]], coves: [[34, 104, 34, 17]], up: [9, 15, 20, 70] },
    { ...PD, name: 'Pines',        par: 3, len: 92,  bend: 16,  gx: 2, seed: 136, fw: 7.5, guard: [[4, 54, 'pine']], up: [9, 14, 20, 84] },
    { ...PD, name: 'Carmel view',  par: 3, len: 98,  bend: -8,  gx: 4, seed: 137, fw: 11, up: [20, 9, 10, 76], lake: [['R', -70, 260, 26]] },
    { ...PD, name: 'Hourglass',    par: 3, len: 66,  gx: 0,   seed: 138, fw: 13, end: 20, lake: [['L', 10, 240, 27]] },
    { ...PD, name: 'The sea wall', par: 4, len: 164, bend: 18,  gx: -4, seed: 139, fw: 12, lake: [['L', 80, 330, 24]], coves: [[-36, 52, 30, 44]], guard: [[7, 84, 'cypress'], [5, 146, 'cypress']], walls: [[-20, 130, -20, 176, 1]] },
  ];
  const LD = { ...D, land: true, links: true, theme: 'dunes', rim: 5, crest: 26, cliff: 13, fw: 13, bare: true, up: [6, 6, 0, 10] };
  const LINKS_DISC = [
    { ...LD, name: 'First tee',  par: 3, len: 78,  bend: 4,  gx: 4,  seed: 141, roads: [[-60, 40, 60, 44, 3]], hills: [['R', 52, 2, 14]] },
    { ...LD, name: 'The beach',  par: 3, len: 88,  bend: -10, gx: 6, seed: 142, lake: [['R', -70, 260, 23]], hills: [['M', -10, 60, 10, 14, 3]] },
    { ...LD, name: 'Over the wall', par: 3, len: 74, gx: 0,   seed: 143, walls: [[-50, 58, 50, 61, 1.1]], pop: -.8 },
    { ...LD, name: 'Dune valley', par: 4, len: 152, bend: 14, gx: -4, seed: 144, hills: [['V', 20, 130, 4], ['S', 96, 3, 30]] },
    { ...LD, name: 'The burn',   par: 3, len: 64,  gx: 0,    seed: 145, rivers: [['X', 50, .05, 1.6]] },
    { ...LD, name: 'Blind',      par: 3, len: 84,  gx: 4,    seed: 146, hills: [['R', 50, 4, 16]] },
    { ...LD, name: 'Table top',  par: 3, len: 70,  gx: -3,   seed: 147, pop: 2, hills: [['M', 8, 40, 9, 9, 2.4]] },
    { ...LD, name: 'The corner', par: 4, len: 144, path: [[0, 0], [-10, 76], [22, 144]], gx: 22, seed: 148, walls: [[16, 40, 16, 84, 2.4], [16, 84, 40, 84, 2.4]] },
    { ...LD, name: 'Homeward',   par: 3, len: 96,  bend: 0,  gx: 0,  seed: 149, up: [12, 5, 6, 50], roads: [[34, -30, 34, 180, 4]], props: [['row', 58, 70, 4, -1.571], ['clubhouse', -30, 130, 1, .3]] },
  ];
  // the same holes the other way round, for the second Scottish course
  const mirror = list => list.map(h => { const q = { ...h, seed: h.seed + 20, bend: -(h.bend || 0), gx: -h.gx }; if (h.path) q.path = h.path.map(([x, z]) => [-x, z]); if (h.lake) q.lake = h.lake.map(([k, ...a]) => [k === 'R' ? 'L' : 'R', ...a]); if (h.walls) q.walls = h.walls.map(([a, b, c, d, ...e]) => [-a, b, -c, d, ...e]); if (h.roads) q.roads = h.roads.map(([a, b, c, d, w]) => [-a, b, -c, d, w]); if (h.props) q.props = h.props.map(([k, x, z, n, t]) => [k, -x, z, n, -t]); if (h.hills) q.hills = h.hills.map(e => e[0] === 'M' ? ['M', -e[1], ...e.slice(2)] : e); return q; }).reverse();
  // The shape of the ground, hole by hole. hills:
  //   ['M', x, z, rx, rz, h]  a mound (or a hollow, if h is negative)      ['R', z, h, w, slant]  a ridge across the hole, w metres to each side
  //   ['S', z, h, run]        a step up or down to a new level, for good   ['C', z0, z1, slope]   a fairway that leans: + is higher on the right
  //   ['V', z0, z1, h]        a valley with sides h metres high (negative: a hogback that falls away on both sides)
  // pop = metres the green stands above its surroundings, tier = [direction, metres] a step on the green (0 = the back is higher),
  // bowl = how much the edge of the green curls up (negative: it falls away), cuts = [from z, to z] breaks in the fairway,
  // pinch = [z, share of the width] narrow or wide places
  const shape = (list, add) => list.map((h, i) => ({ ...h, ...add[i] }));
  const SHAPES = {
    fjord: [
      { hills: [['S', 168, 4.5, 44], ['V', 175, 290, 2.6]], pop: 1, bowl: .3 },
      { up: [6, 1, 14, 62], pop: 1.2, tier: [0, .7] },
      { hills: [['C', 50, 190, -.075], ['R', 262, 4, 30, .1], ['S', 215, 2.5, 40]], bowl: .5, pinch: [[232, .7]] },
      { up: [7, 4, 18, 105], hills: [['M', -23, 172, 17, 18, 4.5], ['M', 28, 170, 17, 18, 4], ['M', 4, 186, 26, 12, 4]], pop: -2, bowl: .5 },
      { hills: [['M', -20, 108, 17, 24, 3.6], ['M', 13, 142, 15, 20, 3], ['S', 178, 3.5, 46], ['V', 215, 372, 3.4], ['R', 322, 2.6, 24, -.1], ['S', 376, -4, 30]], cuts: [[262, 276]], pop: .8, tier: [.6, .6] },
      { up: [2, 9, 172, 240], hills: [['R', 104, 2.6, 26]], pop: 1.4, bowl: -.35 },
      { up: [5, 0, 10, 48], tier: [.5, .55] },
      { up: [7, 10, 120, 330], hills: [['C', 40, 285, .08], ['R', 244, 2, 22]], pop: .8, tier: [0, .75] },
      { up: [15, 1, 40, 215], hills: [['R', 168, 3.4, 26], ['S', 272, 2, 30]], bowl: .45, pinch: [[196, 1.25]] },
    ],
    voss: [
      { hills: [['R', 126, 3, 32], ['V', 220, 345, 2.4], ['S', 172, 2, 40]], pop: .7, tier: [0, .5] },
      { hills: [['C', 50, 235, -.06], ['S', 218, 3.4, 40], ['M', -30, 150, 18, 28, 3]], pop: .6, bowl: -.3 },
      { up: [8, 1.5, 12, 58], hills: [['M', -22, 124, 13, 15, 3]], pop: 1, tier: [1.2, .55] },
      { hills: [['R', 116, 2.4, 32, .1], ['V', 160, 255, 1.8]], tier: [0, .5] },
      { hills: [['M', 24, 164, 16, 16, 2.6]], tier: [-.7, .4] },
      { hills: [['C', 70, 250, .06], ['R', 238, 3, 24]], pop: .7, tier: [.3, .6] },
      { hills: [['V', 60, 100, 2.4], ['R', 160, 2.8, 22, -.12], ['S', 226, 3.6, 26]], pop: .7, bowl: .4, pinch: [[172, .75]] },
      { hills: [['C', 60, 185, .045], ['R', 118, 1.8, 30]], tier: [-.6, .5] },
      { hills: [['R', 176, 2.4, 34], ['V', 215, 312, 2]], pop: .5, tier: [0, .5] },
    ],
    japan: [
      { hills: [['S', 142, 4, 50], ['V', 95, 292, 3.4], ['R', 256, 1.8, 20]], bowl: .5, pop: .4 },
      { up: [7, 1, 8, 58], pop: 1.4, tier: [0, .7] },
      { hills: [['S', 118, 6, 64], ['V', 60, 250, 3], ['S', 240, -4.5, 36]], pop: .8, tier: [-.5, .6], pinch: [[150, .75]] },
      { up: [7, 1, 14, 105], tier: [.9, .6], bowl: -.2 },
      { up: [14, 0, 30, 235], hills: [['C', 110, 240, .04], ['R', 284, 3.4, 26], ['S', 378, 6, 44]], cuts: [[258, 272]], pop: .8, tier: [0, .7] },
      { hills: [['C', 50, 240, -.055], ['R', 172, 2.6, 24, .1]], pop: .9, tier: [.4, .7] },
      { up: [4, 0, 10, 46], bowl: .35 },
      { hills: [['S', 172, 3, 18], ['S', 236, 3, 18], ['V', 110, 300, 2]], pop: .8, tier: [0, .6] },
      { up: [1, 11, 150, 300], hills: [['R', 88, 2.6, 28], ['V', 160, 290, 2.2]], pop: 1, tier: [0, .8], pinch: [[262, .78]] },
    ],
    fjordDisc: [
      { hills: [['S', 48, 2.4, 22]] }, { up: [4, 0, 8, 26] }, { hills: [['R', 52, 2.6, 18], ['C', 74, 128, .09]], pop: 1.4 }, { hills: [['M', -18, 76, 12, 14, 3]] }, { hills: [['S', 70, 2.6, 30], ['C', 20, 110, -.05]] },
      { hills: [['C', 14, 70, .07], ['S', 50, 2.4, 26]] }, { pop: .8 }, { hills: [['C', 40, 90, .07]], pop: .8 }, { hills: [['R', 42, 2.8, 20], ['S', 74, -2.4, 24]] },
    ],
    vossDisc: [
      { hills: [['R', 40, 2.4, 18]] }, { up: [4, 0, 8, 28] }, { hills: [['C', 14, 80, -.1]], pop: 1.4 }, { hills: [['S', 60, 4, 28], ['V', 50, 120, 2]] }, { pop: 1 },
      { hills: [['V', 14, 70, 2.6]] }, { hills: [['C', 14, 60, .08]] }, { hills: [['S', 58, 3, 26], ['S', 118, 3, 26]], pop: 1.2 }, { hills: [['R', 44, 2.6, 18]] },
    ],
    japanDisc: [
      { hills: [['V', 14, 62, 2.4], ['S', 40, 2.4, 22]] }, { hills: [['R', 44, 2.6, 18], ['C', 10, 70, .08]] }, { up: [4, 0, 6, 22], pop: 1.2 }, { hills: [['S', 54, 4, 34], ['C', 60, 130, -.08]], pop: 1.4 }, { hills: [['V', 24, 84, 2.4]] },
      { hills: [['V', 12, 54, 3]], pop: 1 }, { up: [3, 0, 5, 20] }, { hills: [['S', 92, 2.4, 10], ['S', 126, 2.4, 10]] }, { up: [0, 6, 16, 76], pop: 1 },
    ],
  };
  // Palmeoya, an invented tropical island. trop = beaches instead of rocky shores, with shallow water outside.
  // isles = the land is made of these islands only [x, z, rx, rz]; without it the sea lies on the sides named in lake.
  // beach = how wide the sand is, bank = how many metres the ground takes to rise from the water, walks = boardwalks [x, z, x, z]
  const TR = { land: true, trop: true, theme: 'palms', rim: 9, crest: 88, hill: 'mango', water: [], sand: [], up: [-2, -2], fw: 17, houses: false, boats: false }, TI = { ...TR, land: false, boats: true };
  const TROPIC = [
    { ...TR, name: 'Long Beach', par: 4, len: 332, bend: 8, gx: 2, gr: 13, amp: .7, seed: 141, tilt: [.012, .012], beach: 15, bank: 22, lake: [['R', -70, 560, 37]], sand: [[-13, 322, 5, 7], [-18, 196, 5, 8], [-15, 214, 5, 7]], guard: [[27, 150, 'palm'], [28, 214, 'palm'], [-20, 122, 'palm']], props: [['parasols', 27, 60, 1, 0], ['parasols', 28, 262, 1, 0], ['bar', -36, 22, 1, 1.1], ['boards', 30, 96, 1, .3]] },
    { ...TR, name: 'The Cove', par: 3, len: 144, gx: 0, gr: 13, amp: .7, seed: 142, tilt: [-.012, .014], up: [1, -1.6, 10, 40], lake: [['R', -70, 380, 44]], coves: [[34, 74, 72, 39]], bank: 14, sand: [[-17, 142, 5, 8], [6, 164, 7, 3.6]], props: [['canoe', 20, 122, 1, .7], ['parasols', 30, 146, 1, -.3]] },
    { ...TI, name: 'Three Islands', par: 5, len: 474, path: [[0, 0], [26, 236], [-14, 474]], gx: -14, gr: 14, amp: .9, seed: 143, tilt: [.01, .014], fw: 20, isles: [[0, -26, 92, 58], [26, 234, 47, 94], [-14, 478, 42, 44]], bank: 15, sand: [[8, 252, 5, 8], [46, 218, 5, 8], [-32, 472, 4, 7], [2, 482, 4, 6]], guard: [[10, 292, 'palm']], walks: [[34, 28, 44, 146], [8, 314, -4, 440]], props: [['torches', 0, 10, 1, 0], ['parasols', 60, 244, 1, .4]] },
    { ...TR, name: 'Turtle Bay', par: 4, len: 352, path: [[0, 0], [30, 206], [-26, 352]], gx: -26, gr: 13, amp: .9, seed: 144, tilt: [.012, .01], lake: [['L', -70, 560, 58]], coves: [[-46, 178, 58, 92]], bank: 15, sand: [[52, 214, 6, 9], [36, 236, 5, 7], [-9, 344, 5, 7], [-40, 360, 4, 6]], guard: [[24, 262, 'palm']], props: [['turtles', -30, 280, 1, 0], ['canoe', -14, 266, 1, 1.9]] },
    { ...TI, name: 'Little Motu', par: 3, len: 122, gx: 0, gr: 12, amp: .4, seed: 145, tilt: [-.01, .012], isles: [[0, -28, 84, 54], [0, 123, 27, 26]], bank: 8, beach: 6.5, sand: [[-3, 107.5, 5, 2.6, .9]], walks: [[19, 19, 13, 104]], props: [['torches', 0, 10, 1, 0], ['bungalows', 66, 92, 5, 2.2]] },
    { ...TR, name: 'Jungle Stream', theme: 'jungle', par: 4, len: 306, bend: -26, gx: 10, gr: 13, amp: 1.6, seed: 146, tilt: [.01, .014], up: [6, -1.5, 40, 200], rivers: [['X', 214, .1, 3.4]], end: 34, sand: [[-8, 296, 5, 7], [27, 300, 5, 7], [-32, 176, 5, 8]], water: [[24, 252, 11, 14]], guard: [[-4, 140, 'mango']] },
    { ...TI, name: 'Two Ways', par: 4, len: 350, bend: 22, gx: 4, gr: 14, amp: .9, seed: 147, tilt: [-.012, .01], fw: 19, isles: [[2, 58, 58, 116], [12, 318, 50, 100]], bank: 15, sand: [[30, 262, 5, 8], [-13, 344, 5, 7], [22, 352, 4, 7]], walks: [[-10, 160, -8, 232]], props: [['canoe', 34, 118, 1, .8], ['hut', 44, 322, 1, -1.2]] },
    { ...TR, name: 'Lighthouse', par: 3, len: 172, gx: 2, gr: 14, amp: .8, seed: 148, tilt: [.014, .012], up: [15, -1.5, 14, 120], lake: [['R', -70, 420, 31]], sand: [[-14, 166, 5, 8], [14, 160, 4, 6], [2, 190, 7, 3.6]], props: [['lighthouse', -48, 212, 1, 0], ['parasols', 21, 118, 1, 0]] },
    { ...TR, name: 'Home Lagoon', par: 5, len: 486, path: [[0, 0], [-16, 268], [18, 486]], gx: 18, gr: 15, amp: .9, seed: 149, tilt: [-.008, .014], fw: 19, lake: [['L', -70, 760, 50], ['R', 452, 760, 52]], end: 32, coves: [[-58, 372, 74, 17]], bank: 13, sand: [[-38, 236, 5, 9], [6, 250, 6, 8], [0, 478, 5, 7], [35, 474, 5, 7]], guard: [[-32, 160, 'palm'], [2, 330, 'palm']], props: [['bungalows', -92, 250, 7, 1.571], ['parasols', -44, 90, 1, 0], ['bar', 36, 502, 1, -2]] },
  ];
  const TD = { ...D, ...TR, disc: true, fw: 10, bank: 9, beach: 6 }, TDI = { ...TD, land: false, boats: true };
  const TROPIC_DISC = [
    { ...TD, name: 'Long Beach', par: 3, len: 82, bend: 5, gx: 2, seed: 151, lake: [['R', -70, 260, 24]], guard: [[1, 46, 'palm']], props: [['parasols', 16, 34, 1, 0]] },
    { ...TD, name: 'The Cove', par: 3, len: 66, gx: 0, seed: 152, fw: 12, lake: [['R', -70, 240, 32]], coves: [[22, 34, 46, 17]] },
    { ...TDI, name: 'Three Islands', par: 4, len: 156, path: [[0, 0], [14, 78], [-8, 156]], gx: -8, seed: 153, fw: 12, isles: [[0, -18, 60, 40], [14, 80, 32, 30], [-8, 158, 31, 30]], guard: [[8, 92, 'palm']], walks: [[14, 18, 18, 54], [6, 106, 0, 132]] },
    { ...TD, name: 'Palm Grove', theme: 'jungle', par: 3, len: 78, bend: 16, gx: -2, seed: 154, fw: 8, guard: [[3, 44, 'palm']], end: 26 },
    { ...TDI, name: 'Little Motu', par: 3, len: 58, gx: 0, seed: 155, fw: 14, isles: [[0, -18, 60, 38], [0, 59, 23, 21]], bank: 7, beach: 4.5, walks: [[12, 16, 9, 42]], props: [['bungalows', 46, 62, 4, 2.2]] },
    { ...TD, name: 'Turtle Bay', par: 4, len: 142, path: [[0, 0], [14, 78], [-12, 142]], gx: -12, seed: 156, fw: 11, lake: [['L', -70, 320, 32]], coves: [[-26, 74, 32, 34]], guard: [[8, 108, 'palm']], props: [['turtles', -6, 40, 1, 0]] },
    { ...TDI, name: 'Two Ways', par: 3, len: 92, bend: 8, gx: 2, seed: 157, fw: 12, isles: [[0, 0, 44, 42], [3, 91, 32, 33]], guard: [[4, 72, 'palm']] },
    { ...TD, name: 'Lighthouse', par: 3, len: 96, gx: 0, seed: 158, up: [15, -1.5, 8, 74], fw: 12, lake: [['R', -70, 260, 25]], props: [['lighthouse', -34, 122, .9, 0]] },
    { ...TD, name: 'Home Lagoon', par: 4, len: 168, bend: -12, gx: 6, seed: 159, fw: 12, lake: [['L', -70, 400, 34], ['R', 148, 400, 34]], end: 24, guard: [[-6, 100, 'palm'], [2, 142, 'palm']], props: [['bungalows', -66, 86, 6, 1.571]] },
  ];
  // Alpenrose, an invented course high up in the Alps. thin = how much air there is up here: the ball flies further and curves less
  const AL = { land: true, alp: true, thin: .86, theme: 'alm', hill: 'spruce', rim: 24, crest: 120, water: [], sand: [], fw: 17, gr: 13, amp: 1.5, up: [4, 2] };
  const ALPS = [
    { ...AL, name: 'Edelweiss', par: 4, len: 346, bend: 14, gx: -4, seed: 161, tilt: [.012, .014], up: [24, 1, 20, 190], hills: [['R', 246, 2.4, 26]], sand: [[-20, 340, 5, 8], [13, 330, 5, 6], [24, 206, 6, 9]], props: [['chalet', -40, 22, 1, .5], ['chalet', 44, 300, 1, -1.1], ['hay', 32, 120, 1, .4]], pop: .6, tier: [0, .5] },
    { ...AL, name: 'The Chapel', par: 3, len: 152, gx: 2, gr: 12, seed: 162, tilt: [-.012, .014], up: [17, 1, 14, 120], water: [[14, 118, 14, 11]], sand: [[-15, 146, 4, 8], [6, 171, 7, 3.6]], props: [['chapel', -38, 176, 1, .7], ['fence', -24, 60, 7, 1.2]] },
    { ...AL, name: 'Glacier Stream', par: 4, len: 374, path: [[0, 0], [26, 212], [-22, 374]], gx: -22, seed: 163, theme: 'larch', tilt: [.012, .01], up: [10, 3, 20, 200], rivers: [['X', 262, -.12, 3.2]], hills: [['V', 60, 235, 3]], sand: [[44, 206, 6, 9], [-6, 366, 5, 7], [-38, 380, 4, 7]], props: [['hut', -18, 236, 1, 1], ['hay', 58, 250, 1, 0]], pop: 1, bowl: .3 },
    { ...AL, name: 'Gondola', par: 5, len: 498, bend: 20, gx: 6, gr: 14, seed: 164, tilt: [-.01, .014], up: [38, 2, 30, 400], hills: [['S', 250, -5, 30], ['C', 90, 220, -.05], ['R', 380, 2.8, 24]], sand: [[-16, 262, 6, 9], [36, 352, 6, 9], [-10, 490, 5, 7], [24, 500, 5, 7]], props: [['gondola', 62, 30, 460, 0], ['chalet', -46, 420, 1, 1]], tier: [.3, .6] },
    { ...AL, name: 'The Leap', par: 3, len: 178, gx: 0, gr: 13, seed: 165, theme: 'spruce', tilt: [.01, .013], up: [30, 0, 8, 150], hills: [['V', 30, 140, -3]], sand: [[-16, 172, 5, 8], [15, 184, 4, 7]], props: [['lookout', -9, -6, 1, 0], ['cross', 34, 210, 1, 0]], pop: 1.2 },
    { ...AL, name: 'High Pasture', par: 4, len: 322, bend: -18, gx: 6, seed: 166, tilt: [.01, .016], up: [0, 17, 60, 280], hills: [['S', 150, 4, 34], ['R', 226, 2, 22]], sand: [[-24, 176, 6, 9], [-9, 316, 5, 7], [21, 326, 4, 7]], props: [['chalet', 36, 338, 1, -2.2], ['chalet', 58, 318, .85, -1.6], ['fence', -30, 120, 9, 1.4], ['hay', -40, 232, 1, .3]], pop: .8, tier: [0, .7] },
    { ...AL, name: 'Mirror Lake', par: 4, len: 362, path: [[0, 0], [22, 196], [-14, 362]], gx: -14, seed: 167, theme: 'larch', tilt: [.013, .01], up: [12, 1, 10, 170], lake: [['L', 60, 560, 34]], sand: [[40, 200, 6, 9], [5, 356, 5, 7], [-8, 382, 7, 3.6]], props: [['boathouse', 46, 330, 1, -.4]], cliff: 12 },
    { ...AL, name: 'Marmot', par: 3, len: 128, gx: -2, gr: 12, seed: 168, tilt: [-.012, .013], up: [6, 5, 20, 100], water: [[0, 98, 24, 12]], hills: [['M', -34, 120, 14, 18, 6], ['M', 30, 138, 13, 16, 5]], sand: [[-17, 130, 4, 7], [4, 148, 7, 3.4]], knoll: [[-31, 88, 7, 8, 4]], pop: 1.4, tier: [0, .6] },
    { ...AL, name: 'Matterhorn View', par: 5, len: 506, path: [[0, 0], [-24, 262], [14, 506]], gx: 14, gr: 15, seed: 169, tilt: [-.01, .014], up: [34, 2, 40, 330], hills: [['V', 60, 300, 3], ['R', 330, 2.4, 26], ['S', 420, 3, 40]], water: [[-14, 478, 14, 20]], sand: [[-46, 262, 6, 9], [0, 280, 6, 9], [35, 498, 5, 8], [14, 528, 8, 4]], props: [['inn', 40, 548, 1, -2.7], ['alphorn', 27, 470, 1, 0], ['flagpole', 26, 536, 1, 0]], pop: .8, tier: [0, .7] },
  ];
  const AD = { ...D, ...AL, disc: true, gr: 10, fw: 9, theme: 'larch', up: [3, 1], crest: 110, rim: 18 };
  const ALPS_DISC = [
    { ...AD, name: 'Edelweiss', par: 3, len: 84, bend: 6, gx: -2, seed: 171, theme: 'alm', up: [14, 1, 6, 60] },
    { ...AD, name: 'The Chapel', par: 3, len: 72, gx: 2, seed: 172, props: [['chapel', -26, 92, 1, .7]], guard: [[-3, 44, 'larch']] },
    { ...AD, name: 'Larch Alley', par: 3, len: 88, bend: -14, gx: 3, seed: 173, fw: 7.5 },
    { ...AD, name: 'Gondola', par: 4, len: 164, bend: 12, gx: -4, seed: 174, theme: 'alm', up: [26, 1, 10, 130], props: [['gondola', 36, 10, 160, 0]] },
    { ...AD, name: 'The Leap', par: 3, len: 102, gx: 0, seed: 175, theme: 'spruce', up: [22, 0, 5, 80], props: [['lookout', -7, -4, 1, 0]] },
    { ...AD, name: 'Glacier Stream', par: 3, len: 76, gx: -2, seed: 176, rivers: [['X', 52, .1, 2.6]] },
    { ...AD, name: 'High Pasture', par: 4, len: 146, path: [[0, 0], [16, 82], [-10, 146]], gx: -10, seed: 177, theme: 'alm', up: [0, 11, 24, 120], props: [['chalet', 26, 128, 1, -1.8]] },
    { ...AD, name: 'Mirror Lake', par: 3, len: 90, bend: 8, gx: 0, seed: 178, lake: [['L', 10, 260, 20]], cliff: 9, guard: [[4, 58, 'larch']] },
    { ...AD, name: 'Matterhorn View', par: 4, len: 172, bend: -14, gx: 5, seed: 179, up: [22, 1, 14, 130], props: [['inn', 30, 200, 1, -2.7], ['alphorn', 18, 150, 1, 0]] },
  ];
  // Luna Links, an invented course on the Moon. No air: nothing curves and nothing slows the ball, and a third of the weight (the real Moon has a sixth) keeps it up for long.
  // craters = big ones [x, z, radius, depth]; small ones come by themselves
  const MN = { land: true, moon: true, thin: 0, grav: .3, bare: true, theme: 'moon', rim: 9, crest: 74, water: [], sand: [], fw: 18, gr: 14, amp: 1.1, up: [2, 1] };
  const MOON = [
    { ...MN, name: 'One Small Step', par: 4, len: 334, bend: 10, gx: 2, seed: 181, tilt: [.012, .012], sand: [[-19, 326, 7, 7], [22, 338, 6, 6], [24, 192, 9, 9], [-24, 150, 7, 7]], craters: [[-58, 96, 22, 5], [62, 250, 26, 6]], props: [['lander', -34, 30, 1, .6], ['astroflag', -26, 22, 1, 0], ['rover', 31, 58, 1, 2.2]], up: [7, 1, 20, 160] },
    { ...MN, name: 'Eagle', par: 3, len: 148, gx: 0, seed: 182, tilt: [-.012, .013], sand: [[-19, 142, 7, 7], [17, 156, 6, 6], [3, 121, 7, 6]], craters: [[42, 84, 24, 6]], props: [['lander', 33, 176, 1.2, -.6], ['astroflag', 24, 182, 1, 0]], up: [9, 1, 14, 110] },
    { ...MN, name: 'Long Shadow', par: 4, len: 366, path: [[0, 0], [28, 206], [-18, 366]], gx: -18, seed: 183, tilt: [.012, .01], hills: [['R', 120, 4, 34], ['V', 200, 330, 3]], sand: [[46, 210, 9, 9], [8, 222, 7, 7], [0, 358, 6, 6], [-38, 372, 6, 6]], craters: [[-44, 210, 30, 8]], props: [['solar', -52, 130, 4, .3], ['mast', 58, 300, 1, 0]] },
    { ...MN, name: 'Giant Leap', par: 5, len: 502, bend: -16, gx: 6, gr: 15, seed: 184, tilt: [-.01, .013], cuts: [[262, 296]], hills: [['S', 250, -7, 26], ['R', 279, -7, 20], ['S', 330, 5, 40], ['R', 420, 3, 24]], sand: [[14, 240, 8, 8], [-32, 330, 9, 9], [-13, 494, 6, 6], [27, 500, 7, 7]], craters: [[60, 380, 28, 7]], props: [['rocket', -64, 440, 1, 0], ['rover', 24, 306, 1, .5]], up: [6, 1, 20, 90] },
    { ...MN, name: 'Crater Green', par: 3, len: 168, gx: 0, gr: 14, seed: 185, tilt: [.006, .008], sand: [[-20, 170, 6, 6]], craters: [[0, 168, 44, 7], [-52, 70, 18, 4]], up: [8, 7, 20, 100], props: [['dish', 50, 128, 1, -.6]] },
    { ...MN, name: 'Rover Road', par: 4, len: 312, bend: 24, gx: -6, seed: 186, tilt: [.012, .013], roads: [[-60, 128, 70, 176, 3.4]], hills: [['C', 60, 260, .05]], sand: [[-14, 196, 8, 8], [-22, 304, 6, 6], [11, 318, 6, 6]], craters: [[-52, 230, 24, 6]], props: [['rover', 36, 160, 1, 1.2], ['dome', 62, 214, 1, 0], ['dome', 44, 236, .7, 0], ['tunnel', 53.7, 224.2, 29.5, 2.256]] },
    { ...MN, name: 'The Far Side', par: 4, len: 352, path: [[0, 0], [-26, 200], [20, 352]], gx: 20, seed: 187, tilt: [-.013, .012], hills: [['R', 184, 5, 26], ['S', 250, 4, 40]], sand: [[-46, 206, 8, 8], [-8, 226, 7, 7], [2, 344, 6, 6], [39, 354, 6, 6]], craters: [[52, 180, 32, 8]], props: [['dish', -56, 290, 1.2, .8], ['solar', 58, 86, 5, -.4]] },
    { ...MN, name: 'Earthrise', par: 3, len: 124, gx: 0, gr: 12, seed: 188, tilt: [-.01, .013], sand: [[0, 100, 9, 6.5], [-17, 126, 5, 5], [17, 122, 5, 5]], craters: [[-44, 100, 20, 5]], up: [15, 2, 10, 100], props: [['astroflag', -6, -5, 1, 0]] },
    { ...MN, name: 'Base Camp', par: 5, len: 488, path: [[0, 0], [24, 256], [-12, 488]], gx: -12, gr: 15, seed: 189, tilt: [.009, .014], hills: [['V', 90, 280, 3], ['R', 344, 3.4, 26]], sand: [[44, 262, 9, 9], [2, 280, 8, 8], [-32, 480, 7, 7], [9, 492, 6, 6]], craters: [[-58, 330, 28, 7]], up: [10, 1, 30, 220], props: [['dome', -46, 530, 1.25, 0], ['dome', -14, 544, 1, 0], ['dome', 14, 536, .8, 0], ['tunnel', -29.2, 537.3, 32.5, .412], ['tunnel', .4, 539.9, 30, -.278], ['rocket', 62, 520, 1, 0], ['lander', 46, 420, .9, 1]] },
  ];
  const MD = { ...D, ...MN, disc: true, grav: 1, thin: 1, gr: 10, fw: 11 };
  const MOON_DISC = [
    { ...MD, name: 'One Small Step', par: 3, len: 82, bend: 6, gx: 0, seed: 191, craters: [[-26, 50, 14, 4]], props: [['lander', 14, 58, 1, .6], ['astroflag', -9, 90, 1, 0]] },
    { ...MD, name: 'Eagle', par: 3, len: 68, gx: 0, seed: 192, props: [['lander', 0, 34, .8, .4]], craters: [[24, 40, 12, 3]] },
    { ...MD, name: 'Crater Green', par: 3, len: 90, gx: 0, seed: 193, craters: [[0, 90, 26, 5]], up: [6, 5, 10, 60], props: [['dish', 26, 72, .8, -.6]] },
    { ...MD, name: 'Giant Leap', par: 4, len: 160, bend: -10, gx: 4, seed: 194, hills: [['R', 96, -6, 18]], cuts: [[86, 106]], props: [['rocket', -30, 124, .8, 0]] },
    { ...MD, name: 'Between the Domes', par: 3, len: 78, gx: 0, seed: 195, props: [['dome', -11, 42, .8, 0], ['dome', 12, 50, .9, 0]] },
    { ...MD, name: 'Solar Field', par: 3, len: 86, bend: 16, gx: -2, seed: 196, props: [['solar', -14, 46, 3, .3], ['mast', 5, 60, .7, 0]] },
    { ...MD, name: 'Long Shadow', par: 4, len: 148, path: [[0, 0], [16, 78], [-10, 148]], gx: -10, seed: 197, hills: [['R', 60, 3, 18]], craters: [[-24, 80, 18, 5]], props: [['rover', 4, 112, 1, .4]] },
    { ...MD, name: 'Earthrise', par: 3, len: 96, gx: 2, seed: 198, up: [14, 1, 8, 76], craters: [[-26, 60, 13, 4]], props: [['astroflag', -5, -3, 1, 0]] },
    { ...MD, name: 'Base Camp', par: 4, len: 166, bend: 12, gx: -4, seed: 199, props: [['dome', -26, 176, 1, 0], ['dome', 8, 186, .8, 0], ['lander', 10, 104, .8, .8]], craters: [[-30, 96, 15, 4]] },
  ];
  // pin = the holes used for nearest the pin, tour = the hole behind the menu
  const COURSES = [
    { name: 'Stuegolf fjord', look: 0, golf: { holes: shape(FJORD, SHAPES.fjord), pin: [1, 3, 6, 1, 3], tour: 4 }, disc: { holes: shape(FJORD_DISC, SHAPES.fjordDisc), pin: [1, 6, 3, 1, 6], tour: 1 } },
    { name: 'Voss GK', look: 1, golf: { holes: shape(VOSS, SHAPES.voss), pin: [2, 4, 2, 4, 2], tour: 8 }, disc: { holes: shape(VOSS_DISC, SHAPES.vossDisc), pin: [1, 4, 6, 1, 4], tour: 1 } },
    { name: 'Kawasemi, Japan', look: 2, golf: { holes: shape(JAPAN, SHAPES.japan), pin: [1, 3, 6, 1, 3], tour: 8 }, disc: { holes: shape(JAPAN_DISC, SHAPES.japanDisc), pin: [2, 6, 0, 2, 6], tour: 6 } },
    { name: 'Pebble Beach, USA', look: 3, golf: { holes: PEBBLE, pin: [1, 3, 7, 1, 3], tour: 3 }, disc: { holes: PEBBLE_DISC, pin: [1, 3, 7, 1, 3], tour: 3 } },
    { name: 'North Berwick, Scotland', look: 4, golf: { holes: BERWICK, pin: [5, 5, 5, 5, 5], tour: 5 }, disc: { holes: LINKS_DISC, pin: [2, 4, 6, 2, 4], tour: 1 } },
    { name: 'St Andrews, Scotland', look: 5, golf: { holes: ANDREWS, pin: [2, 3, 2, 3, 2], tour: 8 }, disc: { holes: mirror(LINKS_DISC), pin: [2, 4, 6, 2, 4], tour: 0 } },
    { name: 'Palmeøya, tropical island', look: 6, golf: { holes: TROPIC, pin: [1, 4, 7, 4, 1], tour: 2 }, disc: { holes: TROPIC_DISC, pin: [1, 4, 7, 1, 4], tour: 2 } },
    { name: 'Alpenrose, the Alps', look: 7, golf: { holes: ALPS, pin: [1, 4, 7, 1, 4], tour: 8 }, disc: { holes: ALPS_DISC, pin: [1, 4, 5, 1, 4], tour: 8 } },
    { name: 'Luna Links, the Moon', look: 8, golf: { holes: MOON, pin: [1, 4, 7, 1, 4], tour: 8 }, disc: { holes: MOON_DISC, pin: [1, 4, 5, 1, 4], tour: 0 } },
  ];

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rng = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  // distance from a point to the line between two others
  const toLine = (x, z, a, b, c, d) => { const t = clamp(((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2), 0, 1); return Math.hypot(x - a - t * (c - a), z - b - t * (d - b)); };
  const ell = (e, x, z) => Math.hypot((x - e[0]) / e[2], (z - e[1]) / e[3]);
  // Bunkers and ponds are ellipses with an uneven outline: wob = how far out the edge is in direction a
  const wob = (e, a) => 1 + .1 * Math.sin(3 * a + e[0]) + .07 * Math.sin(5 * a + e[1]);
  const blob = (e, x, z) => { const k = ell(e, x, z); return k > 1.9 ? k : k / wob(e, Math.atan2((z - e[1]) / e[3], (x - e[0]) / e[2])); };
  const depth = e => e[4] || Math.min(1.75, .17 * Math.min(e[2], e[3]) + .35);
  // Trees: the trunk stops a ball or disc, the leaves let it through but take speed from it. x0, z0 = where it was a moment ago, fat = its size, k = how much leaves brake it
  function trees(H, b, x0, z0, dt, fat = .06, k = 1) {
    const mx = b.x - x0, mz = b.z - z0, mm = mx * mx + mz * mz;
    for (const t of H.trees) {
      if (Math.abs(t.x - b.x) > 5 || Math.abs(t.z - b.z) > 5 || b.hit === t || b.skip.includes(t)) continue;
      const S = SPECIES[t.kind], f = (b.y - t.y) / t.h; if (f >= 1 || f < -.05) continue;
      const u = mm ? clamp(((t.x - x0) * mx + (t.z - z0) * mz) / mm, 0, 1) : 0, trunk = Math.max(.2, t.r * .085) * (1 - .6 * Math.max(0, f)) + fat;
      if (f < S.stem && Math.hypot(x0 + mx * u - t.x, z0 + mz * u - t.z) < trunk) { b.x = x0; b.z = z0; b.hit = t; b.vx *= -.12; b.vz *= -.12; b.vy = Math.min(b.vy, 0) * .3; b.ev.push('tree'); return; }
      if (b.mode === 'air' && f > S.lo && S.thick && Math.hypot(t.x - b.x, t.z - b.z) < t.r * (1 - S.taper * f)) { const q = Math.exp(-S.thick * k * Math.hypot(b.vx, b.vy, b.vz) * dt); b.vx *= q; b.vy *= q; b.vz *= q; if (b.leaf !== t) { b.leaf = t; b.ev.push('leaves'); } }
    }
  }
  // Buildings, lanterns and big stones: hard boxes [half width, half depth, height, middle x, middle z]
  const SOLID = { lantern: [[.35, .35, 2]], tea: [[3.8, 2.6, 5.4]], pagoda: [[3.6, 3.6, 21]], house: [[8, 5.5, 9]], lodge: [[17, 6.5, 9], [7, 9, 9, 18, 2]], clubhouse: [[10, 6.5, 10], [4.5, 8, 12, -9, 1]], hotel: [[13, 7.5, 15, -14, 0], [15, 7.5, 18, 14, 0]], sheds: [[12.3, 25.4, 8]], lighthouse: [[2.8, 2.8, 21]], hut: [[2.3, 2.2, 4.4, 0, -.5]], bar: [[2.6, 1.7, 1.2]], chalet: [[5.4, 4.6, 7.4]], inn: [[9.4, 6, 12]], chapel: [[3.4, 6, 8, 0, -2], [2.1, 2.1, 19, 0, 5.4]], boathouse: [[3, 4, 5.4]], hay: [[1.3, .9, 2.4]], dome: [[5, 5, 4.6], [3.4, 6.2, 3], [6.2, 3.4, 3]], lander: [[2.1, 2.1, 5.2]], rover: [[1.1, 1.7, 1.3]], rocket: [[2.4, 2.4, 22]], dish: [[1.4, 1.4, 5]], mast: [[.5, .5, 14]] };
  function solids(H) {
    const out = []; for (const [kind, x, z, k = 1, turn = 0] of H.props || []) {
      if (H.walls.some(w => w[5]) && ['sheds', 'hotel'].includes(kind)) continue; // these already have walls of their own
      if (kind === 'stones') { const e = H.sand.find(e => e[0] === x && e[1] === z); for (const [a, b, s, h] of [[-.25, .2, 1.5, 1.5], [.2, .42, 1, .9], [.05, -.3, .8, .55]]) out.push({ x: x + a * e[2], z: z + b * e[3], w: s * .65, d: s * .6, top: H.h(x + a * e[2], z + b * e[3]) + h * 1.4, c: 1, s: 0 }); continue; }
      const c = Math.cos(turn), s = Math.sin(turn); for (const [w, d, h, mx = 0, mz = 0] of kind === 'row' ? [[k * 7.3, 5.5, 13]] : SOLID[kind] || []) { const q = kind === 'row' ? 1 : k; out.push({ x: x + (mx * c + mz * s) * q, z: z - (mz * c - mx * s) * q, w: w * q, d: d * q, top: H.h(x, z) + h * q, c, s }); }
    } return out;
  }
  function bump(H, b, x0, z0) {
    for (const o of H.solid) {
      const at = (x, z) => [(x - o.x) * o.c + (z - o.z) * o.s, (x - o.x) * o.s - (z - o.z) * o.c], [p, q] = at(b.x, b.z); if (Math.abs(p) > o.w || Math.abs(q) > o.d || b.y > o.top) continue;
      const [p0, q0] = at(x0, z0), sideP = Math.abs(p0) > o.w, sideQ = Math.abs(q0) > o.d; let vp = b.vx * o.c + b.vz * o.s, vq = b.vx * o.s - b.vz * o.c;
      if (sideP || sideQ) { b.x = x0; b.z = z0; vp *= sideP ? -.35 : .6; vq *= sideQ ? -.35 : .6; b.vy *= .6; }
      else { // on the roof: on in the same direction, or off to the nearest side
        b.y = o.top; b.vy = Math.abs(b.vy) * .35; const v = Math.max(Math.abs(vp), Math.abs(vq)), alongP = v > 1 ? Math.abs(vp) === v : o.w - Math.abs(p) < o.d - Math.abs(q);
        if (alongP) { vp = Math.sign(v > 1 ? vp : p || 1) * Math.max(3, v * .7); vq *= .5; } else { vq = Math.sign(v > 1 ? vq : q || 1) * Math.max(3, v * .7); vp *= .5; }
      }
      b.vx = vp * o.c + vq * o.s; b.vz = vp * o.s - vq * o.c; b.tilt = 0; b.wall = true; b.ev.push('wall'); return;
    }
  }

  // Trees whose crown you stand under: you reach out past them, so they cannot stop your own shot
  const under = (H, p) => H.trees.filter(t => Math.hypot(t.x - p.x, t.z - p.z) < t.r + .4);

  // Turn a course entry into something playable
  function build(i, course = 0, sport = 'golf') {
    const s = COURSES[course][sport].holes[i], H = { theme: 'meadow', knoll: [], deep: [], fw: 17, up: [0, 0], hills: [], pinch: [], cuts: [], walls: [], roads: [], coves: [], ...s, look: COURSES[course].look, i, course, cup: null, line: [], trees: [] }, L = s.len;
    for (let k = 0; k <= 40; k++) {
      const t = k / 40, u = 1 - t;
      if (s.path) { // two straights with a rounded corner
        const [a, c, e] = s.path, z = e[1] * t, on = (p, n) => p[0] + (n[0] - p[0]) * (z - p[1]) / (n[1] - p[1]), w = smooth(c[1] - 22, c[1] + 22, z);
        H.line.push([on(a, c) * (1 - w) + on(c, e) * w, z]);
      } else H.line.push([2 * u * t * (s.bend || 0) + t * t * s.gx, 2 * u * t * L * .5 + t * t * L]);
    }
    H.mid = z => { const n = H.line.length - 1; let k = clamp(Math.floor(z / L * n), 0, n - 1); while (k > 0 && H.line[k][1] > z) k--; while (k < n - 1 && H.line[k + 1][1] < z) k++; const a = H.line[k], b = H.line[k + 1]; return a[0] + (b[0] - a[0]) * clamp((z - a[1]) / (b[1] - a[1] || 1), 0, 1); }; // where the middle of the fairway is
    // half the width of the fairway: it breathes in and out along the hole
    H.fwAt = z => s.disc ? H.fw : H.fw * H.pinch.reduce((w, [at, k]) => w * (1 + (k - 1) * (1 - smooth(8, 34, Math.abs(z - at)))), 1 + .13 * Math.sin(z * .023 + s.seed) + .08 * Math.sin(z * .051 + s.seed * 2.3));
    H.cut = (x, z) => H.cuts.some(([a, b]) => { const w = z + 2.4 * Math.sin(x * .21 + s.seed) + 1.1 * Math.sin(x * .53); return w > a && w < b; });
    H.off = (x, z) => { let d = 1e9; for (const p of H.line) d = Math.min(d, Math.hypot(x - p[0], z - p[1])); return d; };
    const r = rng(s.seed * 7919);
    H.cup = s.disc ? { x: s.gx, z: L } : { x: s.gx + (r() - .5) * s.gr * .8, z: L + (r() - .5) * s.gr * .8 };
    const [t0, g0, z0 = L * .3, z1 = L * .9] = H.up, steps = H.hills.filter(e => e[0] === 'S'), base = z => { let h = t0 + (g0 - t0) * smooth(z0, z1, z); for (const [, at, d, run] of steps) h += d * smooth(at - run / 2, at + run / 2, z); return h; };
    // Rivers: a gently winding centre line, across the hole (u = x) or along it (u = z). dep = how deep the bed is
    H.rivers = (s.rivers || []).map(([ax, p, sl, w], n) => { const f = ax === 'X' ? .055 : .042, am = 2.6 + w * .5, ph = s.seed + n * 2; return { ax, w, dep: .6 + w * .08, at: u => p + sl * u + am * Math.sin(u * f + ph) - am * Math.sin(ph) * (ax === 'Z' ? 1 : 0), k: u => Math.sqrt(1 + (sl + am * f * Math.cos(u * f + ph)) ** 2) }; });
    const off = (v, x, z) => v.ax === 'X' ? Math.abs(z - v.at(x)) / v.k(x) : Math.abs(x - v.at(z)) / v.k(z);
    H.river = (x, z) => { let d = 1e3; for (const v of H.rivers) d = Math.min(d, off(v, x, z) - v.w); return d; }; // metres from the nearest bank, negative in the river
    // Where the shore runs on each side (k = 1 right, -1 left); 1e3 where that side is land
    const lakes = k => (s.lake || []).filter(l => l[0] === (k > 0 ? 'R' : 'L'));
    H.shore = (k, z) => { const ls = lakes(k); if (s.land && !ls.length) return 1e3; let x = 86; for (const [, a, b, w] of ls) x -= Math.max(0, x - w) * smooth(a - 45, a, z) * (1 - smooth(b, b + 45, z)); return x; };
    // Tropical: metres inland from the water's edge, negative out in the sea
    const beach = (x, z) => (s.beach ?? 11) + 1.8 * Math.sin(z * .083 + x * .06 + s.seed) + 1.1 * Math.sin(z * .19 - x * .13), bank = s.bank ?? 18;
    if (s.trop) H.inland = (x, z) => {
      let d = 1e3; const u = 1.7 * Math.sin(z * .061 + s.seed) + 1.1 * Math.sin(x * .09 + z * .13);
      if (s.isles) { d = -1e3; for (const [a, b, p, q] of s.isles) { const k = Math.hypot((x - a) / p, (z - b) / q), t = Math.atan2((z - b) / q, (x - a) / p); d = Math.max(d, (1 + .045 * Math.sin(3 * t + a + s.seed) + .03 * Math.sin(5 * t + b) - k) * Math.min(p, q)); } d = Math.min(d, 119 - Math.abs(x)); }
      else { for (const k of [1, -1]) if (lakes(k).length) d = Math.min(d, H.shore(k, z) - k * x); if (s.end) d = Math.min(d, L + s.gr + s.end - z); }
      for (const c of H.coves) d = Math.min(d, (ell(c, x, z) - 1) * Math.min(c[2], c[3])); return s.isles ? Math.min(d + u, z + 43, L + 91 - z) : d + u;
    };
    H.beach = (x, z) => s.trop && H.inland(x, z) < beach(x, z);
    // how far out of the course a point is, 0..1: into water, and up the wooded hillside
    H.edge = (x, z) => {
      const ends = Math.max(smooth(-24, -42, z), smooth(L + 48, L + 86, z)), k = x > 0 ? 1 : -1, ax = Math.abs(x), e = H.shore(k, z), wet = Math.max(e < 1e3 ? smooth(e, e + (s.cliff || (s.land ? 18 : 26)), ax) : 0, s.end ? smooth(L + s.gr + s.end, L + s.gr + s.end + (s.cliff || 18), z) : 0, ...H.coves.map(c => 1 - smooth(1 - (s.cliff || 12) / Math.min(c[2], c[3]), 1, ell(c, x, z))));
      if (s.trop) return [1 - smooth(1, beach(x, z) * .55, H.inland(x, z)), s.land && e >= 1e3 ? smooth(86, 112, ax) : 0];
      if (!s.land) return [Math.max(ends, wet), 0];
      return [wet, Math.max(ends, e < 1e3 ? 0 : s.path && !s.disc ? k < 0 ? smooth(100, 122, ax) : smooth(80, 112, ax) : smooth(86, 112, ax))];
    };
    // Small humps everywhere, bigger ones among the dunes; then the hills made for this hole
    const q = rng(s.seed * 4001 + 7), dune = H.theme === 'links' ? 1.7 : H.theme === 'dunes' ? 1.9 : H.theme === 'marsh' ? .6 : 1, humps = [...Array(Math.round(L / (s.disc ? 11 : 13)))].map(() => { const z = 24 + q() * (L + 20), k = 6 + q() * 9, side = q() < .5 ? -1 : 1; return [H.mid(z) + side * (H.fw * (.55 + q() * 1.5)), z, k, k * (.8 + q() * .7), (.35 + q() * .85) * dune * (s.disc ? .8 : 1) * (q() < .22 ? -.7 : 1)]; });
    for (const e of H.hills) if (e[0] === 'M') humps.push(e.slice(1));
    const long = H.hills.filter(e => 'RCV'.includes(e[0]));
    // Craters: a bowl with a raised rim. Those named for the hole, and small ones scattered in the dust
    H.craters = (s.craters || []).slice(); if (s.moon) for (let n = 0; n < 900 && H.craters.length < 10 + L / 9; n++) { const k = 1.6 + q() * q() * 9, x = (q() - .5) * 200, z = -30 + q() * (L + 90), o = H.off(x, z); if (o < H.fw * 1.25 + k * 1.5 || Math.hypot(x, z) < 14 + k || Math.hypot(x - s.gx, z - L) < s.gr + 8 + k * 1.5 || H.craters.some(e => Math.hypot(e[0] - x, e[1] - z) < e[2] * 1.35 + k * 1.3) || s.sand.some(e => Math.hypot(e[0] - x, e[1] - z) < e[2] * 1.6 + k * 1.4) || H.roads.some(w => toLine(x, z, ...w) < k * 1.5 + 3) || (s.props || []).some(p => Math.hypot(p[1] - x, p[2] - z) < 11 + k)) continue; H.craters.push([x, z, k, k * (.2 + q() * .08)]); }
    const relief = (x, z) => {
      let h = 0; for (const e of humps) { const a = Math.abs(x - e[0]); if (a < e[2] && Math.abs(z - e[1]) < e[3]) { const k = ell(e, x, z); if (k < 1) h += e[4] * (1 - smooth(0, 1, k)); } }
      for (const [t, a, b, c, d = 0] of long) {
        if (t === 'R') h += b * (1 - smooth(0, 1, Math.abs(z - a - d * x) / c));
        else { const w = smooth(a - 14, a + 22, z) * (1 - smooth(b - 22, b + 14, z)); if (w > 0) { const o = x - H.mid(z); h += w * (t === 'C' ? c * 34 * Math.tanh(o / 34) : c * Math.min(1, (o / (H.fw * 1.5)) ** 2)); } }
      }
      for (const [a, b, k, d] of H.craters) { const x1 = Math.abs(x - a); if (x1 > k * 1.7 || Math.abs(z - b) > k * 1.7) continue; const u = Math.hypot(x - a, z - b) / k; h += u < 1 ? d * (.26 - 1.26 * (1 - u * u) ** 1.3) : d * .26 * (1 - smooth(1, 1.7, u)); }
      if (h) { for (const e of s.water) { const k = ell(e, x, z); if (k < 2.1) h *= smooth(1.25, 2.1, k); } if (H.rivers.length) h *= smooth(1, 15, H.river(x, z)); } // calm by the water
      return h;
    };
    // patches of high grass in the rough, clear of the fairway, sand and water
    if (!s.disc) { H.deep = [...H.deep]; for (let n = 0, m = 2 + Math.round(L / 110); n < 60 && m; n++) { const rx = 4 + q() * 4.5, rz = 5 + q() * 9, z = 30 + q() * (L - 24), x = H.mid(z) + (q() < .5 ? -1 : 1) * ((s.par > 3 ? H.fw * 1.22 : 8) + 3 + rx + q() * 16); if (Math.hypot(x - s.gx, z - L) > s.gr + 9 + rz && Math.abs(x) < 74 && ![...s.sand, ...s.water].some(e => Math.hypot((x - e[0]) / (e[2] + rx + 2), (z - e[1]) / (e[3] + rz + 2)) < 1.1) && !H.deep.some(e => Math.hypot((x - e[0]) / (e[2] + rx), (z - e[1]) / (e[3] + rz)) < 1) && !(s.guard || []).some(t => Math.hypot(t[0] - x, t[1] - z) < rx + 4) && !H.knoll.some(e => ell(e, x, z) < 1.4)) { H.deep.push([x, z, rx, rz]); m--; } } }
    // The green: an uneven outline that keeps clear of sand and water (metres from the middle in 96 directions), and soft swells and hollows on it
    const gq = rng(s.seed * 613 + s.gr * 7 + 11); H.swell = [];
    if (s.disc) H.fringe = (x, z) => s.gr - Math.hypot(x - s.gx, z - L);
    else {
      const p1 = gq() * 6.28, p2 = gq() * 6.28, n = 96, wide = gq() * .035 + .045, raw = [...Array(n)].map((_, i) => { const a = i / n * 6.28319, R = s.gr * (.95 + wide * Math.sin(2 * a + p1) + .04 * Math.sin(3 * a + p2)); for (let d = s.gr * .5; d < R; d += .2) { const x = s.gx + Math.cos(a) * d, z = L + Math.sin(a) * d; if (s.sand.some(e => blob(e, x, z) < 1.32) || s.water.some(e => blob(e, x, z) < 1.42)) return d; } return R; });
      const at = (t, i) => t[(i + n) % n], low = raw.map((_, i) => Math.min(...[-2, -1, 0, 1, 2].map(k => at(raw, i + k)))), rim = low.map((_, i) => [-3, -2, -1, 0, 1, 2, 3].reduce((a, k) => a + at(low, i + k), 0) / 7);
      H.fringe = (x, z) => { const dx = x - s.gx, dz = z - L, dg = Math.hypot(dx, dz); if (dg > s.gr + 12) return s.gr - dg; const q = (Math.atan2(dz, dx) / 6.28319 + 1) * n, i = Math.floor(q), f = q - i; return at(rim, i % n) * (1 - f) + at(rim, (i + 1) % n) * f - dg; }; // metres inside the edge, negative outside
      for (let i = 0, m = s.tier || s.split ? 1 : 3, a = gq() * 6.28; i < m; i++, a += 1.7 + gq() * .8) { const d = s.gr * (.3 + gq() * .4), w = s.gr * (.3 + gq() * .22); H.swell.push([Math.cos(a) * d, Math.sin(a) * d, w, (i % 2 ? -1 : 1) * w * (.032 + gq() * .02)]); }
    }
    const land = (x, z) => { // the ground before ponds and bunkers are dug
      const dx = x - s.gx, dz = z - L, dg = Math.hypot(dx, dz), k = s.seed;
      const roll = s.amp * (Math.sin(x * .045 + k) * Math.cos(z * .03 + k * 1.7) + .5 * Math.sin(z * .06 + k * 2.3));
      const g = smooth(s.gr + 3, s.gr + 28, dg), t = smooth(5, 28, Math.hypot(x, z));
      let h = base(z) + g * t * (roll + relief(x, z)) + (1 - g) * (s.tilt[0] * dx + s.tilt[1] * dz + (s.und ? s.und * Math.sin(dx * .42 + k) * Math.cos(dz * .36 + k) : 0));
      if (s.pop) h += s.pop * (1 - smooth(s.gr + 1, s.gr + (s.disc ? 5 : 11), dg));
      if (dg < s.gr + 9) { const w = 1 - smooth(s.gr, s.gr + 9, dg); for (const e of H.swell) h += w * e[3] * Math.exp(-((dx - e[0]) ** 2 + (dz - e[1]) ** 2) / (e[2] * e[2])); if (s.split) { const u = dx * Math.sin(s.split[0]) + dz * Math.cos(s.split[0]); h -= w * s.split[1] * Math.exp(-((u / s.split[2]) ** 2)); } if (s.tier) h += w * s.tier[1] * (smooth(-2.4, 2.4, dx * Math.sin(s.tier[0]) + dz * Math.cos(s.tier[0])) - .5); if (s.bowl) h += w * s.bowl * Math.min(1.2, (dg / s.gr) ** 2); }
      for (const e of H.knoll) h += e[4] * (1 - smooth(.15, 1, ell(e, x, z)));
      if (s.drop) h -= s.drop * smooth(L + s.gr + 2, L + s.gr + 24, z);
      return h;
    };
    if (!s.disc) { // the hole is never cut on a steep part of the green
      const steep = (x, z) => Math.hypot(land(x + .8, z) - land(x - .8, z), land(x, z + .8) - land(x, z - .8)) / 1.6 + Math.max(0, 3.2 - H.fringe(x, z)); let best = steep(H.cup.x, H.cup.z);
      for (let n = 0; n < 90 && best > .022; n++) { const a = q() * 6.28, d = q() * s.gr * .62, x = s.gx + Math.cos(a) * d, z = L + Math.sin(a) * d, k = steep(x, z); if (k < best) { best = k; H.cup = { x, z }; } }
    }
    H.play ??= Math.round(Math.hypot(H.cup.x, H.cup.z));
    // a pond lies a little below the lowest point of its bank
    H.ponds = s.water.map(e => { let y = 1e9; for (const k of [1.12, 1.36]) for (let a = 0; a < 6.28; a += .4) y = Math.min(y, land(e[0] + Math.cos(a) * e[2] * k * wob(e, a), e[1] + Math.sin(a) * e[3] * k * wob(e, a))); return { e, y: y - .3 }; });
    const front = H.sand.map(e => Math.atan2((H.cup.z - e[1]) / e[3], (H.cup.x - e[0]) / e[2]));
    H.dry = (x, z) => { // everything but the river beds
      let h = land(x, z);
      for (const { e, y } of H.ponds) { const w = 1 - smooth(1, 1.3, blob(e, x, z)); if (w > 0) h = h * (1 - w) + (y - 1) * w; }
      H.sand.forEach((e, i) => { // a steep-sided bowl with a raised grass lip, highest towards the green
        const b = blob(e, x, z); if (b > 1.5) return;
        const f = s.moon ? 1.5 : .55 + .45 * Math.cos(Math.atan2((z - e[1]) / e[3], (x - e[0]) / e[2]) - front[i]);
        h += .42 * f * (1 - .9 * smooth(-1, .2, H.fringe(x, z))) * Math.exp(-(((b - 1.08) / .13) ** 2)) - depth(e) * (1 - smooth(s.moon ? .1 : .6, 1.02, b)) * (.8 + .2 * f);
      });
      const [lake, hill] = H.edge(x, z);
      if (s.trop) { const d = H.inland(x, z), w = smooth(-1, bank, d); h += (s.rim - h) * hill; return h * w - (5.2 + Math.min(4.6, Math.max(0, -d) * .15)) * (1 - w); }
      if (s.land) h += ((s.rim ?? 13) - h) * hill * (1 - lake); // without it the hole is a headland
      return s.land ? h * (1 - lake) - 9 * lake : h - (9 + Math.max(0, h)) * lake;
    };
    // the water's edge is half-way down the bank
    H.h = (x, z) => { let h = H.dry(x, z); for (const v of H.rivers) { const d = off(v, x, z); if (d < v.w + 1.5) h -= v.dep * (1 - smooth(v.w - 1.3, v.w + 1.5, d)); } return h; };
    H.surf = (x, z) => {
      const [lake, land] = H.edge(x, z), dg = Math.hypot(x - s.gx, z - L);
      if (s.trop ? H.h(x, z) < -4.93 : lake > .3 && H.h(x, z) < -4.6) return 'water';
      if (land > .4) return 'out';
      for (const { e, y } of H.ponds) if (blob(e, x, z) < 1.35 && H.h(x, z) < y) return 'water';
      if (H.rivers.length && H.river(x, z) < 0) return 'water';
      for (const e of s.sand) if (blob(e, x, z) < 1) return 'sand';
      for (const [a, b, c, d, w] of H.roads) if (H.fringe(x, z) < 0 && toLine(x, z, a, b, c, d) < w / 2) return 'rock';
      if (H.fringe(x, z) > 0) return 'green';
      if (s.disc ? Math.abs(x) < 1.6 && Math.abs(z) < 2.5 : Math.abs(x) < 4 && Math.abs(z) < 5) return 'tee';
      if (s.trop && H.beach(x, z)) return 'beach';
      if (dg < s.gr + 5) return 'fairway';
      for (const e of H.knoll) if (ell(e, x, z) < .62) return 'rock';
      if ((s.disc || s.par > 3 && z > 38 && !H.cut(x, z)) && H.off(x, z) < H.fwAt(z)) return 'fairway';
      for (const e of H.deep) if (ell(e, x, z) < 1) return 'deep';
      return 'rough';
    };
    const TH = THEMES[H.theme], mix = Object.entries(TH.mix), sum = mix.reduce((a, b) => a + b[1], 0), between = ([a, b]) => a + r() * (b - a);
    const plant = (x, z, kind, tall = 0) => { const S = SPECIES[kind]; H.trees.push({ x, z, kind, h: between(S.h) + tall, r: between(S.r), y: H.h(x, z) }); };
    const free = (x, z, gap) => H.river(x, z) > 1.6 && !s.water.some(e => blob(e, x, z) < 1.33) && !s.sand.some(e => blob(e, x, z) < 1.5) && !H.trees.some(t => Math.hypot(t.x - x, t.z - z) < gap);
    // where the golf cart comes in and parks: on the side with firm ground and no trees
    H.cart = null;
    for (const [x, z, kind] of s.guard || []) plant(x, z, kind); // trees in the way, on purpose
    if (TH.mix.willow) for (const e of s.water) for (let n = 0; n < 3; n++) { const a = r() * 6.28, q = 1.5 * wob(e, a), x = e[0] + Math.cos(a) * e[2] * q, z = e[1] + Math.sin(a) * e[3] * q; if (H.off(x, z) > H.fw + 5 && Math.hypot(x - s.gx, z - L) > s.gr + 9 && z > 12 && H.edge(x, z)[0] < .02 && free(x, z, 5)) plant(x, z, 'willow'); }
    const wide = s.disc ? 150 : s.land || s.trop ? 236 : 172, most = s.bare ? 0 : s.disc ? (105 + L * 1.4) * (TH.dense || 1) : (s.land ? 120 + L * .42 : 95 + L * .34) * (TH.few ?? 1) * (TH.many || 1), gap = s.disc ? 1.5 : 7, open = s.disc ? 7.5 : s.gr + 12;
    for (let n = 0; n < (TH.dense ? 8000 : 4200) && H.trees.length < most; n++) {
      const x = (r() - .5) * wide, z = -20 + r() * (L + (s.land ? 95 : 62)), o = H.off(x, z), dg = Math.hypot(x - s.gx, z - L), [lake, land] = H.edge(x, z), kn = H.knoll.find(e => ell(e, x, z) < .9);
      if (o < H.fw + gap || dg < open || z < 14 && Math.abs(x) < (s.disc ? 5 : 16) || lake > (s.land || s.trop ? 0 : .02) || kn && !kn[5]) continue;
      if (s.disc && o > H.fw + 9 && r() < .6) continue; // the wood is thickest along the fairway
      if (s.land && !s.disc && !kn && land < .05 && r() < .45) continue; // farmland: most of the wood stands along the edges
      if (H.deep.some(e => ell(e, x, z) < 1) || !free(x, z, TH.dense ? 1.9 : 3.4)) continue;
      let q = r() * sum, kind = mix[0][0]; for (const [k, w] of mix) if ((q -= w) <= 0) { kind = k; break; }
      if (s.land && land > .3 && r() < .6) kind = s.jp ? r() < .55 ? TH.hill : 'cedar' : s.hill || 'spruce'; // the hillside is forest
      if (s.trop && s.props?.some(p => Math.hypot(p[1] - x, p[2] - z) < 9)) continue;
      if (H.walls.some(w => toLine(x, z, ...w) < 5) || H.roads.some(w => toLine(x, z, ...w) < w[4])) continue;
      plant(x, z, kn && !s.disc && !s.jp ? r() < .5 ? 'pine' : 'spruce' : kind, kn ? 3 : 0);
    }
    const clear = (x, z) => !['water', 'sand', 'out'].includes(H.surf(x, z)) && H.edge(x, z)[0] < .02 && !H.trees.some(t => Math.hypot(t.x - x, t.z - z) < 2.4) && !H.walls.some(w => toLine(x, z, ...w) < 2.5) && !(H.props || []).some(p => Math.hypot(p[1] - x, p[2] - z) < (p[0] === 'row' ? p[3] * 7.5 + 4 : ['lodge', 'sheds', 'hotel'].includes(p[0]) ? 30 : H.jp ? 7 : 13)), way = k => [[k * 27, -13], [k * 20, -12.5], [k * 13, -10.5], [k * 8.6, -6], [k * 7.4, .5]];
    for (const k of [1, -1]) for (const from of [0, 1, 2]) if (!H.cart) { const w = way(k).slice(from); if (w.every(([x, z]) => clear(x, z))) H.cart = w; }
    H.clear = clear; H.solid = solids(H); return H;
  }

  // A flat, endless field: used to work out how hard a shot needs to be
  const flat = kind => ({ flat: true, h: () => 0, surf: () => kind, cup: { x: 1e9, z: 1e9 }, trees: [] });

  // The hardest a shot can be hit, as a share of the player's own normal full swing
  const MAX = 1.4, MAX_DISC = 1.3;
  // Putting strength p stands for metres rolled on a flat green: gentle near the bottom, 25 m at 1
  const puttM = p => 25 * Math.pow(Math.max(0, p), 1.7), puttP = m => Math.pow(Math.max(0, m) / 25, 1 / 1.7);
  // Metres of strength that roll the ball `dist` along dir on the real, sloping green
  function puttNeed(H, pos, dir, dist) {
    const F = { h: H.h, soft: H.soft, walls: H.walls, surf: () => 'green', cup: { x: 1e9, z: 1e9 }, trees: [] }; let a = .05, b = dist * 3 + 3;
    for (let i = 0; i < 12; i++) { const m = (a + b) / 2, k = strike(F, pos, dir, puttP(m), 0, PUTTER); while (moving(k)) step(F, k, 1 / 120); (k.x - pos.x) * Math.sin(dir) + (k.z - pos.z) * Math.cos(dir) < dist ? a = m : b = m; }
    return (a + b) / 2;
  }

  // The slope under the ball: along the shot (+ uphill) and across it (+ the right side is higher, so the ball lies above the feet)
  const lean = (H, p, dir) => { const e = 1.4, s = Math.sin(dir) * e, c = Math.cos(dir) * e; return [(H.h(p.x + s, p.z + c) - H.h(p.x - s, p.z - c)) / (2 * e), (H.h(p.x + c, p.z - s) - H.h(p.x - c, p.z + s)) / (2 * e)]; };

  // dir: radians from +z towards +x. p: 0..1.1. face: degrees, + is right.
  // How much of the swing reaches the ball from this lie. Long grass wraps round the club: worst for the woods and long irons, least for a wedge
  const steep = club => club < 2 ? 0 : CLUBS[club].wedge ? 1 : .3 + .5 * (club - 2) / (SAND - 5), HOLD = { rough: [.76, .93], deep: [.55, .84] };
  const hold = (kind, club) => { const k = HOLD[kind], s = SURF[kind].lie; return !k || club === PUTTER ? s : k[0] + (k[1] - k[0]) * steep(club); };
  // ... and how much more it twists the club, so that a crooked swing costs more
  const twist = (kind, club) => club === PUTTER ? 1 : 1 + ({ rough: .35, deep: .8, sand: .15, beach: .15 }[kind] || 0) * (1 - .55 * steep(club));

  // face = where the club face looks, path = which way the club moves, both in degrees to the right. The ball starts mostly where the face looks and curves away from the path
  // On the Moon every club is hit higher and softer, so that it carries as far as it does at home, but hangs in the black for twice as long
  const steepUp = c => Math.min(66, c.loft * .72 + 21), slow = {}, gentle = club => slow[club] ??= (() => { const b = strike(flat('fairway'), { x: 0, z: 0 }, 0, 1, 0, club); while (b.carry === null) step({ ...flat('fairway'), flat: true }, b, 1 / 120); return Math.sqrt(b.carry * G * .3 / Math.sin(2 * steepUp(CLUBS[club]) * Math.PI / 180)); })();
  function strike(H, pos, dir, p, face, club, lie = 1, path = 0) {
    const moon = H.moon && !H.disc, c = CLUBS[club], putt = club === PUTTER, v = putt ? Math.sqrt(2 * SURF.green.mu * puttM(p)) : moon ? gentle(club) * Math.pow(p * lie, .78) : c.v * p * lie;
    const sand = !putt && !H.flat && (H.open ?? H.surf(pos.x, pos.z) === 'sand'), [rise, side] = putt || H.flat || sand ? [0, 0] : lean(H, pos, dir);
    const a = Math.max(5, (moon ? steepUp(c) : c.loft) + (sand ? c.open || 0 : 0) + clamp(rise * 34, -9, 10)) * Math.PI / 180; // a wedge is opened up in a bunker; an uphill lie sends the ball higher
    const d = dir + (putt ? face : moon ? face * .85 + path * .15 : face * .6 + path * .15) * Math.PI / 180;
    return {
      x: pos.x, z: pos.z, y: H.h(pos.x, pos.z) + (putt ? 0 : .02),
      vx: Math.sin(d) * Math.cos(a) * v, vz: Math.cos(d) * Math.cos(a) * v, vy: Math.sin(a) * v,
      tilt: putt || moon ? 0 : clamp(face * .9 - path * .78 - clamp(side * 40, -9, 9), -40, 40) * Math.PI / 180, // ball above the feet: it curves left
      mode: putt ? 'roll' : 'air', carry: null, x0: pos.x, z0: pos.z, apex: 0, t: 0, ev: [], stick: !putt, skip: under(H, pos),
    };
  }

  // Stone walls: a low ball bounces back
  function walls(H, b, x0, z0) {
    for (const [a, c, d, e, h] of H.walls) {
      const wx = d - a, wz = e - c, s0 = (x0 - a) * wz - (z0 - c) * wx, s1 = (b.x - a) * wz - (b.z - c) * wx; if (s0 * s1 > 0 || s0 === s1) continue;
      const k = s0 / (s0 - s1), x = x0 + (b.x - x0) * k, z = z0 + (b.z - z0) * k, u = ((x - a) * wx + (z - c) * wz) / (wx * wx + wz * wz); if (u < 0 || u > 1 || b.y > H.h(x, z) + h) continue;
      const l = Math.hypot(wx, wz), nx = wz / l, nz = -wx / l, vn = b.vx * nx + b.vz * nz; b.vx = (b.vx - vn * nx) * .7 - vn * nx * .38; b.vz = (b.vz - vn * nz) * .7 - vn * nz * .38; b.vy *= .6; b.x = x0; b.z = z0; b.tilt = 0; b.wall = true; b.ev.push('wall'); return;
    }
  }

  // ---------- the hole ----------
  // Wider than a real one, and the ball bigger, so that both can be seen from the sofa. DEEP is how far down the bottom is.
  const CUP = .125, DEEP = .21, BALL = .04;
  // A rolling ball over the hole. It falls in if it has time to drop below the rim before it reaches the far side: dead centre that is
  // 2.8 m/s, near the edge much less. Otherwise the rim turns it (a lip-out), or the flagstick stops it.
  function overCup(H, b, v, dt) {
    const dx = b.x - H.cup.x, dz = b.z - H.cup.z, r = Math.hypot(dx, dz); if (r > CUP + .06) { b.over = false; return; }
    if (r > CUP) { if (v < 1.1) { const a = 1.7 * (1 - (r - CUP) / .06) * dt / r; b.vx -= dx * a; b.vz -= dz * a; } b.over = false; return; } // the worn edge leans inwards
    if (b.over) return; b.over = true;
    const off = v ? Math.min(CUP, Math.abs(dx * b.vz - dz * b.vx) / v) : 0, top = 22.1 * Math.sqrt(CUP * CUP - off * off), stick = b.stick && off < .05;
    if (v < Math.max(.45, top) || stick && v < 5) { b.mode = 'holed'; b.ev.push('holed'); if (stick && v > 1) { b.vx *= .25; b.vz *= .25; } return; }
    if (stick) { b.vx *= -.2; b.vz *= -.2; b.ev.push('pin'); return; }
    const k = Math.min(1, top / v), t = Math.sign(b.vx * -dz + b.vz * dx) * k * (.25 + .85 * off / CUP), c = Math.cos(t), s = Math.sin(t), keep = 1 - .42 * k, vx = b.vx; b.vx = (vx * c - b.vz * s) * keep; b.vz = (vx * s + b.vz * c) * keep; b.rim = true; b.ev.push('lip');
  }
  // The ball inside the hole: falls, knocks against the sides, bounces on the bottom and settles. For show; it has already been holed. Answers false when still
  function sink(H, b, dt) {
    const top = H.h(H.cup.x, H.cup.z), q = b.sink ??= { t: 0, vy: clamp(b.vy || 0, -3, 0) }; q.t += dt; q.vy -= G * dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y += q.vy * dt;
    const dx = b.x - H.cup.x, dz = b.z - H.cup.z, r = Math.hypot(dx, dz), room = CUP - BALL * clamp((top - b.y) / (BALL * 1.6), 0, 1), low = top - DEEP;
    if (r > room) { const nx = dx / r, nz = dz / r, vn = b.vx * nx + b.vz * nz; b.x = H.cup.x + nx * room; b.z = H.cup.z + nz * room; if (vn > 0) { b.vx -= 1.5 * vn * nx; b.vz -= 1.5 * vn * nz; if (vn > .25) b.ev.push(['knock', Math.min(1, vn / 2)]); } }
    if (b.y < low) { b.y = low; const u = -q.vy; q.vy = u > .5 ? Math.min(1.5, u * .38) : 0; b.vx *= .8; b.vz *= .8; if (u > .5) b.ev.push(['drop', Math.min(1, u / 2.4)]); }
    if (b.y <= low + .001) { const k = Math.exp(-dt * 5); b.vx = (b.vx - dx * 6 * dt) * k; b.vz = (b.vz - dz * 6 * dt) * k; }
    return q.t < .9 || q.t < 1.8 && Math.hypot(b.vx, b.vz, q.vy) > .06;
  }

  function step(H, b, dt, wind) {
    b.t += dt; const x0 = b.x, z0 = b.z;
    if (b.mode === 'air') {
      const rx = b.vx - (wind ? wind.x : 0), rz = b.vz - (wind ? wind.z : 0), ry = b.vy;
      const v = Math.hypot(rx, ry, rz) || 1e-6, f = Math.hypot(rx, rz) || 1e-6, L = KL * v * v * (H.thin ?? 1), AD = KD * (H.air ?? 1), g0 = G * (H.grav || 1);
      const up = Math.cos(b.tilt) * L, side = Math.sin(b.tilt) * L;
      // lift is square to the flight; its sideways part bends the ball
      b.vx += (-AD * v * rx - up * (ry / v) * (rx / f) + side * rz / f) * dt;
      b.vz += (-AD * v * rz - up * (ry / v) * (rz / f) - side * rx / f) * dt;
      b.vy += (-g0 - AD * v * ry + up * (f / v)) * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (H.walls?.length) walls(H, b, x0, z0); if (H.solid?.length) bump(H, b, x0, z0);
      const g = H.h(b.x, b.z);
      b.apex = Math.max(b.apex, b.y - g);
      trees(H, b, x0, z0, dt);
      if (b.y < g && b.vy >= 0 && b.t > .02 && !H.flat) { // flying into a bank, such as the lip of a bunker
        const e = .2, nx = -(H.h(b.x + e, b.z) - H.h(b.x - e, b.z)) / (2 * e), nz = -(H.h(b.x, b.z + e) - H.h(b.x, b.z - e)) / (2 * e);
        if (b.vx * nx + b.vz * nz + b.vy < 0) { b.vx *= -.12; b.vz *= -.12; b.vy = .6; b.y = g + .02; b.lip = true; b.ev.push('bounce'); } else b.y = g;
      }
      if (b.y <= g && b.vy < 0) {
        const k = H.surf(b.x, b.z), s = SURF[k];
        if (b.carry === null) b.carry = Math.hypot(b.x - b.x0, b.z - b.z0);
        b.y = g; b.tilt = 0;
        if (k === 'water' || k === 'out') { b.mode = k; b.ev.push(k); return; }
        if (Math.hypot(b.x - H.cup.x, b.z - H.cup.z) < CUP + .04) { b.mode = 'holed'; b.ev.push('holed'); return; }
        const wet = H.soft || 0, steep = Math.abs(b.vy) / Math.hypot(b.vx, b.vy, b.vz), keep = s.keep * (1.25 - .75 * steep) * (1 - .22 * wet);
        b.vx *= keep; b.vz *= keep; b.vy = -b.vy * s.e * (1 - .3 * wet); b.ev.push('bounce');
        if (b.vy < 1) { b.vy = 0; b.mode = 'roll'; }
      }
    } else if (b.mode === 'roll') {
      const k = H.surf(b.x, b.z), s = SURF[k], mu = s.mu * (1 + (k === 'green' ? .28 : .4) * (H.soft || 0)), v = Math.hypot(b.vx, b.vz), e = .25;
      if (k === 'water' || k === 'out') { b.mode = k; b.ev.push(k); return; }
      const sx = -G * .71 * (H.h(b.x + e, b.z) - H.h(b.x - e, b.z)) / (2 * e);
      const sz = -G * .71 * (H.h(b.x, b.z + e) - H.h(b.x, b.z - e)) / (2 * e);
      if (v < .07 && Math.hypot(sx, sz) < mu * 1.2 || b.t > 40) { b.mode = 'stop'; b.vx = b.vz = 0; return; }
      const m = Math.min(mu * dt, v) / (v || 1);
      b.vx += sx * dt - b.vx * m; b.vz += sz * dt - b.vz * m;
      b.x += b.vx * dt; b.z += b.vz * dt; if (H.walls?.length) walls(H, b, x0, z0); if (H.solid?.length) bump(H, b, x0, z0); if (H.trees.length) trees(H, b, x0, z0, dt); b.y = H.h(b.x, b.z);
      overCup(H, b, v, dt);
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

  // The club that goes furthest from here: out of long grass that is no longer a wood
  const longest = (kind, on = 'fairway') => { let b = first(kind); for (let c = b; c <= SAND; c++) if (full(c, hold(kind, c), on) > full(b, hold(kind, b), on)) b = c; return b; };
  // Club and strength for a shot of `dist` metres (height included) towards dir. In a bunker the ball must clear the lip.
  function choose(H, pos, dir, dist, kind, soft) {
    const long = first(kind), on = soft ? 'green' : 'fairway'; let club = longest(kind, on);
    for (let c = long; c <= SAND; c++) if (full(c, hold(kind, c), on) >= dist * 1.02) club = c; // the lob wedge is the player's own choice, unless a bunker calls for it
    const fits = c => { const b = strike(H, pos, dir, Math.min(1, need(c, dist, hold(kind, c), on)), 0, c, hold(kind, c)); while (moving(b) && !b.lip && Math.hypot(b.x - pos.x, b.z - pos.z) < 22) step(H, b, 1 / 120); return !b.lip; };
    if (kind === 'sand') while (club < PUTTER - 1 && !fits(club)) club++;
    return club;
  }

  // Aim and strength that finish at `to` on the real ground, with this wind. fix = keep this direction and only find the strength.
  function solve(H, pos, to, club, lie, wind, fix) {
    let wet = false, pond = false; // did the last trial shot touch water or sand on its way?
    const on = H.surf(to.x, to.z) === 'green' ? 'green' : 'fairway', O = { h: H.h, soft: H.soft, air: H.air, thin: H.thin, grav: H.grav, moon: H.moon, disc: H.disc, walls: H.walls, surf: (x, z) => { const k = H.surf(x, z); if (k === 'water' || k === 'sand') wet = true; if (k === 'water') pond = true; return k === 'water' || k === 'sand' || k === 'out' ? on : k; }, cup: { x: 1e9, z: 1e9 }, trees: [], open: H.surf(pos.x, pos.z) === 'sand' };
    const want = Math.hypot(to.x - pos.x, to.z - pos.z), head = Math.atan2(to.x - pos.x, to.z - pos.z), shot = (d, p) => { wet = pond = false; const b = strike(O, pos, d, p, 0, club, lie); while (moving(b) && b.t < (H.moon ? 34 : 16)) step(O, b, 1 / 90, wind); return b; }; let dir = fix ?? head, p = .7;
    for (let k = 0; k < (fix === undefined && wind ? 2 : 1); k++) {
      let a = .04, c = 1.1; for (let i = 0; i < 8; i++) { p = (a + c) / 2; const b = shot(dir, p); (b.x - pos.x) * Math.sin(head) + (b.z - pos.z) * Math.cos(head) < want ? a = p : c = p; }
      // On hilly ground harder is not always farther: a ball can run into a slope and stop. Then try every strength
      const miss = q => { const b = shot(dir, q); return Math.abs((b.x - pos.x) * Math.sin(head) + (b.z - pos.z) * Math.cos(head) - want) + (b.lip || b.wall ? 8 : 0) + (wet ? 25 : 0); }; let near = miss(p);
      if (near > 5 && p < 1.08) { for (let q = .22; q <= 1.1; q += .04) { const m = miss(q); if (m < near) { near = m; p = q; } } for (const w of [.02, .01, .005]) { const m = p; for (const q of [m - w, m + w]) { const k = miss(q); if (k < near) { near = k; p = q; } } } }
      if (fix === undefined) { const b = shot(dir, p); let e = Math.atan2(b.x - pos.x, b.z - pos.z) - head; e -= 2 * Math.PI * Math.round(e / 2 / Math.PI); if (Math.abs(e) < .7) dir -= e; }
    }
    shot(dir, p); const bad = wet; shot(dir, p * .94); return { dir, p, wet: bad, thin: pond }; // thin: a slightly weak shot ends in the water. wet: no strength keeps it out of trouble
  }
  // Out of bounds or in the water: a drop beside the place where the ball last crossed the edge, no nearer the hole, on ground one can stand on. Null when there is none
  function drop(H, p) {
    const far = Math.hypot(p.x - H.cup.x, p.z - H.cup.z), bad = (x, z) => ['water', 'out'].includes(H.surf(x, z)), cost = { fairway: 0, tee: 0, rough: 1, beach: 2, deep: 3 };
    for (const r of [0, 1, 1.7, 2.6, 4, 6, 9, 13, 18]) { let best = null; for (let i = 0; i < (r ? 20 : 1); i++) {
      const a = i * .31416, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, k = cost[H.surf(x, z)], d = Math.hypot(x - H.cup.x, z - H.cup.z); if (k === undefined || d < far - .4 || H.trees.some(t => Math.hypot(t.x - x, t.z - z) < 1.8)) continue;
      const [u, v] = lean(H, { x, z }, 0); if (Math.hypot(u, v) > .4) continue; let near = false; for (let j = 0; j < 8; j++) near ||= bad(x + Math.sin(j * .785) * 1.3, z + Math.cos(j * .785) * 1.3); if (near) continue;
      const s = k + Math.max(0, d - far) * .15; if (!best || s < best.s) best = { s, x, z }; }
      if (best) return { x: best.x, z: best.z }; }
    // nowhere to stand there: then in the middle of the hole, as far out as the ball got
    for (let z = Math.min(H.len, p.z + 40); z > -2; z -= 1.5) { const x = H.mid(z); if (Math.hypot(x - H.cup.x, z - H.cup.z) >= far - .4 && ['fairway', 'rough', 'tee'].includes(H.surf(x, z)) && !bad(x, z + 3)) return { x, z }; }
    return null;
  }
  // Does this shot leave the bunker? Then where it ends, otherwise null
  function leaves(H, pos, dir, p, club, lie) { const b = strike(H, pos, dir, p, 0, club, lie); while (moving(b) && b.t < (H.moon ? 34 : 16)) step(H, b, 1 / 120); return b.mode !== 'holed' && (b.mode !== 'stop' || b.lip || H.surf(b.x, b.z) === 'sand') ? null : b; }
  // Up against a steep face: the way out that is closest to the direction wanted, even sideways or backwards
  function escape(H, pos, dir) {
    const lie = SURF.sand.lie; for (let a = 15; a <= 180; a += 15) for (const k of [1, -1]) for (const club of [SAND + 1, SAND]) for (const p of [.45, .65, .85, .3]) { const d = dir + k * a * Math.PI / 180, b = leaves(H, pos, d, p, club, lie); if (b && leaves(H, pos, d, p * .9, club, lie) && Math.hypot(b.x - pos.x, b.z - pos.z) > 3) return { dir: d, p, club, x: b.x, z: b.z }; }
    return null;
  }
  // The flight of a perfect shot, for drawing: points, and where it ends
  function flight(H, pos, dir, p, club, lie, wind) { const F = { ...H, trees: [], solid: [], cup: { x: 1e9, z: 1e9 } }, b = strike(F, pos, dir, p, 0, club, lie), path = []; let i = 0; while (moving(b) && b.t < (H.moon ? 34 : 16)) { if (b.mode === 'air' && b.carry === null && i++ % 9 === 0) path.push([b.x, b.y, b.z]); step(F, b, 1 / 90, wind); } path.push([b.x, b.y, b.z]); return path; }

  return { drop, called, hold, twist, longest, MAX, MAX_DISC, CUP, DEEP, BALL, sink, toLine, walls, SPECIES, THEMES, trees, bump, under, solve, leaves, escape, flight, choose, puttM, puttP, puttNeed, blob, wob, CLUBS, PUTTER, first, SHOTS, lean, SURF, COURSES, build, strike, step, moving, full, need, reach, clamp, smooth, rng, ell };
})();
if (typeof module !== 'undefined') module.exports = Phys;
