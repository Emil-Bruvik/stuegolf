// Everything you see on the course. three.js uses -z for "forward", so course z is flipped here only.
class Scene3D {
  constructor(canvas) {
    const T = THREE; T.ColorManagement.legacyMode = false;
    this.r = new T.WebGLRenderer({ canvas, antialias: true });
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.r.outputEncoding = T.sRGBEncoding;
    this.s = new T.Scene(); this.s.fog = new T.Fog('#f3d3b4', 260, 1500);
    this.cam = new T.PerspectiveCamera(50, 1, .1, 5000);
    this.eye = new T.Vector3(0, 30, 60); this.look = new T.Vector3();
    this.s.add(new T.HemisphereLight('#fff1dc', '#5d8a5a', .62));
    const sun = new T.DirectionalLight('#ffe2b8', .72); sun.position.set(-60, 55, 25); this.s.add(sun);
    this.pad = 0; this.t = 0; this.hole = null; this.trail = [];
    this.backdrop(); this.props();
  }
  static mat(c, o) { return new THREE.MeshLambertMaterial({ color: c, ...o }); }

  backdrop() {
    const T = THREE, c = document.createElement('canvas'); c.width = 4; c.height = 256;
    const x = c.getContext('2d');
    const map = new T.CanvasTexture(c); map.encoding = T.sRGBEncoding;
    // each course has its own light: evening on the fjord, a clear day at Voss
    this.looks = [
      { sky: [[0, '#2e7ea6'], [.28, '#7fbcc8'], [.42, '#f6dcb8'], [.5, '#ffc995'], [1, '#ffc995']], fog: '#f3d3b4', sea: '#2f7f92' },
      { sky: [[0, '#1f6fb0'], [.3, '#6db3dc'], [.46, '#cfe8f0'], [.5, '#e3f1ef'], [1, '#e3f1ef']], fog: '#d5e8ea', sea: '#2b6f9b' },
    ];
    this.setLook = i => {
      const l = this.looks[i], g = x.createLinearGradient(0, 0, 0, 256); l.sky.forEach(s => g.addColorStop(...s)); x.fillStyle = g; x.fillRect(0, 0, 4, 256); map.needsUpdate = true;
      this.s.fog.color.set(l.fog); this.sea.material.color.set(l.sea); this.peak.visible = i === 1;
    };
    this.sky = new T.Group();
    this.sky.add(new T.Mesh(new T.SphereGeometry(3000, 24, 24), new T.MeshBasicMaterial({ map, side: T.BackSide, fog: false, depthWrite: false })));
    const sun = new T.Mesh(new T.CircleGeometry(120, 40), new T.MeshBasicMaterial({ color: '#fff3d6', fog: false }));
    sun.position.set(-820, 520, -2500); sun.lookAt(0, 0, 0); this.sky.add(sun);
    // three rings of mountains, paler with distance
    const r = Phys.rng(77);
    [[2300, 430, '#b9b9bd', '#f7ece0'], [1750, 300, '#8aa0a8', '#f1ebe4'], [1250, 170, '#5a8587', null]].forEach(([rad, top, col, snow], k) => {
      const n = 120, pos = [], cols = [], C = new T.Color(col), S = new T.Color(snow || col), ph = r() * 9, hs = [];
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2;
        hs.push(top * (.42 + .3 * Math.abs(Math.sin(a * 3.5 + ph)) + .22 * Math.abs(Math.sin(a * 8 + ph * 2)) + (r() - .5) * .16));
      }
      const pt = (i, f) => { const a = i / n * Math.PI * 2; return [Math.sin(a) * rad, hs[i % n] * f - 6, -Math.cos(a) * rad]; };
      const quad = (a, b, c, d, q) => { for (const v of [a, b, c, a, c, d]) { pos.push(...v); cols.push(q.r, q.g, q.b); } };
      for (let i = 0; i < n; i++) {
        const j = i + 1, shade = C.clone().multiplyScalar(hs[j % n] > hs[i] ? 1.05 : .93), f = snow ? .72 + r() * .08 : 1;
        quad(pt(i, 0), pt(j, 0), pt(j, f), pt(i, f), shade);
        if (snow) quad(pt(i, f), pt(j, f), pt(j, 1), pt(i, 1), S);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
      this.sky.add(new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false })));
    });
    // Lønahorgi, broad and snow-topped above Voss
    const pos = [], cols = [], n = 26, m = 9, rad = 1080, top = 370, R = Phys.rng(12), lift = [...Array(n)].map(() => .8 + R() * .4), rock = new T.Color('#5f7f86'), wood = new T.Color('#3f6f5c'), ice = new T.Color('#f4f7f8');
    const pt = (i, j) => { const a = i % n / n * Math.PI * 2, f = j / m, h = top * Math.pow(1 - f, 1.25) * (j ? .82 + .3 * Math.sin(i % n * 2.4 + j) * f * (1 - f) * 2 : 1); return [Math.sin(a) * rad * f * lift[i % n], h - 8, Math.cos(a) * rad * .62 * f]; };
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) for (const t of [[pt(i, j), pt(i, j + 1), pt(i + 1, j + 1)], [pt(i, j), pt(i + 1, j + 1), pt(i + 1, j)]]) {
      const y = (t[0][1] + t[1][1] + t[2][1]) / 3, c = (y > top * .46 + 30 * Math.sin(i * 1.9) ? ice : y > top * .24 ? rock : wood).clone().multiplyScalar(.9 + .14 * Math.sin(i / n * Math.PI * 2 + 2.2)); for (const v of t) { pos.push(...v); cols.push(c.r, c.g, c.b); }
    }
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); pg.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    this.peak = new T.Mesh(pg, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false })); this.peak.position.set(330, 0, -1500); this.sky.add(this.peak);
    this.s.add(this.sky);
    const sea = this.sea = new T.Mesh(new T.CircleGeometry(2900, 48), new T.MeshBasicMaterial({ color: '#2f7f92' }));
    sea.rotation.x = -Math.PI / 2; sea.position.y = -5; this.s.add(sea);
  }

  props() {
    const T = THREE, M = Scene3D.mat;
    this.ball = new T.Mesh(new T.SphereGeometry(1, 16, 12), new T.MeshBasicMaterial({ color: '#ffffff' }));
    this.shade = new T.Mesh(new T.CircleGeometry(1, 20), new T.MeshBasicMaterial({ color: '#0b2a22', transparent: true, opacity: .35, depthWrite: false }));
    this.shade.rotation.x = -Math.PI / 2;
    this.others = new T.Group();
    // flag
    this.flag = new T.Group();
    const pole = new T.Mesh(new T.CylinderGeometry(.022, .022, 2.3, 8), M('#ffffff')); pole.position.y = 1.15;
    this.cloth = new T.Mesh(new T.PlaneGeometry(.75, .48, 8, 1), M('#e23b22', { side: T.DoubleSide, emissive: '#5a1206' }));
    this.cloth.geometry.translate(.375, 0, 0); this.cloth.position.y = 2.04; this.flag.add(pole, this.cloth);
    this.cup = new T.Mesh(new T.CircleGeometry(.13, 24), new T.MeshBasicMaterial({ color: '#0c1f1a' })); this.cup.rotation.x = -Math.PI / 2;
    // aim: a dotted line and a ring where the shot should end
    this.dots = new T.InstancedMesh(new T.CircleGeometry(1, 12), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .85, depthTest: false }), 26);
    this.dots.frustumCulled = false;
    this.ring = new T.Mesh(new T.RingGeometry(.78, 1, 40), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .9, side: T.DoubleSide, depthTest: false }));
    this.ring.rotation.x = -Math.PI / 2;
    // ball tracer
    const g = new T.BufferGeometry(); this.maxTrail = 420;
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.maxTrail * 6), 3));
    const idx = []; for (let i = 0; i < this.maxTrail - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx);
    this.tracer = new T.Mesh(g, new T.MeshBasicMaterial({ color: '#ff5a36', side: T.DoubleSide, transparent: true, opacity: .92, depthWrite: false, fog: false }));
    this.tracer.frustumCulled = false;
    this.golfer();
    this.s.add(this.ball, this.shade, this.others, this.flag, this.cup, this.dots, this.ring, this.tracer, this.man);
  }

  golfer() { // stands left of the ball; the swing turns about the shoulders
    const T = THREE, M = Scene3D.mat, m = this.man = new T.Group(), cyl = (a, b, h, c) => new T.Mesh(new T.CylinderGeometry(a, b, h, 12), c);
    const skin = M('#e6ad86'), dark = M('#23343f'), white = M('#ffffff'); this.shirt = M('#e23b22');
    for (const z of [-.2, .2]) {
      const leg = cyl(.095, .075, .82, dark); leg.position.set(-.88, .45, z); leg.rotation.x = z > 0 ? -.12 : .12;
      const shoe = new T.Mesh(new T.BoxGeometry(.28, .08, .12), white); shoe.position.set(-.83, .04, z * 1.25); m.add(leg, shoe);
    }
    this.torso = new T.Group(); this.torso.position.set(-.88, .85, 0); this.torso.rotation.z = -.32;
    const body = cyl(.2, .15, .62, this.shirt); body.position.y = .3; body.scale.z = 1.25;
    const head = new T.Mesh(new T.SphereGeometry(.135, 18, 14), skin); head.position.set(.05, .8, 0);
    const cap = new T.Mesh(new T.SphereGeometry(.148, 18, 10, 0, 6.3, 0, 1.5), this.shirt); cap.position.set(.045, .83, 0);
    const peak = new T.Mesh(new T.CylinderGeometry(.12, .12, .02, 16), this.shirt); peak.position.set(.17, .83, 0); peak.scale.x = 1.15;
    this.torso.add(body, head, cap, peak); m.add(this.torso);
    this.swingG = new T.Group(); this.swingG.position.set(-.7, 1.36, 0);
    const v = new T.Vector3(.64, -1.33, 0), len = v.length(), dir = v.clone().normalize(), Y = new T.Vector3(0, -1, 0);
    const lay = (o, from, to) => { o.position.copy(dir).multiplyScalar((from + to) / 2); o.quaternion.setFromUnitVectors(Y, dir); return o; };
    for (const z of [-.13, .13]) { const arm = lay(cyl(.05, .042, .6, this.shirt), 0, .6); arm.position.z = z * .55; arm.rotateX(z > 0 ? .22 : -.22); this.swingG.add(arm); }
    const hands = new T.Mesh(new T.SphereGeometry(.07, 12, 10), skin); hands.position.copy(dir).multiplyScalar(.63);
    const head2 = new T.Mesh(new T.BoxGeometry(.13, .08, .07), dark); head2.position.copy(dir).multiplyScalar(len - .03);
    this.swingG.add(hands, lay(cyl(.014, .01, len - .6, M('#c9d2d6')), .6, len), head2); m.add(this.swingG);
    this.axis = new T.Vector3(0, 0, -1).cross(dir).normalize(); this.sw = null;
    const sh = new T.Mesh(new T.CircleGeometry(.5, 20), this.shade.material); sh.rotation.x = -Math.PI / 2; sh.position.set(-.85, .02, 0); sh.scale.set(.8, 1.1, 1); m.add(sh);
  }

  // Paint the hole from above; used for the whole course and again, sharper, for the green
  paint(x, H) {
    const el = (e, k) => { x.beginPath(); x.ellipse(e[0], e[1], e[2] * k, e[3] * k, 0, 0, 7); };
    const path = to => { x.beginPath(); H.line.forEach((p, i) => { if (to && p[1] < 38) return; x.lineTo(p[0], p[1]); }); };
    const r = Phys.rng(H.seed * 31), L = H.len;
    x.fillStyle = '#4d8f3c'; x.fillRect(-130, -60, 260, L + 180);
    for (let i = 0; i < 2600; i++) { x.fillStyle = r() < .5 ? '#5a9d45' : '#417f35'; x.globalAlpha = .5; x.beginPath(); x.ellipse((r() - .5) * 240, -50 + r() * (L + 150), .5 + r() * 2.4, .4 + r() * 1.2, 0, 0, 7); x.fill(); }
    if (H.land) for (let i = 0; i < 900; i++) { // a wooded slope outside the course
      const a = (r() - .5) * 256, b = -50 + r() * (L + 160); if (H.edge(a, b)[1] > .12) { x.fillStyle = r() < .5 ? '#356f38' : '#2f6535'; x.globalAlpha = .7; x.beginPath(); x.ellipse(a, b, 3 + r() * 5, 2 + r() * 4, 0, 0, 7); x.fill(); }
    }
    for (const e of H.deep) for (let i = 0; i < e[2] * e[3] * .55; i++) { const a = r() * 6.3, q = Math.sqrt(r()); x.fillStyle = ['#b7a75a', '#8f9a48', '#6d8a3d'][i % 3]; x.globalAlpha = .75; x.beginPath(); x.ellipse(e[0] + Math.cos(a) * q * e[2], e[1] + Math.sin(a) * q * e[3], .5 + r(), .35 + r() * .5, 0, 0, 7); x.fill(); }
    x.globalAlpha = 1; x.lineCap = x.lineJoin = 'round';
    if (H.par > 3) {
      path(1); x.strokeStyle = '#5fa547'; x.lineWidth = H.fw * 2 + 6; x.stroke();
      path(1); x.strokeStyle = '#74bd52'; x.lineWidth = H.fw * 2; x.stroke();
      x.save(); x.globalCompositeOperation = 'source-atop'; x.strokeStyle = '#83ca5e'; x.lineWidth = H.fw * 2; x.lineCap = 'butt'; // mowing bands
      for (let k = 6; k < 38; k += 2) { const a = H.line[k], b = H.line[k + 1]; if (a[1] < 40) continue; x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); }
      x.restore();
    }
    const G = [H.gx, H.len, H.gr, H.gr];
    x.fillStyle = '#74bd52'; el(G, 1 + 5 / H.gr); x.fill();
    x.save(); el(G, 1); x.fillStyle = '#9ddb6d'; x.fill(); x.clip(); x.fillStyle = '#a9e379';
    for (let k = -H.gr; k < H.gr; k += 4) x.fillRect(H.gx + k, L - 20, 2, 40); x.restore();
    x.fillStyle = '#83ca5e'; x.fillRect(-4, -5, 8, 10);
    for (const e of H.sand) { x.fillStyle = '#3f7a33'; el(e, 1.1); x.fill(); x.fillStyle = '#d9b877'; el(e, 1); x.fill(); x.fillStyle = '#f3dba0'; el([e[0] + .4, e[1] - .4, e[2], e[3]], .88); x.fill(); }
    for (const e of H.water) { x.fillStyle = '#c9b987'; el(e, 1.2); x.fill(); x.fillStyle = '#2f7f92'; el(e, 1.1); x.fill(); }
    for (const e of H.knoll) { x.fillStyle = '#8d9490'; el(e, .66); x.fill(); x.fillStyle = '#a7ada7'; el([e[0] - e[2] * .12, e[1] + e[3] * .1, e[2], e[3]], .4); x.fill(); x.fillStyle = '#5d8a4b'; for (let i = 0; i < 26; i++) { const a = r() * 6.3, q = r() * .6; x.beginPath(); x.ellipse(e[0] + Math.cos(a) * q * e[2], e[1] + Math.sin(a) * q * e[3], .6 + r() * 1.8, .5 + r(), a, 0, 7); x.fill(); } }
    if (H.creek) for (const [w, c] of [[6.4, '#8b8468'], [3.9, '#3b87ad'], [1.3, '#79b9d3']]) { x.beginPath(); for (let a = -126; a <= 126; a += 3) x.lineTo(a, H.creekAt(a)); x.strokeStyle = c; x.lineWidth = w; x.stroke(); }
    x.fillStyle = '#1f4d2a'; x.globalAlpha = .38;
    for (const t of H.trees) { x.beginPath(); x.ellipse(t.x + t.h * .42, t.z + t.h * .2, t.h * .5, t.r * .8, .44, 0, 7); x.fill(); }
    x.globalAlpha = 1;
    x.strokeStyle = '#b9a98a'; x.lineWidth = 9; // rocky shore
    if (!H.land) x.strokeRect(-101, -35, 202, L + 105);
    else if (H.lake) { const k = H.lake[0] === 'R' ? 1 : -1; x.lineWidth = 7; x.beginPath(); for (let z = -60; z < L + 120; z += 4) x.lineTo(k * (H.shore(z) + 9), z); x.stroke(); }
  }
  ground(H, x0, z0, w, d, res, cell, lift) {
    const T = THREE, c = document.createElement('canvas'); c.width = w * res; c.height = d * res;
    const x = c.getContext('2d'); x.setTransform(res, 0, 0, -res, -x0 * res, (z0 + d) * res); this.paint(x, H);
    const map = new T.CanvasTexture(c); map.encoding = T.sRGBEncoding; map.anisotropy = this.r.capabilities.getMaxAnisotropy();
    const g = new T.PlaneGeometry(w, d, Math.round(w / cell), Math.round(d / cell)), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i) + x0 + w / 2, Z = p.getY(i) + z0 + d / 2; p.setXYZ(i, X, H.h(X, Z) + lift, -Z); }
    g.computeVertexNormals();
    return new T.Mesh(g, new T.MeshLambertMaterial({ map }));
  }

  load(H) {
    const T = THREE, M = Scene3D.mat;
    if (this.world) { this.s.remove(this.world); this.world.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); }
    const W = this.world = new T.Group(); this.hole = H; this.setLook(H.course);
    W.add(this.ground(H, -124, -48, 248, H.len + 144, 3.4, 2, 0));
    const k = H.gr + 4, gx = H.gx - k, gz = H.len - k, green = this.ground(H, gx, gz, k * 2, k * 2, 24, .8, .035);
    W.add(green);
    if (H.land) { // the hillside carries on past the edge of the course, except where the lake is
      const far = (x0, x1, z0, z1) => { const m = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), M('#3a7340')); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 12.5, -(z0 + z1) / 2); W.add(m); };
      const k = H.lake ? H.lake[0] === 'R' ? 1 : -1 : 0, e = H.len + 95; if (k !== -1) far(-900, -122, -700, e + 700); if (k !== 1) far(122, 900, -700, e + 700);
      far(k === -1 ? -80 : -124, k === 1 ? 80 : 124, e, e + 700); far(k === -1 ? -80 : -124, k === 1 ? 80 : 124, -700, -46);
    }
    if (H.ruin) for (const [dx, dz, w, d] of [[0, -3.5, 9, .8], [0, 3.5, 9, .8], [-4.5, 0, .8, 7], [4.5, 1.6, .8, 4]]) { const X = H.ruin[0] + dx, Z = H.ruin[1] + dz, m = new T.Mesh(new T.BoxGeometry(w, 1, d), M('#8f958f', { flatShading: true })); m.position.set(X, H.h(X, Z) + .2, -Z); W.add(m); } // old farm foundation
    for (const e of H.water) { const w = new T.Mesh(new T.CircleGeometry(1, 48), new T.MeshBasicMaterial({ color: '#3b91a3' })); w.scale.set(e[2] * 1.3, e[3] * 1.3, 1); w.rotation.x = -Math.PI / 2; w.position.set(e[0], -.62, -e[1]); W.add(w); }
    // trees: spruce as stacked cones, birch as pale trunk and round crown
    const sp = H.trees.filter(t => !t.birch), bi = H.trees.filter(t => t.birch), o = new T.Object3D(), r = Phys.rng(5), col = new T.Color();
    const many = (geo, list, put, tone) => {
      if (!list.length) return; const m = new T.InstancedMesh(geo, M('#ffffff', { flatShading: true }), list.length);
      list.forEach((t, i) => { o.rotation.set(0, r() * 6, 0); put(t); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, col.set(tone).offsetHSL((r() - .5) * .03, 0, (r() - .5) * .05)); });
      m.frustumCulled = false; W.add(m);
    };
    const at = (t, y, sx, sy) => { o.position.set(t.x, t.y + y * t.h, -t.z); o.scale.set(sx * t.r, sy * t.h, sx * t.r); };
    many(new T.CylinderGeometry(.12, .16, 1, 6), sp, t => at(t, .1, 1, .24), '#6b4a34');
    [[.36, 1.12, .46], [.58, .86, .42], [.8, .56, .4]].forEach(([y, sx, sy], i) => many(new T.ConeGeometry(1, 1, 8), sp, t => at(t, y, sx, sy), ['#24594a', '#2c6852', '#37795a'][i]));
    many(new T.CylinderGeometry(.06, .09, 1, 6), bi, t => at(t, .3, 1, .6), '#f1ece2');
    many(new T.IcosahedronGeometry(1, 1), bi, t => { at(t, .68, 1, .32); }, '#b9b83f');
    // boathouses behind the green
    if (!H.land || H.houses) [[-26, 34, .5], [-13, 40, .2]].forEach(([dx, dz, a], i) => {
      const x = Phys.clamp(H.gx + dx, -80, 80), z = H.len + dz, h = new T.Group(), wall = M(i ? '#d9a441' : '#a8321f');
      const b = new T.Mesh(new T.BoxGeometry(7, 3.6, 5), wall); b.position.y = 1.6;
      const roof = new T.Mesh(new T.CylinderGeometry(0, 3.95, 2.4, 4, 1), M('#39434a')); roof.rotation.y = Math.PI / 4; roof.scale.set(1.35, 1, 1); roof.position.y = 4.55;
      const door = new T.Mesh(new T.BoxGeometry(1.7, 2.4, .1), M('#ffffff')); door.position.set(0, 1.2, 2.52);
      h.add(b, roof, door); for (const s of [-2.3, 2.3]) { const w = new T.Mesh(new T.BoxGeometry(.9, .9, .1), M('#ffffff')); w.position.set(s, 2, 2.52); h.add(w); }
      h.position.set(x, H.h(x, z), -z); h.rotation.y = a; W.add(h);
    });
    // tee markers
    for (const s of [-2.6, 2.6]) { const m = new T.Mesh(new T.SphereGeometry(.14, 12, 10), M('#e23b22')); m.position.set(s, H.h(s, .4) + .12, -.4); W.add(m); }
    this.s.add(W);
    const c = H.cup, y = H.h(c.x, c.z); this.flag.position.set(c.x, y, -c.z); this.cup.position.set(c.x, y + .05, -c.z);
    this.trail = [];
  }

  swing() { this.sw = 0; }
  // v: { mode: 'tour' | 'aim' | 'fly' | 'rest', ball, dir, target, putt, color, others: [{x, z, color}] }
  frame(dt, v) {
    const T = THREE, H = this.hole, r = this.r, cv = r.domElement, w = cv.clientWidth, h = cv.clientHeight; if (!H || !w || !h) return;
    this.t += dt;
    if (this.vw !== w || this.vh !== h || this.vp !== this.pad) {
      this.vw = w; this.vh = h; this.vp = this.pad; r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w < h ? 58 : 44;
      this.cam.setViewOffset(w, h, 0, this.pad / 2, w, h); this.cam.updateProjectionMatrix();
    }
    const eye = new T.Vector3(), look = new T.Vector3(); let ease = 3, b = v.ball;
    const g = (x, z) => H.h(x, z), aim = v.mode === 'aim';
    if (v.mode === 'tour') {
      const a = this.t * .05, R = 62; const y = Math.max(0, g(H.gx, H.len)); eye.set(H.gx + Math.sin(a) * R, 25 + y, -H.len + Math.cos(a) * R + 14); look.set(H.gx, 3 + y, -H.len - 8); ease = 50;
    } else if (aim) {
      const back = v.putt ? 3.6 : 6.6, up = v.putt ? 1.75 : 2.3, s = Math.sin(v.dir), c = Math.cos(v.dir), side = v.putt ? .15 : -.35;
      eye.set(b.x - s * back + c * side, 0, -(b.z - c * back - s * side)); eye.y = Math.max(g(b.x, b.z), g(eye.x, -eye.z)) + up;
      const f = v.putt ? Phys.clamp(v.dist, 3, 14) * .7 : 16; look.set(b.x + s * f, g(b.x, b.z) + (v.putt ? 0 : .5), -(b.z + c * f)); ease = 4;
    } else if (b) {
      const s = Math.sin(v.dir), c = Math.cos(v.dir);
      if (v.putt) { const k = v.dist0 ?? 5; eye.set(b.x - s * 3.4, b.y + 1.7, -(b.z - c * 3.4)); look.set(b.x + s * Math.min(3, k), b.y, -(b.z + c * Math.min(3, k))); ease = 2.4; }
      else { const far = v.mode === 'rest' ? 9 : 15; eye.set(b.x - s * far, 0, -(b.z - c * far)); eye.y = Math.max(g(eye.x, -eye.z), -4) + (v.mode === 'rest' ? 3.4 : 4.5) + Math.max(0, b.y - g(b.x, b.z)) * .8; look.set(b.x + s * 4, b.y + .5, -(b.z + c * 4)); ease = v.fly < .7 ? .8 : 2.6; }
    }
    if (v.cut) { this.eye.copy(eye); this.look.copy(look); }
    const k = 1 - Math.exp(-dt * ease); this.eye.lerp(eye, k); this.look.lerp(look, k);
    this.eye.y = Math.max(this.eye.y, g(this.eye.x, -this.eye.z) + .8, -4);
    this.cam.position.copy(this.eye); this.cam.lookAt(this.look); this.sky.position.set(this.eye.x, 0, this.eye.z);

    const dc = (x, y, z) => Math.hypot(this.eye.x - x, this.eye.y - y, this.eye.z + z);
    this.ball.visible = this.shade.visible = !!b;
    if (b) {
      const R = Math.max(.035, dc(b.x, b.y, b.z) * .0052), y0 = g(b.x, b.z);
      this.ball.scale.setScalar(R); this.ball.position.set(b.x, b.y + R + .03, -b.z); this.ball.visible = b.mode !== 'holed' && b.mode !== 'water';
      this.shade.visible = this.ball.visible; this.shade.scale.setScalar(R * 1.25); this.shade.position.set(b.x, y0 + .06, -b.z);
    }
    // waiting balls of the other players
    const os = v.others || []; while (this.others.children.length < os.length) this.others.add(new T.Mesh(this.ball.geometry, new T.MeshBasicMaterial()));
    this.others.children.forEach((m, i) => { const q = os[i]; m.visible = !!q; if (!q) return; const y = g(q.x, q.z), R = Math.max(.035, dc(q.x, y, q.z) * .0045); m.scale.setScalar(R); m.position.set(q.x, y + R + .03, -q.z); m.material.color.set(q.color); });
    // golfer
    this.man.visible = !!b && (aim || this.sw !== null) && v.mode !== 'tour';
    if (aim) { this.man.position.set(b.x, g(b.x, b.z), -b.z); this.man.rotation.y = -v.dir; this.shirt.color.set(v.color); this.sw = null; }
    let ang = aim ? Math.sin(this.t * 1.6) * .015 : 0;
    if (this.sw !== null && !aim) { this.sw += dt; ang = (v.putt ? .35 : 2.7) * (1 - Math.exp(-this.sw * 7)); if (this.sw > 2.4) this.sw = null; }
    this.swingG.quaternion.setFromAxisAngle(this.axis, ang); this.torso.rotation.y = ang * .35;
    // flag grows with distance so that it can always be found
    const df = dc(H.cup.x, 0, H.cup.z), fs = Math.max(1, df / 62); this.flag.scale.set(fs, fs, fs); this.flag.visible = !(v.putt && df < 4.2);
    const p = this.cloth.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 7 - this.t * 7) * .07 * p.getX(i) / .75); p.needsUpdate = true;
    this.flag.rotation.y = v.wind ? Math.atan2(v.wind.z, v.wind.x) : 0;
    // aim line
    this.dots.visible = aim; this.ring.visible = aim && !v.putt;
    if (aim) {
      const o = new T.Object3D(), s = Math.sin(v.dir), c = Math.cos(v.dir), n = 26, len = v.dist;
      for (let i = 0; i < n; i++) { const d = v.putt ? (i + 1) / n * len : (i + 1.5) / n * len, x = b.x + s * d, z = b.z + c * d, y = g(x, z) + .07; o.position.set(x, y, -z); o.rotation.x = -Math.PI / 2; o.scale.setScalar(dc(x, y, z) * .0036); o.updateMatrix(); this.dots.setMatrixAt(i, o.matrix); }
      this.dots.instanceMatrix.needsUpdate = true;
      const x = b.x + s * len, z = b.z + c * len; this.ring.position.set(x, g(x, z) + .3, -z); this.ring.scale.setScalar(Math.max(2.2, dc(x, 0, z) * .016));
    }
    // tracer ribbon, always turned towards the camera
    if (v.mode === 'fly' && b && this.trail.length < this.maxTrail) { const l = this.trail[this.trail.length - 1]; if (!l || Math.hypot(l[0] - b.x, l[1] - b.y, l[2] - b.z) > (v.putt ? .12 : .7)) this.trail.push([b.x, b.y + .06, b.z]); }
    if (aim || v.mode === 'tour') this.trail.length = 0;
    const tp = this.tracer.geometry.attributes.position, tr = this.trail, A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3();
    for (let i = 0; i < tr.length; i++) {
      const q = tr[i], n = tr[Math.min(i + 1, tr.length - 1)], m = tr[Math.max(i - 1, 0)];
      A.set(n[0] - m[0], n[1] - m[1], -(n[2] - m[2])); B.set(this.eye.x - q[0], this.eye.y - q[1], this.eye.z + q[2]); const d = B.length();
      C.crossVectors(A, B).normalize().multiplyScalar(d * .0024 + .004); tp.setXYZ(i * 2, q[0] + C.x, q[1] + C.y, -q[2] + C.z); tp.setXYZ(i * 2 + 1, q[0] - C.x, q[1] - C.y, -q[2] - C.z);
    }
    tp.needsUpdate = true; this.tracer.geometry.setDrawRange(0, Math.max(0, tr.length - 1) * 6); this.tracer.visible = tr.length > 1;
    r.render(this.s, this.cam);
  }
}
