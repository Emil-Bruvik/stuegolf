// Shared by the big screen (game.js) and the phones (phone.js)
const $ = id => document.getElementById(id);
const text = (el, s) => { if (el.textContent !== s) el.textContent = s; };
const show = (id, on) => { $(id).hidden = !on; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const m1 = d => d < 10 ? d.toFixed(1) : Math.round(d) + '';
const small = s => Object.assign(document.createElement('small'), { textContent: s });
const touch = matchMedia('(pointer:coarse)').matches;
const COLORS = ['#e23b22', '#1f6fb5', '#f0b429', '#7a3fa0', '#1f9e8a', '#e8749a', '#4a4f55', '#a8662c'];
const store = {
  get(k, box = localStorage) { try { return JSON.parse(box.getItem('stuegolf.' + k)); } catch { return null; } },
  set(k, v, box = localStorage) { try { box.setItem('stuegolf.' + k, JSON.stringify(v)); } catch { } },
};
function note(s) { text($('note').firstElementChild, s); show('note', true); }
$('note').lastElementChild.onclick = () => show('note', false);

const meter = (id, need, fill, label, top = 1.1) => { // top = the strength at the right-hand end
  const m = $(id), t = m.children[2]; m.children[0].style.width = clamp(fill, 0, top) / top * 100 + '%'; m.children[1].hidden = need === null; m.children[1].style.left = need / top * 100 + '%';
  text(t, label); const far = need / top > .5; t.style.textAlign = far ? 'left' : 'right'; t.style.color = far && fill > .2 ? '#fff' : 'var(--ink)';
};
// Tap once, or hold to repeat
// A list laid invisibly over the club's name: tap the name to choose from the whole bag
const fill = (id, names, at) => { const e = $(id), key = names.join('|'); if (e.dataset.key !== key) { e.dataset.key = key; e.replaceChildren(...names.map((n, i) => Object.assign(document.createElement('option'), { value: i, textContent: n }))); } e.disabled = !names.length; if (names.length) e.value = at; };
const hold = (id, f) => { let t, r; const b = $(id), stop = () => { clearTimeout(t); clearInterval(r); }; b.onclick = f; b.onpointerdown = () => { stop(); t = setTimeout(() => { r = setInterval(f, 90); }, 400); }; b.onpointerup = b.onpointerleave = b.onpointercancel = stop; };

// ---------- sound ----------
let ac = null;
const wake = () => { try { ac ??= new (window.AudioContext || webkitAudioContext)(); ac.resume(); } catch { } };
// Two volumes: music, and everything else. A limiter at the end keeps loud moments from crackling
const mix = {}; const bus = n => { if (!mix.end) { mix.end = ac.createDynamicsCompressor(); mix.end.threshold.value = -10; mix.end.ratio.value = 8; mix.end.attack.value = .004; mix.end.release.value = .2; mix.end.connect(ac.destination); } if (!mix[n]) { mix[n] = ac.createGain(); mix[n].connect(mix.end); } return mix[n]; };
const tone = (f, d, v = .15, at = 0, type = 'sine') => { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(bus('sound')); o.start(t); o.stop(t + d); };
const hiss = (d, f, v, q = .8) => { if (!ac) return; const n = ac.sampleRate * d | 0, b = ac.createBuffer(1, n, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; const s = ac.createBufferSource(), k = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; k.type = 'bandpass'; k.frequency.value = f; k.Q.value = q; g.gain.value = v; s.connect(k).connect(g).connect(bus('sound')); s.start(); };
const SFX = {
  ready: () => { tone(660, .12, .25); tone(990, .2, .25, .1); }, turn: () => { tone(523, .15, .2); tone(784, .25, .2, .14); }, join: () => { tone(440, .1, .15); tone(660, .16, .15, .09); },
  hit: p => { hiss(.09, 2600, .5 + p); tone(190, .08, .3, 0, 'triangle'); }, putt: () => { hiss(.04, 1500, .5); tone(420, .05, .15, 0, 'triangle'); },
  toss: p => { hiss(.28, 900 + 700 * p, .35 + p * .4, 1.4); }, land: () => hiss(.12, 420, .5), clank: () => { tone(870, .16, .22, 0, 'square'); tone(1310, .1, .12, .01, 'triangle'); },
  chains: () => { for (let i = 0; i < 16; i++) tone(2100 + Math.random() * 3200, .06 + Math.random() * .1, .07, Math.random() * .38, 'triangle'); SFX.holed(); },
  thunder: () => { hiss(2.6, 90, 1.6, .4); hiss(1.5, 180, .7, .5); },
  bounce: () => hiss(.07, 300, .5), tree: () => hiss(.3, 1800, .4), water: () => { hiss(.7, 700, .9, .5); tone(110, .3, .2); },
  holed: () => { [0, .07, .13].forEach((t, i) => tone(300 - i * 40, .07, .3, t, 'triangle')); [523, 659, 784, 1047].forEach((f, i) => tone(f, .35, .12, .35 + i * .09)); },
};

// Keep the display on while playing; the browser drops this whenever the page is hidden
let lock = null, awake = false;
async function stayAwake() { awake = true; try { lock = await navigator.wakeLock?.request('screen'); } catch { } }
document.addEventListener('visibilitychange', () => { if (awake && !document.hidden) stayAwake(); });

// ---------- this device as a club ----------
const motion = {
  can: touch && 'DeviceMotionEvent' in window, on: false, onSwing: null, onArm: null,
  // Call straight from a tap: iPhones only ask then. Answers 'ok', 'denied' or 'none'.
  async start() {
    if (this.on) return 'ok'; if (!this.can) return 'none';
    try {
      const ask = [window.DeviceMotionEvent, window.DeviceOrientationEvent].filter(E => E?.requestPermission).map(E => E.requestPermission());
      if ((await Promise.all(ask)).some(r => r !== 'granted')) { this.can = false; return 'denied'; }
    } catch { this.can = false; return 'none'; }
    sensor.listen(); for (let i = 0; i < 15 && !(sensor.seen && sensor.q); i++) await new Promise(r => setTimeout(r, 100));
    this.on = this.can = !!(sensor.seen && sensor.q); return this.on ? 'ok' : 'none';
  },
};
const ARM = {
  swing: ['Swing!', 'Point the top of the phone at the floor, like a club. Wait for the beep.', ''],
  putt: ['Putt!', 'Point the top of the phone at the floor. Wait for the beep, then make a small, smooth stroke from the shoulders.', 'A little back, then smoothly through.'],
  throw: ['Throw!', 'Hold the phone flat like a disc, top edge towards the screen. Wait for the beep.', 'Reach back and throw. Do not let go!'],
  toss: ['Putt!', 'Hold the phone flat, top edge towards the screen. Wait for the beep.', 'A small, smooth throw. Do not let go!'],
};
const sensor = new SwingSensor({
  onState: s => {
    motion.onArm?.(s !== 'off', s); if (s === 'ready') { SFX.ready(); navigator.vibrate?.(60); } if (s === 'off') return show('arm', false);
    const go = s !== 'settle', a = $('arm'), t = ARM[sensor.mode]; a.hidden = false; a.className = go ? 'ready' : ''; text(a.children[1], go ? t[0] : 'Hold still'); text(a.children[2], go ? t[2] : t[1]); show('tilt', sensor.flat);
  },
  onTilt: t => { const h = Math.round(-t.bank * sensor.side); text($('tilt'), Math.abs(h) < 3 ? 'Flat' : `${Math.abs(h)}° ${h > 0 ? 'hyzer' : 'anhyzer'}`); },
  onSwing: r => { navigator.vibrate?.(35); motion.onSwing?.(r); },
});
$('disarm').onclick = () => sensor.disarm();

// ---------- drag down, flick up ----------
function flick(el, { ok, pull, hit, top = () => 1.1 }) {
  let g = null;
  el.addEventListener('pointerdown', e => { if (!ok()) return; g = { y0: e.clientY, p: 0, low: e.clientY, lx: e.clientX }; try { el.setPointerCapture(e.pointerId); } catch { } });
  el.addEventListener('pointermove', e => {
    if (!g) return; const span = Math.min(235, innerHeight * .25);
    if (e.clientY >= g.low) { g.low = e.clientY; g.lx = e.clientX; g.p = clamp((g.low - g.y0) / span, 0, top()); pull(g.p); }
    else if (g.p > .05 && e.clientY < g.y0 - 14) { const face = Math.atan2(e.clientX - g.lx, g.low - e.clientY) * 57.3 * .8, p = g.p; g = null; pull(null); hit({ p, face: clamp(face, -45, 45) }); }
  });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { if (g) { g = null; pull(null); } });
}

// The outfits, shown as small pictures to pick from. The shirt gets the player's own colour
const FITS = ['Classic', 'Summer', 'Tour', 'Links', 'Heritage', 'Winter', 'Safari', 'Shorts'];
const fitPics = (now, pick) => FITS.map((n, i) => { const b = document.createElement('button'), m = new Image(); m.src = `people/pick${i}.webp?v=${VERSION}`; m.alt = ''; b.append(m, n); b.setAttribute('aria-pressed', i === now); b.onclick = () => pick(i); return b; });
