// The swing just made, drawn against the perfect one. Used by the big screen and by the player's phone.
// w = what SwingSensor.measure() found, plus face (degrees, plus = to the right)
const SwingPath = (() => {
  const R = Math.PI / 180, GOOD = '#1f9e8a', NEAR = '#e0a11c', BAD = '#c8321f', INK = '#12302b', tone = v => (v = Math.abs(v)) < 5 ? GOOD : v < 11 ? NEAR : BAD;
  // Only a well-formed one gets through, since it comes from another device
  function clean(d) {
    const a = d?.arc, ok = (v, m) => Number.isFinite(v) && Math.abs(v) <= m; if (!Array.isArray(a) || a.length < 12 || a.length > 160 || a.length % 2 || !a.every(v => ok(v, 720)) || !ok(d.path, 25) || !ok(d.match, 100) || !ok(d.low, 90)) return null;
    return { arc: a.map(Number), path: d.path, match: clamp(Math.round(d.match), 0, 100), hand: d.hand === -1 ? -1 : 1, low: clamp(d.low, 35, 80) };
  }
  const pathOf = w => { const p = Math.round(w.path); return p ? `${Math.abs(p)}° ${p > 0 ? 'in to out' : 'out to in'}` : 'straight'; }, faceOf = w => { const f = Math.round(w.face * w.hand); return f ? `${Math.abs(f)}° ${f > 0 ? 'open' : 'closed'}` : 'square'; };
  const title = w => w.match >= 92 ? 'Right on plane' : w.match >= 78 ? 'Close to perfect' : w.match >= 55 ? 'A little off plane' : 'Off plane';
  function words(w) {
    const curve = w.face - w.path * w.hand * .85;
    return `Path ${pathOf(w)}, face ${faceOf(w)}. ${Math.abs(curve) < 2.5 ? 'Flies straight.' : `Curves ${curve > 0 ? 'right' : 'left'}.`}`;
  }
  // the phone reports some sixty times a second, which is few points in a fast downswing: a smooth line through them
  const smooth = a => { const n = a.length / 2, g = (i, k) => a[clamp(i, 0, n - 1) * 2 + k], o = []; for (let i = 0; i < n - 1; i++) for (let s = 0; s < 5; s++) { const t = s / 5; for (const k of [0, 1]) { const p = g(i - 1, k), q = g(i, k), r = g(i + 1, k), u = g(i + 2, k); o.push(q + .5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - u + t * (3 * (q - r) + u - p)))); } } o.push(g(n - 1, 0), g(n - 1, 1)); return o; };
  const topOf = w => { let k = 0; for (let i = 0; i < w.arc.length; i += 2) if (w.arc[i] < w.arc[k]) k = i; return k; };

  // t: 0 to 1, how much of the swing to show. Seen from behind the player, a little to the front
  function draw(cv, w, t = 1) {
    const W = cv.clientWidth, H = cv.clientHeight, k = Math.min(devicePixelRatio || 1, 2); if (!W || !H) return; if (cv.width !== Math.round(W * k) || cv.height !== Math.round(H * k)) { cv.width = Math.round(W * k); cv.height = Math.round(H * k); }
    const x = cv.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H); x.lineCap = x.lineJoin = 'round';
    const low = w.low * R, C = Math.cos(low), S = Math.sin(low), cs = Math.cos(.62), sn = Math.sin(.62), up = .2, U = Math.min(W / 2.6, H / 2.3), ox = W * .5 - w.hand * U * .16, oy = H * .56;
    // away from the player, up, towards the target; the shoulders are the middle
    const at = (f, y, z) => [ox + w.hand * (f * cs + z * sn) * U, oy - (y * .98 + (z * cs - f * sn) * up) * U], club = (o, d, r = 1) => { const a = o * R, b = d * R, c = Math.cos(b) * Math.cos(a), n = Math.sin(b); return at(r * (c * C + n * S), r * (-c * S + n * C), r * Math.cos(b) * Math.sin(a)); };
    const line = (p, c, l, dash = []) => { x.strokeStyle = c; x.lineWidth = l; x.setLineDash(dash); x.beginPath(); p.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.stroke(); x.setLineDash([]); }, dot = (p, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(...p, r, 0, 7); x.fill(); };
    const A = smooth(w.arc), top = topOf({ arc: A }), from = Math.min(A[top], -90), to = Math.max(70, ...A.filter((_, i) => !(i % 2))), n = A.length / 2, end = Math.max(1, Math.round(t * (n - 1)));
    { const g = [[.32, 1], [1.5, 1], [1.5, -1], [.32, -1]].map(([f, z]) => at(f, -S, z)); x.fillStyle = '#e3ecdc'; x.beginPath(); g.forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.fill(); } line([at(C, -S, -.9), at(C, -S, 1)], '#9db49a', 1.5, [4, 5]); // the grass and the target line
    const ring = []; for (let o = from - 8; o <= to + 8; o += 4) ring.push(club(o, SwingSensor.plane(o))); line(ring, 'rgba(31,158,138,.2)', Math.max(9, U * .13)); line(ring, INK, 1.6, [2, 6]); // the perfect plane
    // the player, facing the ball
    const o = A[(end) * 2], d = A[end * 2 + 1], hands = club(o * .82, d * .6, .42), hip = at(-.2, -S * .42, 0), sh = q => at(.02, .02, q), body = '#a9b8b0', thick = U * .1; for (const q of [-.2, .24]) line([hip, at(-.06, -S * .72, q), at(-.12, -S, q)], body, thick * .72); line([hip, at(-.03, .04, 0)], body, thick * 1.25); dot(at(.1, .26, 0), U * .095, body); for (const q of [-.13, .13]) line([sh(q), hands], body, thick * .5); line([hands, club(o, d)], INK, 2.4);
    for (let i = 1; i <= end; i++) { const back = i * 2 <= top; line([club(A[i * 2 - 2], A[i * 2 - 1]), club(A[i * 2], A[i * 2 + 1])], back ? '#8fa39b' : tone(A[i * 2 + 1] - SwingSensor.plane(A[i * 2])), back ? 2 : 4.5); }
    dot(club(o, d), 4.5, INK); { const b = at(C, -S, 0); dot(b, 5, '#fff'); x.strokeStyle = INK; x.lineWidth = 1.5; x.beginPath(); x.arc(...b, 5, 0, 7); x.stroke(); }
    // from above, at the ball: the way the club went, and the way the face looked
    const q = Math.min(66, W * .28), X = w.hand < 0 ? q / 2 + 2 : W - q / 2 - 2, Y = q / 2 + 2, l = q * .4, turn = (a, r) => [X + Math.sin(a * R) * r, Y - Math.cos(a * R) * r]; x.fillStyle = '#e3ecdc'; x.beginPath(); x.arc(X, Y, q / 2, 0, 7); x.fill(); line([[X, Y + l], [X, Y - l]], '#8fa39b', 1.5, [3, 4]);
    const a = w.path * w.hand, c = tone(a), tip = turn(a, l); line([turn(a, -l), tip], c, 3.5); line([turn(a - 28, l * .68), tip, turn(a + 28, l * .68)], c, 3.5); const e = w.face; line([turn(e + 90, q * .17), turn(e - 90, q * .17)], INK, 4); dot(turn(e, 5.5), 4, '#fff');
  }
  // Fill a box (heading, picture, text) and let the swing run through once
  let run = 0; function show(box, w) {
    const [h, cv, p] = box.children; h.replaceChildren(title(w), Object.assign(document.createElement('span'), { textContent: `${w.match}%` })); text(p, words(w)); box.hidden = false; const me = ++run, t0 = performance.now(), slow = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const go = now => { if (me !== run || box.hidden) return; const t = slow ? 1 : clamp((now - t0) / 1500, 0, 1); draw(cv, w, t); if (t < 1) requestAnimationFrame(go); }; go(t0); if (!slow) requestAnimationFrame(go);
  }
  return { clean, show, draw, words, title, pathOf, faceOf };
})();
