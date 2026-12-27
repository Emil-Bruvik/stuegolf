// Music, nature and gameplay sounds for each course. Everything is played live by the browser: there are no recordings.
// The three pieces are written for this game. A melody is one string per bar: note and length in beats, "r" is a rest.
const Sound = (() => {
  const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = n => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); return 12 * (+m[3] + 1) + STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
  const hz = m => 440 * Math.pow(2, (m - 69) / 12), any = (a, b) => a + Math.random() * (b - a);
  const bars = s => s.trim().split(/\s*\|\s*/).map(b => { let at = 0; return b.trim().split(/\s*,\s*/).map(x => { const [n, l] = x.split(' '), e = { at, m: n === 'r' ? null : midi(n), d: +l }; at += +l; return e; }); });
  const chords = s => s.trim().split(/\s*\|\s*/).map(c => c.trim().split(' ').map(midi)); // lowest note first

  // ---------- the pieces ----------
  // form = the order of the parts: which melody (s), who plays it (lead), who accompanies (with), and pauses (rest = bars)
  const PIECES = [
    { // Evening on the fjord: a slow waltz in D
      name: 'Kveld ved fjorden', beats: 3, spb: 60 / 80,
      parts: {
        A: { ch: chords('D3 A3 D4 F#4 | C#3 A3 C#4 E4 | B2 F#3 B3 D4 | G2 D3 G3 B3 | F#2 D3 A3 D4 | G2 D3 B3 D4 | E3 G3 B3 E4 | A2 E3 A3 C#4'),
          mel: bars('A4 1, D5 1, F#5 1 | E5 2, C#5 1 | D5 1.5, C#5 .5, B4 1 | B4 2, G4 1 | A4 1, D5 1, E5 1 | D5 1.5, B4 .5, G4 1 | G4 1, B4 1, D5 1 | C#5 2, r 1') },
        A2: { ch: chords('D3 A3 D4 F#4 | C#3 A3 C#4 E4 | B2 F#3 B3 D4 | G2 D3 G3 B3 | F#2 D3 A3 D4 | G2 D3 B3 D4 | A2 E3 A3 C#4 | D3 A3 D4 F#4'),
          mel: bars('A4 1, D5 1, F#5 1 | E5 2, C#5 1 | D5 1.5, C#5 .5, B4 1 | B4 1, D5 1, G5 1 | F#5 1.5, E5 .5, D5 1 | G5 1.5, F#5 .5, E5 1 | E5 1, C#5 1, A4 1 | D5 3') },
        B: { ch: chords('B2 F#3 B3 D4 | F#2 C#3 A3 C#4 | G2 D3 G3 B3 | D3 A3 D4 F#4 | E3 B3 E4 G4 | B2 F#3 B3 D4 | G2 D3 G3 B3 | A2 E3 A3 C#4'),
          mel: bars('F#5 2, D5 1 | C#5 2, A4 1 | B4 1, D5 1, G5 1 | F#5 3 | G5 1.5, F#5 .5, E5 1 | D5 2, B4 1 | B4 1, C#5 1, D5 1 | E5 3') },
      },
      form: [{ s: 'A', with: ['harp', 'pad'] }, { s: 'A', lead: 'fiddle', with: ['harp', 'pad'] }, { s: 'A2', lead: 'fiddle', with: ['harp', 'pad'] }, { s: 'B', lead: 'flute', with: ['harp', 'pad'] }, { s: 'A2', lead: 'harp', with: ['pad'] }, { rest: 4 }, { s: 'B', lead: 'fiddle', with: ['harp', 'pad'], low: 1 }, { s: 'A', lead: 'flute', with: ['harp', 'pad'] }, { s: 'A2', lead: 'fiddle', second: 'flute', with: ['harp', 'pad'] }, { rest: 6 }],
    },
    { // A halling for Voss in G, with the raised fourth of the old fiddle tunes. One beat = an eighth
      name: 'Halling frå Lønavatnet', beats: 6, spb: 60 / 216,
      parts: {
        A: { ch: chords('G2 D3 G3 B3 | G2 D3 G3 B3 | A2 E3 A3 C#4 | D3 A3 D4 F#4 | G2 D3 G3 B3 | E3 B3 E4 G4 | D3 A3 D4 F#4 | G2 D3 G3 B3'),
          mel: bars('D5 2, B4 1, G4 2, B4 1 | D5 1, E5 1, D5 1, B4 3 | C#5 2, A4 1, C#5 2, E5 1 | D5 3, A4 3 | D5 2, B4 1, G4 2, B4 1 | E5 1, F#5 1, G5 1, E5 3 | F#5 2, D5 1, A4 1, B4 1, C#5 1 | B4 2, A4 1, G4 3') },
        B: { ch: chords('E3 B3 E4 G4 | E3 B3 E4 G4 | C3 G3 C4 E4 | G2 D3 G3 B3 | E3 B3 E4 G4 | A2 E3 A3 C#4 | D3 A3 D4 F#4 | G2 D3 G3 B3'),
          mel: bars('G5 2, F#5 1, E5 2, B4 1 | G5 1, F#5 1, E5 1, B4 3 | E5 2, D5 1, C5 2, G4 1 | D5 3, B4 3 | G5 2, F#5 1, E5 2, B4 1 | E5 1, C#5 1, E5 1, A5 3 | F#5 2, E5 1, D5 1, C#5 1, A4 1 | G4 6') },
      },
      form: [{ s: 'A', with: ['guitar'] }, { s: 'A', lead: 'fiddle', with: ['guitar', 'stomp'] }, { s: 'B', lead: 'fiddle', with: ['guitar', 'stomp'] }, { s: 'A', lead: 'guitar', with: ['jaw', 'stomp'] }, { s: 'B', lead: 'guitar', with: ['jaw', 'stomp'] }, { s: 'A', lead: 'flute', with: ['guitar', 'pad'] }, { s: 'B', lead: 'flute', with: ['guitar', 'pad'] }, { s: 'A', lead: 'fiddle', second: 'guitar', with: ['guitar', 'stomp', 'jaw'] }, { rest: 10 }],
    },
    { // By the lake below Fuji: koto and bamboo flute in the old scale A Bb D E F
      name: 'Kawasemi', beats: 4, spb: 60 / 58,
      parts: {
        A: { ch: chords('A2 E3 A3 E4 | D3 A3 D4 F4 | D3 A3 D4 F4 | A2 E3 A3 Bb3 | A2 E3 A3 E4 | F2 F3 A3 D4 | Bb2 F3 Bb3 D4 | A2 E3 A3 E4'),
          mel: bars('A4 1, Bb4 .5, A4 .5, E4 1, F4 .5, E4 .5 | D4 1, E4 .5, F4 .5, E4 2 | A4 1, D5 .5, Bb4 .5, A4 1, F4 .5, E4 .5 | F4 .5, E4 .5, D4 .5, Bb3 .5, A3 2 | E5 1, D5 .5, Bb4 .5, A4 1, Bb4 .5, A4 .5 | F4 1, A4 .5, Bb4 .5, A4 2 | D5 1, Bb4 .5, A4 .5, F4 1, D4 1 | A3 1, E4 1, A4 2') },
        B: { ch: chords('A2 E3 A3 E4 | D3 A3 D4 F4 | A2 E3 A3 E4 | Bb2 F3 Bb3 D4 | F2 F3 A3 D4 | D3 A3 D4 F4 | Bb2 F3 Bb3 D4 | A2 E3 A3 E4'),
          mel: bars('E5 3, F5 1 | E5 1, D5 2, Bb4 1 | A4 4 | r 1, Bb4 1, D5 1, F5 1 | A5 3, F5 1 | E5 .5, D5 2.5, Bb4 1 | A4 1, Bb4 1, F4 2 | A4 4') },
      },
      form: [{ s: 'A', with: ['bass'] }, { s: 'A', lead: 'koto', with: ['bass', 'rin'] }, { s: 'B', lead: 'shaku', with: ['ripple', 'pad', 'taiko'] }, { rest: 3 }, { s: 'A', lead: 'koto', second: 'shaku', with: ['bass', 'pad'] }, { s: 'B', lead: 'shaku', with: ['ripple', 'pad', 'rin'], low: 1 }, { s: 'A', lead: 'koto', with: ['bass', 'rin'] }, { rest: 5 }],
    },
    { // Along the coast road in California: easy-going, on a nylon guitar
      name: 'Coast Road', style: 'coast', beats: 4, spb: 60 / 94,
      parts: {
        A: { ch: chords('A2 E3 G#3 C#4 | F#2 E3 A3 C#4 | D3 A3 C#4 F#4 | E2 D3 G#3 B3 | A2 E3 G#3 C#4 | C#3 G#3 B3 E4 | D3 A3 C#4 F#4 | E2 D3 G#3 B3'),
          mel: bars('r .5, C#5 .5, E5 1, G#5 1.5, F#5 .5 | E5 2, C#5 2 | r .5, D5 .5, F#5 1, A5 1.5, G#5 .5 | F#5 1.5, E5 .5, D5 1, B4 1 | C#5 1.5, E5 .5, B4 1, C#5 1 | E5 3, G#4 1 | A4 1, C#5 1, F#5 1.5, E5 .5 | B4 4') },
        B: { ch: chords('D3 A3 C#4 F#4 | C#3 G#3 B3 E4 | B2 F#3 A3 D4 | A2 E3 G#3 C#4 | D3 A3 C#4 F#4 | C#3 G#3 B3 E4 | B2 F#3 A3 D4 | E2 D3 G#3 B3'),
          mel: bars('A5 1.5, F#5 .5, C#5 2 | G#5 1.5, E5 .5, B4 2 | F#5 1, D5 1, A4 1, B4 1 | C#5 4 | A5 1, G#5 .5, F#5 .5, E5 2 | G#5 1, E5 1, C#5 2 | D5 1, E5 1, F#5 1, A5 1 | G#5 4') },
      },
      form: [{ s: 'A', with: ['pick'] }, { s: 'A', lead: 'guitar', with: ['pick', 'shake'] }, { s: 'B', lead: 'flute', with: ['pick', 'shake', 'pad'] }, { s: 'A', lead: 'guitar', second: 'flute', with: ['pick', 'shake', 'pad'] }, { rest: 3 }, { s: 'B', lead: 'guitar', with: ['pick', 'pad'] }, { s: 'A', lead: 'flute', with: ['pick', 'shake'] }, { rest: 6 }],
    },
    { // A slow air for the Scottish links, over a drone
      name: 'Morning Haar', style: 'air', beats: 4, spb: 60 / 68,
      parts: {
        A: { ch: chords('D3 A3 D4 F#4 | D3 A3 D4 F#4 | G2 D3 G3 B3 | D3 A3 D4 F#4 | B2 F#3 B3 D4 | G2 D3 G3 B3 | A2 E3 A3 E4 | D3 A3 D4 F#4'),
          mel: bars('A4 1, D5 1.5, E5 .5, F#5 1 | E5 1, D5 1, B4 1, A4 1 | B4 1.5, D5 .5, B4 1, A4 1 | F#4 3, A4 1 | B4 1, D5 1.5, E5 .5, F#5 1 | A5 1.5, F#5 .5, E5 1, D5 1 | E5 1.5, F#5 .5, E5 1, B4 1 | D5 4') },
        B: { ch: chords('D3 A3 D4 F#4 | B2 F#3 B3 D4 | G2 D3 G3 B3 | A2 E3 A3 E4 | B2 F#3 B3 D4 | G2 D3 G3 B3 | A2 E3 A3 C#4 | D3 A3 D4 F#4'),
          mel: bars('F#5 1, A5 1.5, B5 .5, A5 1 | F#5 1, E5 1, D5 1, E5 1 | F#5 1.5, E5 .5, D5 1, B4 1 | A4 3, B4 1 | D5 1, E5 1, F#5 1, A5 1 | B5 1.5, A5 .5, F#5 1, E5 1 | D5 1, B4 1, E5 1, F#5 1 | D5 4') },
      },
      form: [{ s: 'A', with: ['drone', 'roll'] }, { s: 'A', lead: 'flute', with: ['drone', 'roll'] }, { s: 'B', lead: 'fiddle', with: ['drone', 'roll', 'pad'] }, { s: 'A', lead: 'fiddle', second: 'harp', with: ['drone', 'pad'] }, { rest: 3 }, { s: 'B', lead: 'flute', with: ['roll', 'pad'] }, { s: 'A', lead: 'harp', with: ['drone'] }, { rest: 6 }],
    },
    { // Barefoot on the island: a strummed ukulele, soft steel drums and a marimba
      name: 'Barefoot', style: 'isle', beats: 4, spb: 60 / 104,
      parts: {
        A: { ch: chords('F2 A4 C5 F5 | D2 A4 D5 F5 | A#2 A#4 D5 F5 | C2 G4 C5 E5 | F2 A4 C5 F5 | A2 A4 C5 E5 | A#2 A#4 D5 F5 | C2 G4 A#4 E5'),
          mel: bars('C5 .5, F5 1, A5 1, G5 .5, F5 1 | r .5, D5 1, F5 .5, A5 2 | A#5 .5, A5 1, G5 .5, F5 1, D5 1 | E5 .5, G5 1, C5 2.5 | C5 .5, F5 1, A5 1, C6 .5, A5 1 | G5 .5, E5 1, C5 .5, E5 2 | D5 .5, F5 1, A#5 .5, A5 1, G5 1 | r .5, G5 .5, A5 .5, G5 .5, E5 1, G5 1') },
        B: { ch: chords('A#2 A#4 D5 F5 | F2 A4 C5 F5 | C2 G4 C5 E5 | F2 A4 C5 F5 | A#2 A#4 D5 F5 | A2 A4 C5 E5 | G2 G4 A#4 D5 | C2 G4 A#4 E5'),
          mel: bars('D6 1.5, A#5 .5, F5 1, A#5 1 | C6 1.5, A5 .5, F5 2 | E5 .5, G5 1, A#5 .5, G5 1, E5 1 | F5 1, A5 .5, C6 .5, A5 2 | D6 1.5, C6 .5, A#5 1, F5 1 | E5 .5, A5 1, C6 .5, A5 2 | A#5 .5, A5 .5, G5 1, D5 1, G5 1 | E5 1, G5 1, C5 2') },
      },
      form: [{ s: 'A', with: ['uke'] }, { s: 'A', lead: 'mari', with: ['uke', 'low', 'shake'] }, { s: 'B', lead: 'pan', with: ['uke', 'low', 'shake'] }, { s: 'A', lead: 'pan', second: 'mari', with: ['uke', 'low', 'shake', 'pad'] }, { rest: 3 }, { s: 'B', lead: 'flute', with: ['uke', 'low', 'pad'] }, { s: 'A', lead: 'mari', with: ['uke', 'low', 'shake'] }, { rest: 6 }],
    },
    { // Up on the alp: an unhurried laendler for alphorn, fiddle and harp
      name: 'Alpenrose', beats: 3, spb: 60 / 108,
      parts: {
        A: { ch: chords('F2 C3 A3 C4 | F2 C3 A3 C4 | C3 G3 A#3 E4 | F2 C3 A3 C4 | A#2 F3 A#3 D4 | F2 C3 A3 C4 | C3 G3 A#3 E4 | F2 C3 A3 C4'),
          mel: bars('C5 1, F4 1, A4 1 | C5 2, A4 1 | G4 1, A#4 1, E5 1 | C5 3 | D5 1, F5 1, D5 1 | C5 1.5, A4 .5, F4 1 | G4 1, C5 1, E4 1 | F4 3') },
        B: { ch: chords('A#2 F3 A#3 D4 | A#2 F3 A#3 D4 | F2 C3 A3 C4 | F2 C3 A3 C4 | G2 D3 A#3 D4 | C3 G3 C4 E4 | F2 C3 A3 C4 | C3 G3 A#3 E4'),
          mel: bars('F5 1, D5 1, A#4 1 | D5 1.5, F5 .5, D5 1 | C5 1, F5 1, A5 1 | F5 2, C5 1 | A#4 1, D5 1, G5 1 | E5 1, G5 1, E5 1 | F5 1.5, E5 .5, C5 1 | D5 1, E5 1, G4 1') },
        C: { ch: chords('F2 C3 F3 A3 | F2 C3 F3 A3 | A#2 F3 A#3 D4 | F2 C3 A3 C4 | F2 C3 F3 A3 | D3 A3 D4 F4 | C3 G3 A#3 E4 | F2 C3 A3 C4'),
          mel: bars('F3 1, C4 2 | F4 3 | D4 1, C4 2 | A3 3 | F3 1, C4 1, F4 1 | A4 3 | G4 1, E4 1, C4 1 | F4 3') },
      },
      form: [{ s: 'C', lead: 'horn', with: ['pad'] }, { s: 'A', lead: 'harp', with: ['oom'] }, { s: 'A', lead: 'fiddle', with: ['oom', 'pad'] }, { s: 'B', lead: 'fiddle', second: 'harp', with: ['oom'] }, { s: 'A', lead: 'flute', with: ['harp', 'pad'] }, { rest: 3 }, { s: 'C', lead: 'horn', with: ['harp', 'pad'] }, { s: 'B', lead: 'flute', with: ['oom', 'pad'] }, { s: 'A', lead: 'fiddle', second: 'flute', with: ['oom', 'pad'] }, { rest: 6 }],
    },
    { // Weightless: slow chords, glass tones and far-off bells
      name: 'Earthrise', style: 'space', beats: 4, spb: 60 / 54,
      parts: {
        A: { ch: chords('D2 A3 C#4 F#4 | E2 B3 D4 G#4 | D2 A3 C#4 F#4 | B2 F#3 A3 E4 | G2 D3 B3 F#4 | A2 E3 B3 C#4 | G2 D3 A3 B3 | A2 E3 A3 D4'),
          mel: bars('r 1, F#5 3 | G#5 1.5, F#5 2.5 | r 2, C#5 2 | E5 4 | r 1, B5 2, A5 1 | E5 4 | r 1, D5 1, F#5 2 | E5 4') },
        B: { ch: chords('B2 F#3 D4 A4 | G2 D3 B3 F#4 | D2 A3 F#4 C#5 | A2 E3 C#4 B4 | B2 F#3 D4 A4 | G2 D3 B3 F#4 | E2 B3 G4 D5 | A2 E3 D4 B4'),
          mel: bars('A5 2, F#5 2 | B5 3, A5 1 | F#5 4 | r 1, C#5 1, E5 2 | D5 2, F#5 2 | A5 1.5, B5 2.5 | G5 2, D5 2 | E5 4') },
      },
      form: [{ s: 'A', with: ['pad'] }, { s: 'A', lead: 'glass', with: ['pad', 'drops'] }, { s: 'B', lead: 'glass', with: ['pad', 'drops', 'low'] }, { rest: 2 }, { s: 'A', lead: 'shaku', with: ['pad', 'low'] }, { s: 'B', lead: 'harp', with: ['pad', 'drops', 'low'] }, { rest: 5 }],
    },
  ];

  // ---------- instruments. ctx may also be an offline one, for testing ----------
  function band(ctx, out, send) {
    const store = {}, sr = ctx.sampleRate, noise = ctx.createBuffer(1, sr * 2, sr); { const a = noise.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
    const to = (node, wet = .3, pan = 0) => { const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (p.pan) p.pan.value = pan; const w = ctx.createGain(); w.gain.value = wet; node.connect(p); p.connect(out); p.connect(w); w.connect(send); };
    const env = (t, a, peak, d, rel, hold = .85) => { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(peak * hold, t + a, Math.max(.05, d * .4)); g.gain.setTargetAtTime(.0001, t + Math.max(a, d), rel); return g; };
    const osc = (type, f, t, end) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.start(t); o.stop(end); return o; };
    const filt = (type, f, q = .7, gain = 0) => { const l = ctx.createBiquadFilter(); l.type = type; l.frequency.value = f; l.Q.value = q; l.gain.value = gain; return l; };
    const vib = (os, t, end, rate, cents, delay) => { const l = osc('sine', rate, t, end), g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.setValueAtTime(0, t + delay); g.gain.linearRampToValueAtTime(cents, t + delay + .5); l.connect(g); os.forEach(o => g.connect(o.detune)); };
    const chain = (...n) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; };
    // a plucked string: a short burst of noise running round a delay line that slowly darkens it
    const KIND = { harp: [.3, .9962, 2.8, .28], guitar: [.5, .9955, 2, .16], koto: [.78, .9968, 2.6, .1], bass: [.34, .9972, 3.2, .2] };
    function string(kind, m) {
      const key = kind + m; if (store[key]) return store[key]; const [bright, keep, len, pick] = KIND[kind], f = hz(m), P = Math.max(8, Math.floor(sr / f + .5)), n = Math.floor(sr * len), b = ctx.createBuffer(1, n, sr), a = b.getChannelData(0), ring = new Float32Array(P);
      let lp = 0; for (let i = 0; i < P; i++) { lp += (Math.random() * 2 - 1 - lp) * bright; ring[i] = lp; } const c = Math.max(1, Math.round(P * pick)), src = ring.slice(); for (let i = 0; i < P; i++) ring[i] = src[i] - src[(i + P - c) % P] * .8; let mean = 0; for (const v of ring) mean += v / P; for (let i = 0; i < P; i++) ring[i] -= mean;
      const damp = Math.pow(keep, 220 / Math.max(110, f) * 1.2); let j = 0, top = 0; for (let i = 0; i < n; i++) { const k = (j + 1) % P, v = ring[j]; a[i] = v; ring[j] = damp * .5 * (v + ring[k]); j = k; top = Math.max(top, Math.abs(v)); }
      const tail = sr * .3 | 0; for (let i = 0; i < n; i++) a[i] *= .9 / top * Math.min(1, i / 40) * (i > n - tail ? (n - i) / tail : 1); return store[key] = { b, rate: f / (sr / (P - .5)) };
    }
    const pluck = (kind, wet, pan, loud, bend) => (t, m, d, v) => { const s = string(kind, m), n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = s.b; n.playbackRate.value = s.rate; if (bend) { n.playbackRate.setValueAtTime(s.rate * 1.014, t); n.playbackRate.exponentialRampToValueAtTime(s.rate, t + .07); if (d > 1.2) { const l = osc('sine', 5.2, t + .3, t + 2.4), k = ctx.createGain(); k.gain.value = s.rate * .006; l.connect(k).connect(n.playbackRate); } } g.gain.value = v * loud; n.connect(g); to(g, wet, pan + any(-.08, .08)); n.start(t); };
    const breath = (t, d, v, f, q) => { const n = ctx.createBufferSource(), l = filt('bandpass', f, q), g = env(t, .05, v, d, .09, .7); n.buffer = noise; n.loop = true; n.start(t, Math.random()); n.stop(t + d + .6); return chain(n, l, g); };
    const I = {
      harp: pluck('harp', .38, -.18, 1.5), guitar: pluck('guitar', .22, .16, 1.7), koto: pluck('koto', .34, -.1, 2.3, true), bass: pluck('bass', .3, .1, 1.5),
      flute(t, m, d, v) { const f = hz(m), e = t + d + .7, a = osc('sine', f, t, e), b = osc('triangle', f * 2, t, e), k = ctx.createGain(), g = env(t, .07, v * .62, d * .94, .09); k.gain.value = .07; a.connect(g); chain(b, k, g); vib([a, b], t, e, 5, 11, .3); to(g, .5, .12); to(breath(t, d * .9, v * .035, f * 2, 1.6), .4, .12); },
      shaku(t, m, d, v) { // slides up to the note, then a slow, widening vibrato and a breathy tail
        const f = hz(m), e = t + d + 1.1, a = osc('sine', f, t, e), b = osc('sine', f * 2, t, e), c = osc('triangle', f, t, e), kb = ctx.createGain(), kc = ctx.createGain(), g = env(t, .13, v * .6, d * .92, .17, .9); kb.gain.value = .13; kc.gain.value = .1;
        for (const o of [a, b, c]) { o.detune.setValueAtTime(-95, t); o.detune.linearRampToValueAtTime(0, t + .16); if (d > 1.4) o.detune.setTargetAtTime(-60, t + d, .16); } a.connect(g); chain(b, kb, g); chain(c, kc, g); vib([a, b, c], t, e, 4.5, 26, Math.min(.8, d * .4)); to(g, .65, .15); to(breath(t, d, v * .1, f * 1.5, .9), .6, .15); },
      fiddle(t, m, d, v) { // two bowed strings, one of them now and then the open string below
        const f = hz(m), e = t + d + .5, a = osc('sawtooth', f, t, e), b = osc('sawtooth', f, t, e), g = env(t, .075, v * .3, d * .97, .06, .9), l = filt('lowpass', 2300, .5), p = filt('peaking', 520, 1.1, 5), q = filt('peaking', 2500, 1.6, 4), h = filt('highpass', 190); a.detune.value = -4; b.detune.value = 5; vib([a, b], t, e, 5.6, 13, .22); a.connect(l); b.connect(l); chain(l, p, q, h, g); to(g, .5, -.12);
        if (d >= 1.4 && m > 66) { const low = [67, 62].find(n => n < m - 4 && [0, 3, 4, 5, 7, 8, 9].includes((m - n) % 12)); if (low) { const o = osc('sawtooth', hz(low), t, e), k = env(t, .1, v * .075, d, .08); chain(o, filt('lowpass', 1500, .5), k); to(k, .5, -.12); } } },
      pad(t, ms, d, v) { for (const m of ms) { const e = t + d + 2.6, a = osc('triangle', hz(m), t, e), b = osc('triangle', hz(m), t, e), g = env(t, d * .4, v * .16, d, .6, .95); a.detune.value = -6; b.detune.value = 6; const l = filt('lowpass', 780, .4); a.connect(l); b.connect(l); l.connect(g); to(g, .7, any(-.3, .3)); } },
      jaw(t, m, d, v, form) { const f = hz(m), e = t + .5, a = osc('sawtooth', f, t, e), g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v * 3.4, t + .006); g.gain.exponentialRampToValueAtTime(.001, t + .42); for (const [k, q, w] of [[1, 9, 1], [2.4, 11, .55]]) { const b = filt('bandpass', form * k, q), x = ctx.createGain(); b.frequency.setValueAtTime(form * k * .72, t); b.frequency.linearRampToValueAtTime(form * k, t + .09); x.gain.value = w; chain(a, b, x, g); } to(g, .2, .22); },
      stomp(t, m, d, v) { const o = osc('sine', 95, t, t + .25), g = ctx.createGain(); o.frequency.exponentialRampToValueAtTime(46, t + .1); g.gain.setValueAtTime(v * .5, t); g.gain.exponentialRampToValueAtTime(.001, t + .2); o.connect(g); to(g, .12); },
      taiko(t, m, d, v) { const o = osc('sine', 118, t, t + 1.3), g = ctx.createGain(), n = breath(t, .03, v * .22, 260, .6); o.frequency.exponentialRampToValueAtTime(58, t + .16); g.gain.setValueAtTime(v * .7, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.2); o.connect(g); to(g, .6); to(n, .5); },
      pan(t, m, d, v) { // steel drum: a round note with a shimmer an octave and a twelfth above
        const f = hz(m), e = t + 1.7, g = ctx.createGain(); g.gain.value = 1; for (const [k, w, l] of [[1, .5, 1.1], [2.005, .3, .75], [2.99, .13, .4], [4.02, .06, .22]]) { const o = osc('sine', f * k, t, e), h = ctx.createGain(); h.gain.setValueAtTime(.0001, t); h.gain.linearRampToValueAtTime(v * w * .8, t + .008 + k * .003); h.gain.exponentialRampToValueAtTime(.0004, t + l); o.detune.setValueAtTime(14, t); o.detune.linearRampToValueAtTime(0, t + .09); chain(o, h, g); } to(g, .34, .2); },
      mari(t, m, d, v) { const f = hz(m), e = t + .9, g = ctx.createGain(); g.gain.value = 1; for (const [k, w, l] of [[1, .62, .55], [3.93, .2, .12], [9.3, .05, .04]]) { const o = osc('sine', f * k, t, e), h = ctx.createGain(); h.gain.setValueAtTime(.0001, t); h.gain.linearRampToValueAtTime(v * w, t + .004); h.gain.exponentialRampToValueAtTime(.0004, t + l); chain(o, h, g); } to(g, .22, -.24); },
      // an alphorn: a dark, wooden brass note that opens slowly
      horn(t, m, d, v) { const f = hz(m), e = t + d + .8, a = osc('sawtooth', f, t, e), b = osc('triangle', f, t, e), l = filt('lowpass', 420, .8), g = env(t, .12, v * .62, d * .92, .16, .92); l.frequency.setValueAtTime(320, t); l.frequency.linearRampToValueAtTime(980, t + .3); l.frequency.setTargetAtTime(520, t + d, .2); for (const o of [a, b]) { o.detune.setValueAtTime(-45, t); o.detune.linearRampToValueAtTime(0, t + .11); } vib([a, b], t, e, 4.4, 7, .6); a.connect(l); b.connect(l); l.connect(g); to(g, .85, .05); },
      // rubbed glass: pure tones that swell and hang
      glass(t, m, d, v) { const f = hz(m), e = t + d + 3.4, g = env(t, Math.min(.5, d * .4), v * .5, d, .85, .9); for (const [k, w, c] of [[1, 1, 0], [1, .5, 7], [2, .22, -4], [3, .06, 3]]) { const o = osc('sine', f * k, t, e), h = ctx.createGain(); h.gain.value = w; o.detune.value = c; chain(o, h, g); } to(g, .95, any(-.35, .35)); },
      shaker(t, m, d, v) { const n = breath(t, .03, v * .1, 6500, .8); to(n, .1, .3); },
      drone(t, m, d, v) { for (const [k, w] of [[m, 1], [m + 7, .7], [m + 12, .5]]) { const e = t + d + 1.5, a = osc('sawtooth', hz(k), t, e), g = env(t, .5, v * .1 * w, d, .4, 1); a.detune.value = (k - m) * .4 - 3; chain(a, filt('lowpass', 620, .8), g); to(g, .4, (k - m) / 20 - .3); } },
      rin(t, m, d, v) { for (const [k, w, l] of [[1, 1, 5], [2.76, .42, 3], [5.4, .16, 1.6]]) { const o = osc('sine', hz(m) * k, t, t + l), g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v * .22 * w, t + .008); g.gain.exponentialRampToValueAtTime(.0002, t + l); o.connect(g); to(g, .7, .3); } },
    };
    return { I, to, env, osc, filt, chain, noise, breath };
  }

  // One bar of a piece, starting at t
  function bar(P, B, part, n, t) {
    const S = P.parts[part.s], I = B.I, b = P.spb, L = P.beats, ch = S.ch[n], on = k => part.with.includes(k), hum = () => any(-.007, .009), v = () => any(.86, 1.06), late = n === 7;
    if (P.beats === 3) {
      if (on('harp')) [0, 1, 2, 3, 2, 1].forEach((k, i) => I.harp(t + i * b / 2 + hum(), ch[k] + (i === 3 && n % 2 ? 12 : 0), 1, (i ? .2 : .3) * v()));
      if (on('oom')) { I.bass(t + hum(), n % 2 ? ch[1] : ch[0], 1, .4 * v()); for (const k of [1, 2]) ch.slice(1).forEach((m, i) => I.guitar(t + k * b + i * .01 + hum(), m, 1, (k > 1 ? .13 : .18) * v())); }
      if (on('pad')) I.pad(t, [ch[0] + 12, ch[2], ch[3]], b * L, .5);
    } else if (P.beats === 6) {
      if (on('guitar')) { I.guitar(t + hum(), ch[0], 1, .4 * v()); I.guitar(t + 3 * b + hum(), ch[1], 1, .28 * v()); for (const [k, w] of [[1, .13], [2, .2], [4, .13], [5, .21]]) ch.slice(2).forEach((m, i) => I.guitar(t + k * b + i * .012 + hum(), m, 1, w * v())); }
      if (on('stomp')) { I.stomp(t, 0, 0, .5); I.stomp(t + 3 * b, 0, 0, .3); }
      if (on('jaw')) [0, 1, 2, 3, 4, 5].forEach(k => I.jaw(t + k * b + hum(), 43, 1, (k % 3 ? .2 : .34) * v(), [620, 860, 1080, 760, 1240, 940][(k + n * 2) % 6]));
      if (on('pad')) I.pad(t, [ch[0] + 12, ch[2], ch[3]], b * L, .36);
    } else if (P.style === 'coast') {
      if (on('pick')) { I.bass(t + hum(), ch[0], 1, .4 * v()); I.bass(t + 2.5 * b + hum(), n % 2 ? ch[0] : ch[1], 1, .24 * v()); for (const [k, w] of [[1, .2], [1.5, .15], [2.5, .2], [3.5, .19]]) ch.slice(1).forEach((m, i) => I.guitar(t + k * b + i * .01 + hum(), m, 1, w * v())); }
      if (on('shake')) for (let k = 0; k < 8; k++) I.shaker(t + k * b / 2 + hum(), 0, 0, (k % 2 ? .5 : .28) * v());
      if (on('pad')) I.pad(t, [ch[1], ch[2], ch[3]], b * L, .32);
    } else if (P.style === 'isle') { // down, down-up, up-down-up
      if (on('uke')) for (const [k, up, w] of [[0, 0, .3], [1, 0, .22], [1.5, 1, .15], [2.5, 1, .2], [3, 0, .23], [3.5, 1, .14]]) (up ? [...ch.slice(1)].reverse() : ch.slice(1)).forEach((m, i) => I.guitar(t + k * b + i * .014 + hum(), m, .4, w * v() * (up && i > 1 ? .7 : 1)));
      if (on('low')) for (const [k, m, w] of [[0, 0, .42], [1.5, 7, .26], [2.5, n % 2 ? 7 : 0, .32]]) I.bass(t + k * b + hum(), ch[0] + m, 1, w * v());
      if (on('shake')) for (let k = 0; k < 8; k++) I.shaker(t + k * b / 2 + hum(), 0, 0, (k % 2 ? .24 : .4) * v());
      if (on('pad')) I.pad(t, [ch[0] + 24, ch[1], ch[2]], b * L, .28);
    } else if (P.style === 'space') {
      if (on('pad')) { I.pad(t, ch.slice(1), b * L * 1.06, .62); if (n % 2 === 0) I.drone(t, ch[0] < 40 ? ch[0] : ch[0] - 12, b * L * 1.9, .12); } if (on('low')) I.bass(t + hum(), ch[0], 1, .3 * v());
      if (on('drops')) for (let k = 0; k < 8; k++) if (Math.random() < .62) I.rin(t + (k + any(0, .4)) * b / 2, ch[1 + (k * 2 + n) % 3] + (k % 3 ? 24 : 12), 0, .16 * v());
    } else if (P.style === 'air') {
      if (on('drone')) I.drone(t, 38, b * L, .3); if (on('roll')) [0, 1, 2, 3, 2, 1, 2, 3].forEach((k, i) => I.harp(t + i * b / 2 + hum(), ch[k], 1, (i ? .17 : .28) * v())); if (on('pad')) I.pad(t, [ch[0] + 12, ch[2], ch[3]], b * L, .4);
    } else {
      if (on('bass')) { I.bass(t + hum(), ch[0], 2, .42 * v()); I.koto(t + b * 2 + hum(), ch[1], 1, .16 * v()); if (n % 2) I.koto(t + b * 3 + hum(), ch[2], 1, .13 * v()); }
      if (on('ripple')) [0, 1, 2, 3, 2, 3, 2, 1].forEach((k, i) => { if (i % 4 === 3 && Math.random() < .35) return; I[i ? 'koto' : 'bass'](t + i * b / 2 + hum(), ch[k] + (i > 3 && k === 3 ? 12 : 0), 1, (i ? .15 : .34) * v()); });
      if (on('pad')) I.pad(t, [ch[0], ch[1]], b * L, .5);
      if (on('taiko') && n % 4 === 0) { I.taiko(t, 0, 0, .34); if (n) I.taiko(t + b * 2.5, 0, 0, .18); }
      if (on('rin') && n % 4 === 3) I.rin(t + b * 2, 81, 0, .3);
      if (late && part.lead) [57, 58, 62, 64, 65, 69, 70, 74, 76].forEach((m, i) => I.koto(t + b * 2.6 + i * .062, m, 1, .07 + i * .012)); // a sweep across the strings
    }
    const GAIN = { fiddle: .52, flute: .48, shaku: .42, harp: .5, guitar: .66, koto: .8, pan: .5, mari: .62, horn: .33, glass: .4 };
    const sing = (who, up, k) => S.mel[n].forEach(e => { if (e.m === null) return; const T = t + e.at * b + hum(), m = e.m + up; I[who](T, m, e.d * b, GAIN[who] * k * (e.at ? .92 : 1.04) * v());
      if (e.d * b > .45 && Math.random() < (P.beats === 6 && who === 'fiddle' ? .34 : who === 'koto' ? .16 : P.style === 'air' && who !== 'harp' ? .3 : 0)) I[who](T - .055, m + (P.beats === 4 && !P.style ? 1 : 2), .05, GAIN[who] * k * .5); }); // grace notes
    if (part.lead) sing(part.lead, part.low ? -12 : 0, 1); if (part.second) sing(part.second, part.second === 'flute' ? 12 : part.second === 'shaku' ? 0 : -12, .42);
  }
  // Every bar in turn: { part, n } or a pause. Goes on for ever
  function* score(P) { for (;;) for (const part of P.form) for (let n = 0; n < (part.rest || 8); n++) yield part.rest ? null : { part, n }; }

  function room(ctx, secs = 2.7) { const n = ctx.sampleRate * secs | 0, b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const a = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const k = i / n; l += (Math.random() * 2 - 1 - l) * (.62 - .5 * k); a[i] = l * Math.pow(1 - k, 2.6); } } const v = ctx.createConvolver(); v.buffer = b; return v; }

  // ---------- birds, insects and other company ----------
  function nature(ctx, B) {
    const { osc, filt, chain, to, breath } = B, put = (g, wet, pan) => to(g, wet, pan), blip = (t, pts, d, v, type, pan, wet = .5) => { // a tone that follows [time, pitch] points
      const o = osc(type, pts[0][1], t, t + d + .05), g = ctx.createGain(); o.frequency.setValueAtTime(pts[0][1], t); for (const [k, f] of pts.slice(1)) o.frequency.linearRampToValueAtTime(f, t + k); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.03, d * .25)); g.gain.setValueAtTime(v, t + d * .7); g.gain.linearRampToValueAtTime(.0001, t + d); o.connect(g); return put(g, wet, pan), o; };
    const P = () => any(-.8, .8);
    return {
      gull(t) { const p = P(), v = any(.02, .05), n = 2 + Math.random() * 3 | 0; for (let i = 0; i < n; i++) { const d = any(.3, .42), s = t + i * .5, f = any(.94, 1.06); for (const [k, w] of [[1, 1], [2, .5], [3, .25]]) blip(s, [[0, 880 * f * k], [d * .3, 1420 * f * k], [d, 940 * f * k]], d, v * w, 'sine', p, .7); } },
      songbird(t) { const p = P(), v = any(.012, .03), base = any(3000, 4300), n = 4 + Math.random() * 6 | 0; for (let i = 0; i < n; i++) { const f = base * any(.86, 1.2), s = t + i * any(.1, .15); blip(s, [[0, f], [.04, f * any(1.05, 1.3)], [.08, f * any(.8, 1)]], .085, v, 'sine', p); } },
      cuckoo(t) { const p = P(), v = .028; for (let i = 0; i < 3; i++) { blip(t + i * 1.35, [[0, 690], [.2, 680]], .22, v, 'sine', p, .8); blip(t + i * 1.35 + .34, [[0, 550], [.3, 540]], .32, v, 'sine', p, .8); } },
      sheep(t) { const p = P(), d = any(.5, .85), e = t + d + .1, o = osc('sawtooth', any(270, 330), t, e), l = osc('sine', 11, t, e), k = ctx.createGain(), g = ctx.createGain(); k.gain.value = 26; l.connect(k).connect(o.frequency); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.045, t + .07); g.gain.setValueAtTime(.04, t + d * .75); g.gain.linearRampToValueAtTime(.0001, t + d); for (const [f, q] of [[760, 5], [1500, 6]]) chain(o, filt('bandpass', f, q), g); put(g, .6, p); },
      bell(t) { const p = P(), n = 2 + Math.random() * 4 | 0, f = any(620, 860); for (let i = 0; i < n; i++) for (const [k, w, l] of [[1, 1, .5], [1.52, .6, .35], [2.31, .35, .2]]) { const s = t + i * any(.3, .55), o = osc('triangle', f * k, s, s + l), g = ctx.createGain(); g.gain.setValueAtTime(.016 * w, s); g.gain.exponentialRampToValueAtTime(.0002, s + l); o.connect(g); put(g, .6, p); } },
      uguisu(t) { // the Japanese bush warbler: one long whistle that swells, then "ho-ke-kyo"
        const p = P(), v = any(.03, .05), o = osc('sine', 1620, t, t + 1.1), g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .85); g.gain.linearRampToValueAtTime(.0001, t + .98); o.connect(g); put(g, .8, p); blip(t + 1.04, [[0, 2200], [.06, 3350]], .09, v, 'sine', p, .8); blip(t + 1.16, [[0, 3900], [.05, 2500]], .08, v, 'sine', p, .8); blip(t + 1.27, [[0, 2050], [.09, 2700], [.24, 1750]], .26, v, 'sine', p, .8); },
      shishi(t) { // a bamboo pipe fills with water, tips over and knocks on a stone
        const p = any(-.5, .5); put(breath(t, 1.3, .025, 1500, 1.4), .3, p); for (const [f, w, l] of [[395, 1, .16], [910, .5, .08], [1650, .22, .04]]) { const s = t + 1.7, o = osc('sine', f, s, s + l + .05), g = ctx.createGain(); g.gain.setValueAtTime(.13 * w, s); g.gain.exponentialRampToValueAtTime(.0003, s + l); o.connect(g); put(g, .75, p); } },
      furin(t) { const p = P(), n = 2 + Math.random() * 4 | 0, f = any(2300, 2700); for (let i = 0; i < n; i++) for (const [k, w, l] of [[1, 1, 1.7], [2.42, .35, .9]]) { const s = t + i * any(.16, .5), o = osc('sine', f * k, s, s + l), g = ctx.createGain(); g.gain.setValueAtTime(.0001, s); g.gain.linearRampToValueAtTime(.012 * w, s + .004); g.gain.exponentialRampToValueAtTime(.0001, s + l); o.connect(g); put(g, .7, p); } },
      higurashi(t) { const p = P(), v = any(.006, .012), n = 16; for (let i = 0; i < n; i++) { const k = i / n, s = t + i * (.115 + k * .05), f = 4350 - 520 * k; blip(s, [[0, f], [.07, f * .985]], .085, v * Math.sin(Math.PI * Math.min(1, k * 1.5 + .12)) * (1 - k * .5), 'triangle', p); } },
      cricket(t) { const p = P(), v = any(.004, .009), f = any(4100, 4700), n = 3 + Math.random() * 5 | 0; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) blip(t + i * .42 + j * .045, [[0, f], [.03, f]], .034, v, 'sine', p, .2); },
      lark(t) { const p = P(), v = any(.01, .02), n = 22 + Math.random() * 16 | 0; let f = 3400; for (let i = 0; i < n; i++) { f = Phys.clamp(f + any(-600, 600), 2700, 5200); blip(t + i * .085, [[0, f], [.03, f * any(1.02, 1.2)], [.06, f * any(.85, 1)]], .068, v * Math.min(1, (n - i) / 6, (i + 1) / 5), 'sine', p); } }, // a skylark, high up
      seal(t) { const p = P(), n = 3 + Math.random() * 4 | 0; for (let i = 0; i < n; i++) { const s = t + i * any(.38, .5), d = any(.2, .3), o = osc('sawtooth', any(150, 190), s, s + d + .1), g = ctx.createGain(); g.gain.setValueAtTime(.0001, s); g.gain.linearRampToValueAtTime(.05, s + .03); g.gain.linearRampToValueAtTime(.0001, s + d); for (const [f, q] of [[520, 4], [1150, 5]]) chain(o, filt('bandpass', f, q), g); put(g, .8, p); } }, // sea lions on the rocks
      coqui(t) { const p = P(), v = any(.008, .02), n = 2 + Math.random() * 3 | 0; for (let i = 0; i < n; i++) { const s = t + i * any(.95, 1.15); blip(s, [[0, 1180], [.09, 1190]], .1, v, 'sine', p); blip(s + .15, [[0, 1900], [.14, 2350]], .16, v * 1.2, 'sine', p); } }, // a small tree frog in the evening
      islander(t) { const p = P(), v = any(.014, .028), f = any(1500, 1900); [[0, 1, 1.18], [.24, 1.3, 1.1], [.46, 1.3, 1.1], [.74, .86, 1.45]].forEach(([d, a, b]) => blip(t + d, [[0, f * a], [.08, f * b], [.17, f * a * .95]], .18, v, 'sine', p)); }, // a whistling bird
      parrot(t) { const p = P(), n = 2 + Math.random() * 2 | 0; for (let i = 0; i < n; i++) { const s = t + i * any(.26, .36), f = any(1050, 1400); for (const [k, w] of [[1, 1], [1.51, .6], [2.04, .5]]) blip(s, [[0, f * k * .8], [.05, f * k * 1.15], [.16, f * k * .7]], .17, .012 * w, 'square', p); } },
      marmot(t) { const p = P(), v = any(.012, .024), n = 1 + Math.random() * 4 | 0; for (let i = 0; i < n; i++) blip(t + i * any(.34, .42), [[0, 2700], [.05, 3150], [.13, 2650]], .15, v, 'sine', p, .9); }, // a marmot's whistle
      cow(t) { const p = P(), d = any(.9, 1.5), e = t + d + .1, f0 = any(120, 150), o = osc('sawtooth', f0, t, e), g = ctx.createGain(), l = filt('lowpass', 700, .8); o.frequency.setValueAtTime(f0 * .86, t); o.frequency.linearRampToValueAtTime(f0 * 1.16, t + d * .35); o.frequency.linearRampToValueAtTime(f0 * .8, t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.034, t + .16); g.gain.setValueAtTime(.03, t + d * .65); g.gain.linearRampToValueAtTime(.0001, t + d); for (const [f, q] of [[330, 3], [800, 4]]) chain(o, filt('bandpass', f, q), l); l.connect(g); put(g, .85, p); },
      chime(t) { const p = any(-.4, .4), f = any(280, 330); for (let i = 0; i < 5; i++) for (const [k, w, l] of [[1, 1, 2.4], [2.02, .5, 1.6], [2.74, .3, 1.1]]) { const s = t + i * 1.25, o = osc('sine', f * k, s, s + l), g = ctx.createGain(); g.gain.setValueAtTime(.0001, s); g.gain.linearRampToValueAtTime(.014 * w, s + .01); g.gain.exponentialRampToValueAtTime(.0001, s + l); o.connect(g); put(g, 1, p); } }, // the chapel, far away
      radio(t) { const p = any(-.3, .3), d = any(.5, 1.2); blip(t, [[0, 2475], [.2, 2475]], .2, .007, 'sine', p, .15); const n = breath(t + .25, d, .012, 1900, 2.2), k = ctx.createGain(), l = osc('square', any(4, 7), t, t + d + 1); k.gain.value = .5; const a = ctx.createGain(); a.gain.value = .5; l.connect(a).connect(k.gain); n.connect(k); put(k, .1, p); blip(t + .4 + d, [[0, 2525], [.2, 2525]], .2, .007, 'sine', p, .15); }, // somebody at base, on the radio
      ping(t) { const p = P(), f = any(520, 980); for (let i = 0; i < 3; i++) blip(t + i * .7, [[0, f], [.3, f * .985]], .36, .013 / (i * 1.6 + 1), 'sine', p, 1); },
      owl(t) { const p = P(); for (const [k, d] of [[0, .3], [.7, .16], [.95, .5]]) blip(t + k, [[0, 385], [d, 365]], d, .035, 'sine', p, .8); },
    };
  }
  // Chance per second of hearing each. Birds keep quiet in bad weather, evening singers wait for the evening
  const DAY = k => .25 + .75 * Phys.clamp((.86 - k) * 5, 0, 1), EVE = k => Phys.clamp((k - .68) * 5, 0, 1);
  const LIFE = [
    [['gull', .075, DAY], ['songbird', .05, DAY], ['cricket', .16, EVE]],
    [['songbird', .13, DAY], ['cuckoo', .02, DAY], ['sheep', .035, DAY], ['bell', .06, () => 1], ['cricket', .14, EVE], ['owl', .02, EVE]],
    [['uguisu', .06, DAY], ['songbird', .04, DAY], ['shishi', .03, () => 1], ['furin', .03, () => 1], ['higurashi', .07, k => Phys.clamp((k - .5) * 4, 0, 1)], ['cricket', .1, EVE]],
    [['gull', .07, DAY], ['seal', .045, () => 1], ['songbird', .05, DAY], ['cricket', .14, EVE]],
    [['lark', .055, DAY], ['gull', .07, DAY], ['sheep', .012, DAY], ['owl', .01, EVE]],
    [['islander', .08, DAY], ['parrot', .03, DAY], ['gull', .03, DAY], ['songbird', .04, DAY], ['coqui', .13, EVE], ['cricket', .1, EVE]],
    [['bell', .14, () => 1], ['cow', .025, DAY], ['marmot', .03, DAY], ['songbird', .06, DAY], ['cuckoo', .012, DAY], ['chime', .008, () => 1], ['cricket', .1, EVE]],
    [['radio', .035, () => 1], ['ping', .03, () => 1]],
  ];
  // Short tunes when something good or bad happens, in each course's own scale and instrument
  const TUNE = [
    { who: 'harp', up: [74, 78, 81, 86], ok: [69, 74, 78], sad: [77, 74, 69], top: [86, 90, 93, 98] },
    { who: 'guitar', up: [67, 71, 74, 79], ok: [71, 74, 79], sad: [70, 67, 62], top: [79, 83, 85, 91] },
    { who: 'koto', up: [69, 70, 74, 76, 81], ok: [69, 76, 81], sad: [77, 74, 70, 69], top: [81, 82, 86, 88, 93] },
    { who: 'guitar', up: [69, 73, 76, 80], ok: [73, 76, 81], sad: [71, 68, 64], top: [81, 85, 88, 92] },
    { who: 'harp', up: [74, 76, 78, 81], ok: [69, 74, 78], sad: [74, 71, 69], top: [83, 86, 88, 90] },
    { who: 'pan', up: [72, 77, 81, 84], ok: [77, 81, 84], sad: [76, 73, 70], top: [84, 86, 89, 93] },
    { who: 'horn', up: [53, 60, 65, 69], ok: [60, 65, 69], sad: [65, 62, 58], top: [65, 69, 72, 77] },
    { who: 'glass', up: [74, 78, 81, 85], ok: [73, 78, 81], sad: [76, 73, 69], top: [86, 90, 93, 97] },
  ];

  // ---------- the live player ----------
  let A = null, B = null, N = null, line = null, loops = null, vol = { music: 1, sound: 1 }, mood = { course: 0, K: null, wind: 0, time: .4, near: { river: 0, sea: 0 } }, now = null, nextT = 0, iter = null, quiet = false, dipTill = 0, verbM, verbN;
  const set = (p, v, s = .5) => p.setTargetAtTime(v, A.currentTime, s);
  function setup() {
    if (A || !ac || ac.state !== 'running') return !!A; A = ac;
    line = { music: A.createGain(), dark: A.createBiquadFilter(), life: A.createGain() }; line.dark.type = 'lowpass'; line.dark.frequency.value = 12000; line.dark.Q.value = .3; line.music.gain.value = 0; line.life.gain.value = 0; line.music.connect(line.dark).connect(bus('music')); line.life.connect(bus('sound'));
    verbM = room(A); verbN = room(A, 1.9); const wm = A.createGain(), wn = A.createGain(); wm.gain.value = 1.5; wn.gain.value = 1.2; verbM.connect(wm).connect(line.music); verbN.connect(wn).connect(line.life);
    const nb = band(A, line.life, verbN); N = nature(A, nb); loops = {};
    for (const [k, type, f, q] of [['rain', 'highpass', 1500, .2], ['wind', 'bandpass', 320, .7], ['river', 'bandpass', 1150, .55], ['sea', 'lowpass', 420, .4]]) { const s = A.createBufferSource(), l = nb.filt(type, f, q), g = A.createGain(); s.buffer = nb.noise; s.loop = true; s.playbackRate.value = k === 'sea' ? .7 : 1; g.gain.value = 0; s.connect(l).connect(g); if (k === 'sea' || k === 'river') { const m = A.createGain(), o = A.createOscillator(), d = A.createGain(); m.gain.value = .6; o.frequency.value = k === 'sea' ? .11 : 2.3; d.gain.value = k === 'sea' ? .4 : .14; o.connect(d).connect(m.gain); o.start(); g.connect(m).connect(line.life); } else g.connect(line.life); s.start(); loops[k] = g; }
    setInterval(beat, 180); apply(); return true;
  }
  function level() { if (!A) return; const dip = A.currentTime < dipTill; set(line.music.gain, (quiet ? .22 : dip ? .4 : 1) * (mood.playing ? .5 : .62) * (mood.K?.rain ? 1 - .22 * mood.K.rain : 1), quiet || dip ? .18 : .9); set(line.life.gain, quiet ? .4 : .75, .4); }
  function apply() {
    if (!A) return; const K = mood.K || { rain: 0, cloud: 0, soft: 0, k: 0 }; set(bus('music').gain, vol.music, .2); set(bus('sound').gain, vol.sound, .2);
    set(line.dark.frequency, 12000 - 8600 * Math.min(1, K.rain * .7 + (K.fog && K.fog[1] < 300 ? .6 : 0) + (K.snow || 0) * .4), 1.5); // music heard through rain and fog
    set(loops.rain.gain, K.rain * .06, 1.6); set(loops.wind.gain, Phys.clamp((mood.wind - 3) / 6, 0, 1) * .12, 1.6); set(loops.river.gain, mood.near.river * .05, 1.2); set(loops.sea.gain, mood.near.sea * .2, 1.2); level();
  }
  function beat() {
    if (A.state !== 'running') return; const T = A.currentTime; level();
    // music: always a little ahead of time
    if (!now || now.course !== mood.course) { if (now) { const g = now.g; g.gain.setTargetAtTime(0, T, .5); setTimeout(() => g.disconnect(), 4500); } const g = A.createGain(), w = A.createGain(); g.connect(line.music); w.connect(g); const s = A.createGain(); s.connect(verbM); now = { course: mood.course, g, s, band: band(A, g, s) }; iter = score(PIECES[mood.course]); nextT = T + 1; }
    if (nextT < T - .5) nextT = T + .2; // the page had been asleep
    if (vol.music > 0) while (nextT < T + 1.2) { const P = PIECES[now.course], b = iter.next().value; if (b) bar(P, now.band, b.part, b.n, nextT); nextT += P.beats * P.spb; } else nextT = T + .2;
    // nature: a dice roll for each kind
    if (vol.sound > 0) for (const [k, rate, when] of LIFE[mood.course]) { const K = mood.K, bad = K ? Math.min(1, K.rain * 1.2 + (K.snow || 0) * .8) : 0, air = ['shishi', 'bell'].includes(k) ? 1 - bad * .5 : k === 'furin' ? 1 + mood.wind * .5 : 1 - bad; if (Math.random() < rate * .18 * when(mood.time) * Math.max(0, air) * (mood.playing ? 1 : .5)) N[k](T + .05 + Math.random() * .15); }
  }
  const dip = s => { if (A) { dipTill = A.currentTime + s; level(); } };
  // what: 'ace', 'great', 'ok', 'sad' or 'in' (the ball drops)
  function tune(what) {
    if (!setup() || !now || !vol.sound) return; const S = TUNE[mood.course], B = tuneBand ??= band(A, bus('sound'), verbN), play = B.I[S.who], t = A.currentTime + .05, run = (l, at, gap, v) => l.forEach((m, i) => play(t + at + i * gap, m, 1, v)); dip(what === 'ace' ? 4 : 2);
    if (what === 'ok') run(S.ok, .1, .13, .34); else if (what === 'sad') run(S.sad, .1, .22, .26); else { run(S.up, .1, .1, .38); if (what !== 'in') run(S.top, .62, .11, .3); if (what === 'ace') { run([...S.up, ...S.top], 1.3, .085, .36); run(S.up.map(m => m - 12), 2.2, .02, .3); if (mood.course === 2) B.I.taiko(t + 1.3, 0, 0, .5), B.I.rin(t + 2.2, 81, 0, .5); } }
  }
  let tuneBand = null, motor = null;
  // the electric hum of the golf cart and the gravel under its wheels: k = speed, 0..1
  function drive(k) {
    if (!setup()) return; if (!motor) { if (!k) return; const g = A.createGain(), h = A.createGain(), o = A.createOscillator(), o2 = A.createOscillator(), l = A.createBiquadFilter(), n = A.createBufferSource(), f = A.createBiquadFilter(), b = A.createBuffer(1, A.sampleRate, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; n.buffer = b; n.loop = true; o.type = 'sawtooth'; o2.type = 'triangle'; l.type = 'lowpass'; l.frequency.value = 700; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = .5; g.gain.value = h.gain.value = 0; o.connect(l); o2.connect(l); l.connect(g).connect(bus('sound')); n.connect(f).connect(h).connect(bus('sound')); o.start(); o2.start(); n.start(); motor = { g, h, o, o2 }; }
    set(motor.g.gain, k * .028, .12); set(motor.h.gain, k * .035, .12); set(motor.o.frequency, 60 + 130 * k, .2); set(motor.o2.frequency, 240 + 520 * k, .2);
  }
  return {
    PIECES, drive, band, bar, score, room, nature, LIFE, tune, dip, midi,
    // course, weather, wind speed, time of day, whether a round is on, and how near running water and open water are (0..1)
    mood(m) { Object.assign(mood, m); setup() && apply(); }, volume(m, s) { vol = { music: m, sound: s }; setup() && apply(); }, hush(on) { quiet = on; level(); }, ready: setup,
    get playing() { return A && now ? PIECES[now.course].name : null; },
  };
})();

// ---------- gameplay sounds that depend on club, ground and tree ----------
Object.assign(SFX, {
  hit: (p, club, ground) => {
    if (ground === 'sand') { hiss(.26, 1100, .9, .5); hiss(.06, 2400, .4); return tone(120, .1, .3, 0, 'triangle'); }
    if (club < 2) { hiss(.05, 3600, .7 + p * .5, 1.2); tone(2140, .16, .09 + p * .05, 0, 'triangle'); tone(3390, .1, .05); tone(170, .1, .4, 0, 'triangle'); return hiss(.35, 1500, .22 * p, .8); } // the ring of a wood, then the whoosh
    hiss(.055, 2500, .6 + p * .4, .9); tone(240, .07, .32, 0, 'triangle'); hiss(.13, 480, .55, .6); // iron and turf
  },
  bounce: g => { if (g === 'sand' || g === 'beach') hiss(.2, 1500, .5, .5); else if (g === 'rock') { tone(1250, .06, .16, 0, 'triangle'); hiss(.04, 3000, .3); } else if (g === 'green') { tone(150, .08, .2, 0, 'triangle'); hiss(.05, 420, .3); } else if (g === 'fairway' || g === 'tee') { tone(125, .08, .24, 0, 'triangle'); hiss(.07, 340, .5); } else hiss(.17, 1900, .3, .5); },
  tree: k => { if (k === 'bamboo') { tone(430, .11, .3); tone(1010, .06, .14); tone(640, .1, .16, .07); hiss(.3, 3600, .16); } else { tone(k === 'snag' ? 300 : 210, .07, .28, 0, 'triangle'); hiss(['spruce', 'pine', 'cedar', 'larch', 'matsu'].includes(k) ? .4 : .5, ['spruce', 'pine', 'cedar', 'larch', 'matsu'].includes(k) ? 2300 : 3300, .34, .5); } },
  leaves: k => { const n = ['spruce', 'pine', 'cedar', 'larch', 'matsu', 'cypress'].includes(k); hiss(.34, n ? 2500 : 3800, .24, .6); hiss(.16, n ? 1700 : 5200, .12, .5); }, // brushing through a crown
  wall: () => { tone(1700, .05, .2, 0, 'triangle'); tone(620, .07, .22, 0, 'triangle'); hiss(.05, 2600, .4); }, // stone
  water: () => { hiss(.5, 900, .8, .5); hiss(.9, 380, .6, .5); tone(120, .25, .25); [.16, .27, .36, .49].forEach(t => tone(500 + Math.random() * 700, .07, .07, t)); },
  holed: () => tone(520, .04, .14, 0, 'triangle'), // over the edge
  knock: k => { tone(900 + Math.random() * 260, .045, .1 + .16 * k, 0, 'triangle'); tone(410, .06, .1 + .14 * k, 0, 'triangle'); }, // against the side of the cup
  drop: k => { tone(250 + 60 * (1 - k), .11, .16 + .3 * k, 0, 'triangle'); tone(520, .06, .06 + .12 * k, 0, 'triangle'); hiss(.03, 1600, .1 + .15 * k); }, // on the bottom
  lip: () => { tone(760, .05, .2, 0, 'triangle'); hiss(.05, 1400, .2); },
  pin: () => { tone(1480, .22, .16, 0, 'triangle'); tone(2230, .16, .08); },
});
