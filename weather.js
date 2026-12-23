// The weather of a round. It lasts for some shots, then moves on to something that could follow it in real life.
// sky / k = which overcast sky, and how much of it. fog = [near, far] in metres. soft = how wet the ground is, 0..1.
// air = how much heavier the air plays. gw / dw = wind range in golf and disc golf (m/s).
const Weather = (() => {
  const KINDS = {
    clear:   { name: 'Sunny',        say: 'The sun is out',            sky: 'over',  k: 0,   cloud: .18, rain: 0,   snow: 0, fog: [260, 1500], light: 1,    soft: 0,  air: 1,    gw: [0, 3],  dw: [0, 1.6] },
    cloudy:  { name: 'Cloudy',       say: 'Clouds are moving in',      sky: 'over',  k: .6,  cloud: .8,  rain: 0,   snow: 0, fog: [220, 1300], light: .84,  soft: 0,  air: 1,    gw: [1, 4],  dw: [.4, 2.2] },
    windy:   { name: 'Windy',        say: 'The wind is picking up',    sky: 'over',  k: .25, cloud: .55, rain: 0,   snow: 0, fog: [260, 1500], light: .95,  soft: 0,  air: 1,    gw: [5, 8],  dw: [2.6, 4.2] },
    drizzle: { name: 'Light rain',   say: 'It has started to drizzle', sky: 'over',  k: .85, cloud: .95, rain: .35, snow: 0, fog: [140, 900],  light: .74,  soft: .5, air: 1.03, gw: [1, 4],  dw: [.4, 2.2] },
    rain:    { name: 'Rain',         say: 'Here comes the rain',       sky: 'over',  k: 1,   cloud: 1,   rain: 1,   snow: 0, fog: [80, 620],   light: .62,  soft: 1,  air: 1.06, gw: [2, 5],  dw: [1, 2.8] },
    storm:   { name: 'Thunderstorm', say: 'Thunder! Hold on to your cap', sky: 'storm', k: 1, cloud: 1, rain: 1,   snow: 0, fog: [60, 480],   light: .48,  soft: 1,  air: 1.06, gw: [5, 9],  dw: [2.6, 4.4] },
    fog:     { name: 'Fog',          say: 'Fog is rolling in',         sky: 'mist',  k: 1,   cloud: 0,   rain: 0,   snow: 0, fog: [14, 170],   light: .86,  soft: .2, air: 1.02, gw: [0, 1.2], dw: [0, .8] },
    snow:    { name: 'Snow shower',  say: 'A snow shower',             sky: 'snow',  k: 1,   cloud: .9,  rain: 0,   snow: 1, fog: [55, 460],   light: .86,  soft: .6, air: 1.05, gw: [1, 4],  dw: [.4, 2] },
  };
  const NEXT = {
    clear: { cloudy: 4, windy: 3 }, cloudy: { drizzle: 4, clear: 2, windy: 2, fog: 2, snow: 1 }, windy: { cloudy: 3, rain: 2, clear: 2 },
    drizzle: { rain: 4, clear: 2, cloudy: 1 }, rain: { storm: 3, drizzle: 1, clear: 3 }, storm: { drizzle: 2, clear: 3 }, fog: { clear: 3, cloudy: 2 }, snow: { clear: 2, cloudy: 2 },
  };
  const between = ([a, b]) => a + Math.random() * (b - a);
  // Kinds not yet seen in this round are likelier, so that a round has some of everything
  const draw = (w, seen) => { const e = Object.entries(w).map(([k, v]) => [k, v / (1 + 2.5 * (seen[k] || 0))]); let r = Math.random() * e.reduce((a, b) => a + b[1], 0); for (const [k, v] of e) if ((r -= v) <= 0) return k; return e[0][0]; };
  const last = players => Math.round((2 + Math.random() * 2.4) * players); // shots until it changes

  function begin(change, players, warm) { const kind = change ? draw({ clear: 3, cloudy: 2, fog: 1.4 }, {}) : 'clear'; return { kind, from: null, seen: { [kind]: 1 }, left: change ? last(players) : Infinity, change }; }
  // One shot has been played. Answers true when the weather has just changed
  function tick(w, players) { if (!w.change || --w.left > 0) return false; w.from = w.kind; w.kind = draw(NEXT[w.kind], w.seen); if (w.mild && w.kind === 'snow') w.kind = 'fog'; if (w.warm && ['snow', 'fog'].includes(w.kind)) w.kind = 'cloudy'; w.seen[w.kind] = (w.seen[w.kind] || 0) + 1; w.left = last(players); return true; }
  function wind(w, disc) { const a = Math.random() * 6.283, v = between(KINDS[w.kind][disc ? 'dw' : 'gw']); return { x: Math.sin(a) * v, z: Math.cos(a) * v }; }
  return { KINDS, begin, tick, wind };
})();
if (typeof module !== 'undefined') module.exports = Weather;
