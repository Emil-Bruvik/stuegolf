// The hole seen from above, with the tee at the bottom. The course itself is painted once per hole; balls, flag and aim are drawn on top.
const HoleMap = (() => {
  // Everything that does not move, in metres. Also used for the small map in the cart
  function ground(x, H, view) {
    view.paint(x, H); x.fillStyle = '#24502f'; for (const t of H.trees) { x.beginPath(); x.arc(t.x, t.z, t.r, 0, 7); x.fill(); }
    const blue = x.fillStyle = x.strokeStyle = '#2f6c86'; for (const e of H.water) { x.beginPath(); for (let a = 0; a < 6.28; a += .16) { const q = Phys.wob(e, a) * 1.16; x.lineTo(e[0] + Math.cos(a) * e[2] * q, e[1] + Math.sin(a) * e[3] * q); } x.fill(); }
    for (const v of H.rivers) { x.lineWidth = v.w * 2 + 1.6; x.beginPath(); for (let a = -126; a <= (v.ax === 'X' ? 126 : H.len + 120); a += 3) v.ax === 'X' ? x.lineTo(a, v.at(a)) : x.lineTo(v.at(a), a); x.stroke(); } x.fillStyle = blue; for (const s of [1, -1]) for (let z = -50; z < H.len + 60; z += 4) { const q = H.shore(s, z); if (q < 1e3) x.fillRect(s > 0 ? q + 4 : -260, z, 260 - q - 4, 5); }
    for (const [a, b, p, q] of H.coves) { x.beginPath(); x.ellipse(a, b, p - 4, q - 4, 0, 0, 7); x.fill(); } if (H.end) x.fillRect(-200, H.len + H.gr + H.end + 8, 400, 200);
    if (H.trop) for (let z = -48; z < H.len + 90; z += 3) for (let a = -122; a < 122; a += 3) if (H.inland(a, z) < 2.6) { x.fillStyle = H.inland(a, z) < -12 ? '#2f86a6' : '#5cc3c4'; x.fillRect(a, z, 3.7, 3.7); } else if (H.beach(a, z)) { x.fillStyle = '#f0e2bd'; x.fillRect(a, z, 3.7, 3.7); }
  }
  let base = null, was = '';
  // o: view, ball, color, others [{ x, z, color }], aim [[x, z]] or null, trail [[x, y, z]], cart [x, z] or null
  function draw(cv, H, o) {
    const W = cv.clientWidth, h = cv.clientHeight, r = Math.min(devicePixelRatio || 1, 2); if (!W || !h) return; const size = [Math.round(W * r), Math.round(h * r)], key = [H.name, H.seed, H.len, H.disc, ...size].join();
    // as large as it can be with the whole hole, and a little round it, in the picture
    const m = H.disc ? 15 : 30, xs = [...H.line.map(p => p[0]), H.cup.x], x0 = Math.min(...xs) - m, x1 = Math.max(...xs) + m, z0 = H.disc ? -9 : -16, z1 = H.len + H.gr + (H.disc ? 9 : 14), flag = 12 * r, k = Math.min(size[0] / (x1 - x0), (size[1] - flag) / (z1 - z0)), set = x => x.setTransform(k, 0, 0, -k, size[0] / 2 - (x0 + x1) / 2 * k, (size[1] + flag) / 2 + (z0 + z1) / 2 * k);
    if (!base || base.key !== key) { base = base || document.createElement('canvas'); base.key = key; [base.width, base.height] = size; const x = base.getContext('2d'); x.fillStyle = H.trop ? '#2f86a6' : H.moon ? '#94969c' : '#3f6b3a'; x.fillRect(0, 0, ...size); set(x); ground(x, H, o.view); was = ''; }
    const now = JSON.stringify([key, o.ball && [o.ball.x.toFixed(1), o.ball.z.toFixed(1)], o.color, o.others, o.aim && [o.aim.length, ...o.aim[o.aim.length - 1].map(v => v.toFixed(1))], o.trail.length, o.cart && o.cart.map(v => v.toFixed(1))]); if (now === was) return; was = now;
    if (cv.width !== size[0] || cv.height !== size[1]) [cv.width, cv.height] = size; const x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(base, 0, 0); set(x); const px = r / k; x.lineCap = x.lineJoin = 'round';
    const dot = (a, b, s, c) => { x.beginPath(); x.arc(a, b, s * px, 0, 7); x.fillStyle = c; x.fill(); x.strokeStyle = '#ffffff'; x.lineWidth = 1.6 * px; x.stroke(); }, path = (p, c, w, dash = []) => { x.strokeStyle = c; x.lineWidth = w * px; x.setLineDash(dash.map(v => v * px)); x.beginPath(); p.forEach(q => x.lineTo(...q)); x.stroke(); x.setLineDash([]); };
    if (o.aim && o.ball) { path(o.aim, 'rgba(18,48,43,.45)', 3.4); path(o.aim, '#ffffff', 1.6, [4, 4]); x.beginPath(); x.arc(...o.aim[o.aim.length - 1], 4 * px, 0, 7); x.strokeStyle = '#ffffff'; x.lineWidth = 1.8 * px; x.stroke(); }
    if (o.trail.length > 1) path(o.trail.map(q => [q[0], q[2]]), '#ffffff', 2);
    { const { x: a, z: b } = H.cup, t = 13 * px; path([[a, b], [a, b + t]], '#ffffff', 1.8); x.fillStyle = '#e23b22'; x.beginPath(); x.moveTo(a, b + t); x.lineTo(a + 8 * px, b + t - 3.2 * px); x.lineTo(a, b + t - 6.4 * px); x.fill(); x.fillStyle = '#12302b'; x.beginPath(); x.arc(a, b, 1.7 * px, 0, 7); x.fill(); }
    for (const q of o.others) dot(q.x, q.z, 3.6, q.color); if (o.cart) dot(...o.cart, 5, '#12302b'); if (o.ball) dot(o.ball.x, o.ball.z, 5, o.color);
  }
  return { ground, draw };
})();
