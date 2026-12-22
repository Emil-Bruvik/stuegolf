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
    this.hemi = new T.HemisphereLight('#fff1dc', '#5d8a5a', .62); this.sunL = new T.DirectionalLight('#ffe2b8', .72); this.sunL.position.set(-60, 55, 25); this.s.add(this.hemi, this.sunL);
    this.pad = 0; this.t = 0; this.hole = null; this.trail = [];
    this.backdrop(); this.props(); this.weather();
  }
  static mat(c, o) { return new THREE.MeshLambertMaterial({ color: c, ...o }); }

  backdrop() {
    const T = THREE, c = document.createElement('canvas'); c.width = 4; c.height = 256;
    const x = c.getContext('2d');
    const map = new T.CanvasTexture(c); map.encoding = T.sRGBEncoding;
    this.skyC = c; this.skyMap = map;
    this.sky = new T.Group();
    this.sky.add(new T.Mesh(new T.SphereGeometry(3000, 24, 24), new T.MeshBasicMaterial({ map, side: T.BackSide, fog: false, depthWrite: false })));
    const sun = this.sunD = new T.Mesh(new T.CircleGeometry(120, 40), new T.MeshBasicMaterial({ color: '#fff3d6', fog: false, transparent: true })); this.hills = []; this.haze = { value: .5 };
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
      const mt = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false, transparent: true }); this.hills.push(mt); const ring = new T.Mesh(geo, mt); (this.rings ??= []).push(ring); ring.renderOrder = -9 + k; this.sky.add(ring);
    });
    // Lønahorgi, broad and snow-topped above Voss
    const pos = [], cols = [], n = 26, m = 9, rad = 1080, top = 370, R = Phys.rng(12), lift = [...Array(n)].map(() => .8 + R() * .4), rock = new T.Color('#5f7f86'), wood = new T.Color('#3f6f5c'), ice = new T.Color('#f4f7f8');
    const pt = (i, j) => { const a = i % n / n * Math.PI * 2, f = j / m, h = top * Math.pow(1 - f, 1.25) * (j ? .82 + .3 * Math.sin(i % n * 2.4 + j) * f * (1 - f) * 2 : 1); return [Math.sin(a) * rad * f * lift[i % n], h - 8, Math.cos(a) * rad * .62 * f]; };
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) for (const t of [[pt(i, j), pt(i, j + 1), pt(i + 1, j + 1)], [pt(i, j), pt(i + 1, j + 1), pt(i + 1, j)]]) {
      const y = (t[0][1] + t[1][1] + t[2][1]) / 3, c = (y > top * .46 + 30 * Math.sin(i * 1.9) ? ice : y > top * .24 ? rock : wood).clone().multiplyScalar(.9 + .14 * Math.sin(i / n * Math.PI * 2 + 2.2)); for (const v of t) { pos.push(...v); cols.push(c.r, c.g, c.b); }
    }
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); pg.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    const pm = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false, transparent: true }); this.hills.push(pm); this.peak = new T.Mesh(pg, pm); this.peak.renderOrder = -6; this.peak.position.set(330, 0, -1500); this.sky.add(this.peak);
    { // Mount Fuji: a wide, even cone with a snow cap that runs down in streaks
      const pos = [], cols = [], n = 72, m = 26, top = 262, rad = 760, low = new T.Color('#5d8590'), mid = new T.Color('#6a80a6'), snow = new T.Color('#fbfaf8'), c = new T.Color();
      const line = i => .56 + .07 * Math.sin(i * 1.7) + .05 * Math.sin(i * 4.1 + 1) + (i % 2 ? .05 : 0), at = (i, j) => { const f = j / m, a = i / n * Math.PI * 2, q = .045 + .955 * f; return [Math.sin(a) * rad * q * (1 + .012 * Math.sin(i * 2.3)), top * (Math.pow(1 - f, 1.75) + (j === 0 ? -.01 * (i % 3) : 0)) - 8, Math.cos(a) * rad * .6 * q]; };
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) for (const t of [[at(i, j), at(i, j + 1), at(i + 1, j + 1)], [at(i, j), at(i + 1, j + 1), at(i + 1, j)]]) {
        const y = (t[0][1] + t[1][1] + t[2][1]) / 3 / top, sh = .93 + .11 * Math.sin(i / n * Math.PI * 2 - .9); c.copy(low).lerp(mid, Phys.clamp(y * 2.4, 0, 1)); if (y > line(i)) c.copy(snow); c.multiplyScalar(sh); for (const v of t) { pos.push(...v); cols.push(c.r, c.g, c.b); }
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cols, 3)); const f = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false, transparent: true }); this.hills.push(f);
      this.fuji = new T.Mesh(g, f); this.fuji.renderOrder = -7.5; this.fuji.position.set(210, 0, -1600); this.sky.add(this.fuji);
    }
    this.s.add(this.sky);
    // all water: slow ripples, brighter towards the horizon, with small glints
    this.water = new T.ShaderMaterial({
      fog: true, side: T.DoubleSide, uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { t: { value: 0 }, deep: { value: new T.Color('#2f7f92') }, sky: { value: new T.Color('#f3d3b4') } }]),
      vertexShader: '#include <fog_pars_vertex>\nvarying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; vec4 mvPosition = viewMatrix * p; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: `#include <common>
#include <fog_pars_fragment>
uniform float t; uniform vec3 deep, sky; varying vec3 w;
void main(){ vec3 e = cameraPosition - w; float d = length(e), near = exp(-d * .011), f = pow(1. - abs(e.y) / d, 3.);
float a = sin(w.x * .55 + t * .8 + 1.7 * sin(w.z * .31 + t * .35)) * sin(w.z * .8 - t * .6 + 1.9 * sin(w.x * .23)), b = sin(w.x * 1.9 - t * 1.3 + 2. * sin(w.z * .9)) * sin(w.z * 2.3 + t * 1.1);
vec3 c = mix(deep, mix(deep * 1.9, sky, .35), .06 + .42 * f) * (1. + near * (.13 * a + .07 * b)); c += smoothstep(.82, 1., a * .7 + b * .5) * near * .32;
gl_FragColor = vec4(c, 1.);
#include <fog_fragment>
#include <encodings_fragment>
}` });
    const sea = new T.Mesh(new T.CircleGeometry(2900, 48), this.water);
    sea.rotation.x = -Math.PI / 2; sea.position.y = -5; this.s.add(sea);
  }

  // ---------- weather and time of day ----------
  weather() {
    const T = THREE, S = this.sky;
    // clouds: groups of flattened blobs that drift round the horizon
    const R = Phys.rng(31), o = new T.Object3D(); this.clouds = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshLambertMaterial({ color: '#ffffff', emissive: '#8f979c', fog: false, flatShading: true }), 96); this.clouds.frustumCulled = false;
    for (let i = 0; i < 96; i++) {
      if (i % 6 === 0) this.cl = { a: (i / 6 * 5 % 16) / 16 * 6.283 + R() * .3, d: 1000 + R() * 900, y: 330 + R() * 330, k: 62 + R() * 62 };
      const c = this.cl, u = i % 6 - 2.5; o.position.set(Math.sin(c.a) * c.d + Math.cos(c.a) * u * c.k * .8, c.y + R() * c.k * .3 - Math.abs(u) * c.k * .09, -Math.cos(c.a) * c.d + Math.sin(c.a) * u * c.k * .8); o.scale.set(c.k * (1.1 - Math.abs(u) * .17), c.k * (.62 - Math.abs(u) * .1), c.k * (.95 - Math.abs(u) * .14)); o.rotation.set(0, R() * 6, 0); o.updateMatrix(); this.clouds.setMatrixAt(i, o.matrix);
    }
    S.add(this.clouds);
    // rainbow, opposite the sun
    this.bow = new T.Group(); ['#d9534a', '#e8923e', '#ecd34f', '#63b562', '#4a93cf', '#7a62b8'].forEach((c, i) => this.bow.add(new T.Mesh(new T.RingGeometry(700 - i * 13, 714 - i * 13, 72, 1, 0, Math.PI), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, fog: false, depthWrite: false, side: T.DoubleSide })))); this.bow.position.set(260, -60, -1900); S.add(this.bow);
    // rain and snow fall in a box that follows the camera, but stay put in the world
    const make = (n, two) => { const pos = [], e = [], id = []; for (let i = 0; i < n; i++) { const a = [Math.random(), Math.random(), Math.random()], q = Math.random(); for (let k = 0; k < (two ? 2 : 1); k++) { pos.push(...a); e.push(k); id.push(q); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('e', new T.Float32BufferAttribute(e, 1)); g.setAttribute('id', new T.Float32BufferAttribute(id, 1)); return g; };
    const U = () => ({ t: { value: 0 }, eye: { value: new T.Vector3() }, wind: { value: new T.Vector2() }, amt: { value: 0 }, px: { value: Math.min(devicePixelRatio || 1, 2) } }), head = 'attribute float e, id; uniform float t, amt, px; uniform vec3 eye; uniform vec2 wind;\n';
    this.rain = new T.LineSegments(make(2800, true), new T.ShaderMaterial({ uniforms: U(), transparent: true, depthWrite: false,
      vertexShader: head + 'void main(){ vec3 p = position * vec3(46., 24., 46.); p.y = mod(p.y - t * 21. - eye.y, 24.) - 9. + eye.y; p.xz = mod(p.xz + wind * t - eye.xz, 46.) - 23. + eye.xz; p += e * vec3(-wind.x * .035, .75, -wind.y * .035); gl_Position = id < amt ? projectionMatrix * viewMatrix * vec4(p, 1.) : vec4(9., 9., 9., 1.); }', fragmentShader: 'void main(){ gl_FragColor = vec4(.82, .88, .93, .5); }' }));
    this.snow = new T.Points(make(1500, false), new T.ShaderMaterial({ uniforms: U(), transparent: true, depthWrite: false,
      vertexShader: head + 'void main(){ vec3 p = position * vec3(40., 20., 40.); p.y = mod(p.y - t * 1.7 - eye.y, 20.) - 8. + eye.y; p.xz = mod(p.xz + wind * t * .6 + vec2(sin(t * .9 + id * 40.), cos(t * .7 + id * 60.)) * .5 - eye.xz, 40.) - 20. + eye.xz; vec4 m = viewMatrix * vec4(p, 1.); gl_Position = id < amt ? projectionMatrix * m : vec4(9., 9., 9., 1.); gl_PointSize = clamp(px * 46. / -m.z, 1.5, 9. * px); }', fragmentShader: 'void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(1., 1., 1., .88); }' }));
    // cherry petals or maple leaves, on the holes that have them
    const pu = U(); pu.c1 = { value: new T.Color() }; pu.c2 = { value: new T.Color() }; this.petals = new T.Points(make(520, false), new T.ShaderMaterial({ uniforms: pu, transparent: true, depthWrite: false,
      vertexShader: 'varying float v, q;\n' + head + 'void main(){ vec3 p = position * vec3(44., 16., 44.); p.y = mod(p.y - t * (.55 + id * .5) - eye.y, 16.) - 6. + eye.y; p.xz = mod(p.xz + (wind * .8 + vec2(.5, .2)) * t + vec2(sin(t * 1.1 + id * 50.), cos(t * .9 + id * 70.)) * .9 - eye.xz, 44.) - 22. + eye.xz; vec4 m = viewMatrix * vec4(p, 1.); gl_Position = id < amt ? projectionMatrix * m : vec4(9., 9., 9., 1.); gl_PointSize = clamp(px * 62. / -m.z, 2., 15. * px); v = fract(id * 91.7); q = t * (1.5 + v * 2.) + id * 90.; }',
      fragmentShader: 'uniform vec3 c1, c2; varying float v, q; void main(){ vec2 p = gl_PointCoord - .5; float c = cos(q), s = sin(q); p = mat2(c, -s, s, c) * p; p.x *= 1.35 + .9 * abs(sin(q * 1.3)); if (length(p) > .46) discard; gl_FragColor = vec4(mix(c1, c2, v), .92);\n#include <encodings_fragment>\n}' }));
    this.petals.frustumCulled = false; this.rain.frustumCulled = this.snow.frustumCulled = false; this.s.add(this.rain, this.snow, this.petals);
    this.calm = matchMedia('(prefers-reduced-motion:reduce)').matches; this.flash = 0; this.next = 4;
  }
  // The sky and light wanted for a kind of weather at a time of day (0 = morning, 1 = sunset), as one list of numbers to blend
  static env(course, kind, time, from) {
    const jp = course === 2, C = h => new THREE.Color(h), P = {
      dawn: ['#4b82b8', '#a5c6de', '#f4dcd3', '#ffd6bd', '#ffd6bd', '#ecdcd8'], day: ['#1f6fb0', '#6db3dc', '#cfe8f0', '#e3f1ef', '#e3f1ef', '#d5e8ea'], dusk: ['#2e7ea6', '#7fbcc8', '#f6dcb8', '#ffc995', '#ffc995', '#f3d3b4'], sunset: ['#2f5488', '#8d8bb4', '#f0ab84', '#ff9a66', '#ff9a66', '#e9bfa4'],
      over: ['#7d8e9a', '#a1afb7', '#bfc9cd', '#ced5d6', '#ced5d6', '#c0cacd'], storm: ['#3f4b58', '#5d6a76', '#808c93', '#929da1', '#929da1', '#8a969c'], mist: ['#bac5c9', '#cdd5d7', '#dce1e1', '#e3e6e5', '#e3e6e5', '#d8dede'], snow: ['#9aa8b4', '#bbc6ce', '#d7dee2', '#e4e9eb', '#e4e9eb', '#d7dee2'],
    }, K = Weather.KINDS[kind], steps = [[0, 'dawn'], [.22, 'day'], [.62, 'day'], [.84, 'dusk'], [1, 'sunset']], out = []; let i = 0; while (i < 3 && time > steps[i + 1][0]) i++;
    if (jp) Object.assign(P, { dawn: ['#7f9fd0', '#c3c4e2', '#f6d3dc', '#ffc9c4', '#ffc9c4', '#f1d9de'], day: ['#4a93cf', '#98cbe6', '#dfeef2', '#f7ecec', '#f7ecec', '#e6eef0'], dusk: ['#5f86c0', '#b3add8', '#f3bfcf', '#ffb9a8', '#ffb9a8', '#f0cdd2'], sunset: ['#3d4c8f', '#8f76b3', '#ea8fa0', '#ff9a78', '#ff9a78', '#e3adb6'] });
    const f = Phys.clamp((time - steps[i][0]) / (steps[i + 1][0] - steps[i][0]), 0, 1), low = Math.max(1 - time / .22, (time - .7) / .3, 0), push = c => out.push(c.r, c.g, c.b);
    for (let n = 0; n < 6; n++) push(C(P[steps[i][1]][n]).lerp(C(P[steps[i + 1][1]][n]), f).lerp(C(P[K.sky][n]), K.k)); // 0-17: five sky colours, then the haze
    push(C('#fff4e0').lerp(C('#ffb77c'), low).lerp(C('#dfe6ea'), K.k)); // 18-20 sunlight
    push(C(['#1c7899', '#1f6ea8', '#2a8791'][course]).lerp(C('#48697a'), K.k * .55)); // 21-23 water
    out.push(...K.fog, K.light * (1 - .12 * low), K.cloud, K.rain, K.snow, K.soft, 1 - K.k, kind === 'clear' && ['rain', 'drizzle', 'storm'].includes(from) ? 1 : 0, Phys.clamp(K.fog[1] / 900, .1, 1), Math.sin(Math.PI * (.14 + .72 * time))); // 24 near, 25 far, 26 light, 27 cloud, 28 rain, 29 snow, 30 wet, 31 sun, 32 rainbow, 33 hills, 34 sun height
    return out;
  }
  setWeather(kind, time, from, now) { this.kind = kind; this.want = Scene3D.env(this.hole.course, kind, time, from); if (now || !this.env) { this.env = [...this.want]; this.dirty = true; } }
  sky3(dt, wind) {
    const T = THREE, E = this.env, W = this.want, k = 1 - Math.exp(-dt * .6); if (!E) return; let move = 0; for (let i = 0; i < E.length; i++) { const d = W[i] - E[i]; if (i < 24) move = Math.max(move, Math.abs(d)); E[i] += d * k; }
    const col = (c, i) => c.setRGB(E[i], E[i + 1], E[i + 2], T.LinearSRGBColorSpace), tmp = this.tmp ??= new T.Color(); this.fl = (this.fl || 0) + 1;
    if (this.dirty || move > .004 && this.fl % 4 === 0) { const x = this.skyC.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); [0, .28, .42, .5, 1].forEach((p, i) => g.addColorStop(p, '#' + col(tmp, i * 3).getHexString())); x.fillStyle = g; x.fillRect(0, 0, 4, 256); this.skyMap.needsUpdate = true; this.dirty = false; }
    // lightning now and then in a storm
    if (this.kind === 'storm' && this.want === W && E[28] > .7) { this.next -= dt; if (this.next < 0) { this.next = 6 + Math.random() * 9; if (!this.calm) { this.flash = 1; this.bolt(); } this.onThunder?.(); } } this.flash = Math.max(0, this.flash - dt * 3.2); if (this.boltM) this.boltM.visible = this.flash > .45;
    const L = E[26], fl = this.flash * .55; col(this.s.fog.color, 15); this.s.fog.near = E[24]; this.s.fog.far = E[25]; this.hemi.intensity = .62 * (.35 + .65 * L) + fl; this.sunL.intensity = .74 * L * (.3 + .7 * E[31]); col(this.sunL.color, 18); this.sunL.position.set(-60, 22 + 42 * E[34], 25);
    this.water.uniforms.sky.value.copy(this.s.fog.color); col(this.water.uniforms.deep.value, 21).multiplyScalar(.45 + .55 * L);
    this.haze.value = 1 - .52 * E[33]; this.hills.forEach(m => { m.color.setScalar(.42 + .58 * L + fl * .5); m.opacity = E[33]; m.visible = E[33] > .12; }); this.sunD.material.opacity = Math.pow(E[31], 2) * .95; this.sunD.position.set(-820, 60 + 560 * E[34], -2500); this.sunD.material.color.copy(this.sunL.color);
    this.clouds.count = Math.round(E[27] * 16) * 6; this.clouds.visible = this.clouds.count > 0; this.clouds.material.color.setScalar(.5 + .5 * L); this.clouds.material.emissive.setRGB(.3, .33, .36).multiplyScalar(L * L * .95 + fl); this.clouds.rotation.y = this.t * .0035;
    this.bow.children.forEach(m => { m.material.opacity = E[32] * .32; }); this.bow.visible = E[32] > .03;
    const fall = { petals: ['#ffd3e0', '#f7a8c4'], leaves: ['#d8472e', '#eda23a'] }[this.hole.jp && Phys.THEMES[this.hole.theme].deco]; if (fall) { this.petals.material.uniforms.c1.value.set(fall[0]); this.petals.material.uniforms.c2.value.set(fall[1]); }
    this.glow.emissiveIntensity = Phys.clamp(1.5 - E[34] * 1.5 + (1 - L) * 1.2, .15, 1.3);
    for (const [m, a] of [[this.rain, E[28]], [this.snow, E[29]], [this.petals, fall ? (1 - .8 * E[28]) * Phys.clamp(.34 + .1 * Math.hypot(wind?.x || 0, wind?.z || 0), 0, 1) : 0]]) { m.visible = a > .02; const u = m.material.uniforms; u.t.value = this.t % 600; u.amt.value = a; u.eye.value.copy(this.eye); u.wind.value.set(wind?.x || 0, -(wind?.z || 0)); }
    for (const m of this.wet || []) { m.color.set(m.base || '#ffffff').multiplyScalar(1 - .2 * E[30] * (1 - E[29])); m.emissive.setScalar(.1 * E[29]); }
  }
  bolt() { const T = THREE, x = (Math.random() - .5) * 1100, p = []; for (let i = 0; i <= 9; i++) p.push(new T.Vector3(x + (Math.random() - .5) * 90 + i * 9, 560 - i * 60, -1400)); if (this.boltM) { this.sky.remove(this.boltM); this.boltM.geometry.dispose(); } this.boltM = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p, false, 'catmullrom', .05), 36, 2.6, 4), new T.MeshBasicMaterial({ color: '#f4f6ff', fog: false })); this.sky.add(this.boltM); }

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
    this.dots = new T.InstancedMesh(new T.CircleGeometry(1, 12), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .85, depthTest: false, fog: false }), 44);
    this.dots.frustumCulled = false;
    this.ring = new T.Mesh(new T.RingGeometry(.78, 1, 40), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .9, side: T.DoubleSide, depthTest: false, fog: false }));
    this.ring.rotation.x = -Math.PI / 2;
    // ball tracer
    const g = new T.BufferGeometry(); this.maxTrail = 420;
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.maxTrail * 6), 3));
    const idx = []; for (let i = 0; i < this.maxTrail - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx);
    this.tracer = new T.Mesh(g, new T.MeshBasicMaterial({ color: '#ff5a36', side: T.DoubleSide, transparent: true, opacity: .92, depthWrite: false, fog: false }));
    this.tracer.frustumCulled = false;
    this.golfer(); this.discs();
    this.s.add(this.ball, this.shade, this.others, this.flag, this.cup, this.dots, this.ring, this.tracer, this.man, this.basket, this.disc, this.thrower);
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

  discs() {
    const T = THREE, M = Scene3D.mat, cyl = (a, b, h, c, n = 12) => new T.Mesh(new T.CylinderGeometry(a, b, h, n), c), steel = M('#c4ccd0'), B = this.basket = new T.Group();
    const pole = cyl(.03, .03, 1.62, steel); pole.position.y = .81;
    const tray = new T.Mesh(new T.CylinderGeometry(.33, .3, .2, 20, 1, true), M('#aeb8bd', { side: T.DoubleSide, wireframe: true })), floor = cyl(.31, .31, .02, M('#8c969b'), 20), lip = new T.Mesh(new T.TorusGeometry(.33, .018, 6, 28), steel); tray.position.y = .64; floor.position.y = .54; lip.position.y = .74; lip.rotation.x = Math.PI / 2;
    const band = new T.Mesh(new T.CylinderGeometry(.3, .3, .15, 24, 1, true), M('#f0b429', { side: T.DoubleSide, emissive: '#5a3c00' })); band.position.y = 1.53; B.add(pole, tray, floor, lip, band);
    const pts = []; for (const [n, r0, r1] of [[14, .28, .09], [9, .18, .06]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283, at = k => { const q = r0 + (r1 - r0) * Math.sin(k * 1.571); return [Math.cos(a) * q, 1.47 - k * .72, Math.sin(a) * q]; }; for (let k = 0; k < 6; k++) pts.push(...at(k / 6), ...at((k + 1) / 6)); }
    const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); this.chains = new T.LineSegments(cg, new T.LineBasicMaterial({ color: '#e9eef0' })); B.add(this.chains);
    const flag = new T.Mesh(new T.ConeGeometry(.09, .3, 4), M('#e23b22', { emissive: '#5a1206' })); flag.position.y = 1.78; flag.rotation.x = Math.PI; B.add(flag);
    // disc, with a stamp so that the spin shows
    const prof = [[0, .012], [.07, .012], [.088, .008], [.104, -.002], [.108, -.01], [.1, -.012], [.094, -.004], [0, .004]].map(p => new T.Vector2(...p));
    this.discG = new T.LatheGeometry(prof, 32); const D = this.disc = new T.Group(); this.discM = M('#ffffff', { side: T.DoubleSide, emissive: '#222222' });
    const stamp = new T.Mesh(new T.PlaneGeometry(.09, .03), new T.MeshBasicMaterial({ color: '#ffffff', side: T.DoubleSide })); stamp.rotation.x = -Math.PI / 2; stamp.position.set(.03, .0135, 0); this.spinG = new T.Group(); this.spinG.add(new T.Mesh(this.discG, this.discM), stamp); D.add(this.spinG);
    // thrower: turns side-on for a backhand, faces the target for a forehand
    const W = this.thrower = new T.Group(), skin = M('#e6ad86'), dark = M('#23343f'), white = M('#ffffff'); this.bodyG = new T.Group();
    for (const x of [-.14, .14]) { const leg = cyl(.095, .075, .84, dark), shoe = new T.Mesh(new T.BoxGeometry(.12, .08, .28), white); leg.position.set(x, .46, 0); shoe.position.set(x * 1.1, .04, -.05); this.bodyG.add(leg, shoe); }
    const body = cyl(.2, .15, .62, this.shirt), head = new T.Mesh(new T.SphereGeometry(.135, 18, 14), skin), cap = new T.Mesh(new T.SphereGeometry(.148, 18, 10, 0, 6.3, 0, 1.5), this.shirt), peak = cyl(.12, .12, .02, this.shirt, 16), off = cyl(.048, .04, .55, this.shirt), hand = new T.Mesh(new T.SphereGeometry(.06, 10, 8), skin);
    body.position.y = 1.16; body.scale.x = 1.25; head.position.y = 1.66; cap.position.y = 1.69; peak.position.set(0, 1.69, -.13); off.position.set(-.27, 1.18, -.04); off.rotation.z = -.16; hand.position.set(-.32, .89, -.04); this.off = [off, hand]; this.bodyG.add(body, head, cap, peak, off, hand);
    this.armG = new T.Group(); this.armG.position.y = 1.34; const arm = cyl(.05, .04, .62, this.shirt), fist = new T.Mesh(new T.SphereGeometry(.062, 10, 8), skin); arm.rotation.x = Math.PI / 2; arm.position.set(0, -.06, -.32); fist.position.set(0, -.08, -.65);
    this.held = new T.Group(); this.held.add(new T.Mesh(this.discG, this.discM)); this.held.position.set(0, -.08, -.78); this.armG.add(arm, fist, this.held);
    const sh = new T.Mesh(new T.CircleGeometry(.42, 20), this.shade.material); sh.rotation.x = -Math.PI / 2; sh.position.y = .03; W.add(this.bodyG, this.armG, sh);
  }

  // Paint the hole from above; used for the whole course and again, sharper, for the green
  paint(x, H) {
    const el = (e, k) => { x.beginPath(); x.ellipse(e[0], e[1], e[2] * k, e[3] * k, 0, 0, 7); };
    const bl = (e, k) => { x.beginPath(); for (let a = 0; a < 6.3; a += .12) { const q = Phys.wob(e, a) * k; x.lineTo(e[0] + Math.cos(a) * e[2] * q, e[1] + Math.sin(a) * e[3] * q); } x.closePath(); };
    const path = to => { x.beginPath(); H.line.forEach((p, i) => { if (to && p[1] < (H.disc ? 0 : 38)) return; x.lineTo(p[0], p[1]); }); };
    const r = Phys.rng(H.seed * 31), L = H.len, TH = Phys.THEMES[H.theme], blot = (n, cols, a, big, ok) => { for (let i = 0; i < n; i++) { const X = (r() - .5) * 240, Z = -45 + r() * (L + 140), k = big * (.4 + r()); if (ok && !ok(X, Z)) continue; x.fillStyle = cols[i % cols.length]; x.globalAlpha = a; x.beginPath(); x.ellipse(X, Z, k, k * (.5 + r() * .5), r() * 3, 0, 7); x.fill(); } x.globalAlpha = 1; };
    x.fillStyle = TH.rough[0]; x.fillRect(-130, -60, 260, L + 180);
    for (let i = 0; i < 2600; i++) { x.fillStyle = r() < .5 ? TH.rough[1] : TH.rough[2]; x.globalAlpha = .5; x.beginPath(); x.ellipse((r() - .5) * 240, -50 + r() * (L + 150), .5 + r() * 2.4, .4 + r() * 1.2, 0, 0, 7); x.fill(); }
    if (TH.deco === 'heather') { blot(260, ['#8b6592', '#9c7aa0', '#7a6a55'], .42, 3.2); blot(500, ['#a873a8', '#6f8f4a'], .6, .7); }
    if (TH.deco === 'fescue') { blot(420, ['#c9b566', '#b9a65a', '#d6c67e'], .4, 3.4); blot(900, ['#d9c987', '#a8984e'], .55, .6); }
    if (TH.deco === 'moss') { blot(260, ['#5f9a3a', '#2f6330', '#6a5a3c'], .4, 2.6); }
    if (TH.deco === 'reeds') blot(240, ['#7f9f4a', '#8aa554', '#4b7a3c'], .4, 3);
    if (TH.deco === 'flowers') for (let i = 0; i < 90; i++) { const X = (r() - .5) * 220, Z = -40 + r() * (L + 120), c = ['#ffffff', '#f3d34e', '#e08ab8', '#8f82dd', '#f07f4a'][i % 5]; x.fillStyle = c; x.globalAlpha = .9; for (let k = 0; k < 26; k++) { x.beginPath(); x.arc(X + (r() + r() - 1) * 5, Z + (r() + r() - 1) * 4, .1 + r() * .14, 0, 7); x.fill(); } }
    const litter = { leaves: H.jp ? ['#d8472e', '#eda23a', '#b83324'] : ['#d9a13a', '#c9772f', '#b8b04a'], petals: ['#ffd9e4', '#f9b6cd', '#ffffff'] }[TH.deco];
    if (litter) for (const t of H.trees) for (let k = 0; k < (TH.deco === 'petals' ? 34 : 14); k++) { x.fillStyle = litter[k % 3]; x.globalAlpha = .7; x.beginPath(); x.arc(t.x + (r() + r() - 1) * t.r * 1.5, t.z + (r() + r() - 1) * t.r * 1.5, .12 + r() * .16, 0, 7); x.fill(); }
    x.globalAlpha = 1;
    if (H.land) for (let i = 0; i < 900; i++) { // a wooded slope outside the course
      const a = (r() - .5) * 256, b = -50 + r() * (L + 160); if (H.edge(a, b)[1] > .12) { x.fillStyle = r() < .5 ? '#356f38' : '#2f6535'; x.globalAlpha = .7; x.beginPath(); x.ellipse(a, b, 3 + r() * 5, 2 + r() * 4, 0, 0, 7); x.fill(); }
    }
    for (const e of H.deep) for (let i = 0; i < e[2] * e[3] * .55; i++) { const a = r() * 6.3, q = Math.sqrt(r()); x.fillStyle = ['#b7a75a', '#8f9a48', '#6d8a3d'][i % 3]; x.globalAlpha = .75; x.beginPath(); x.ellipse(e[0] + Math.cos(a) * q * e[2], e[1] + Math.sin(a) * q * e[3], .5 + r(), .35 + r() * .5, 0, 0, 7); x.fill(); }
    x.globalAlpha = 1; x.lineCap = x.lineJoin = 'round';
    if (H.par > 3 || H.disc) {
      if (H.disc) for (const [c, w] of [['#5fa547', 6], ['#74bd52', 0]]) { path(1); x.strokeStyle = c; x.lineWidth = H.fw * 2 + w; x.stroke(); }
      else for (const [c, w] of [['#5fa547', 6], ['#74bd52', 0]]) for (let z = 38; z < L; z += 2.5) { x.fillStyle = c; x.beginPath(); x.arc(H.mid(z), z, H.fwAt(z) + w / 2, 0, 7); x.fill(); } // as wide as the fairway is at each spot
      x.save(); x.globalCompositeOperation = 'source-atop'; x.strokeStyle = '#83ca5e'; x.lineCap = 'butt'; // mowing bands
      for (let k = 6; k < 38; k += 2) { const a = H.line[k], b = H.line[k + 1]; if (H.disc || a[1] < 40) continue; x.lineWidth = H.fwAt((a[1] + b[1]) / 2) * 2 - 1.2; x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); }
      x.restore();
      for (const [a, b] of H.cuts) { // a break in the fairway: rough grass from side to side
        const edge = (z, k) => { for (let i = 0; i <= 60; i++) { const X = -60 + (k > 0 ? i : 60 - i) * 2; x.lineTo(X, z - 2.4 * Math.sin(X * .21 + H.seed) - 1.1 * Math.sin(X * .53)); } };
        x.save(); x.beginPath(); edge(a, 1); edge(b, -1); x.closePath(); x.clip(); x.fillStyle = TH.rough[0]; x.fillRect(-60, a - 8, 120, b - a + 16);
        for (let i = 0; i < 420; i++) { x.fillStyle = [TH.rough[1], TH.rough[2], TH.deco === 'fescue' ? '#c9b566' : TH.rough[1]][i % 3]; x.globalAlpha = .6; x.beginPath(); x.ellipse(-60 + r() * 120, a - 6 + r() * (b - a + 12), .5 + r() * 1.6, .4 + r() * .9, 0, 0, 7); x.fill(); } x.restore();
      }
    }
    const G = [H.gx, H.len, H.gr, H.gr];
    if (H.disc) { // the 10 m putting circle and a gravel ring under the basket
      x.fillStyle = '#7fc659'; el(G, 1); x.fill(); x.strokeStyle = '#ffffff'; x.lineWidth = .16; x.setLineDash([.9, .7]); el(G, 1); x.stroke(); x.setLineDash([]);
      x.fillStyle = '#b8ad95'; el([H.gx, H.len, .9, .9], 1); x.fill(); x.fillStyle = '#a99c80'; x.fillRect(-2.1, -3.2, 4.2, 6.4);
    } else {
      x.fillStyle = '#74bd52'; el(G, 1 + 5 / H.gr); x.fill();
      x.save(); el(G, 1); x.fillStyle = '#9ddb6d'; x.fill(); x.clip(); x.fillStyle = '#a9e379';
      for (let k = -H.gr; k < H.gr; k += 4) x.fillRect(H.gx + k, L - 20, 2, 40); x.restore();
      x.fillStyle = '#83ca5e'; x.fillRect(-4, -5, 8, 10);
    }
    for (const e of H.sand) {
      x.fillStyle = '#5c9f43'; bl(e, 1.22); x.fill(); x.fillStyle = '#7cc257'; bl(e, 1.12); x.fill(); // turfed lip
      const SD = H.jp ? ['#5d574a', '#bdb7a8', '#d9d4c6', '#ebe7dc', '#a8a294'] : ['#6b5a38', '#cfae6e', '#e6cb91', '#f3dfac', '#c7a767']; // white gravel in Japan
      [1.015, .985, .84, .66].forEach((k, i) => { x.fillStyle = SD[i]; bl(e, k); x.fill(); });
      x.strokeStyle = SD[4]; x.globalAlpha = H.jp ? .85 : .55; x.lineWidth = H.jp ? .1 : .07; for (let k = .12; k < .94; k += .055) { bl(e, k); x.stroke(); } // raked
      for (let i = 0; i < 160; i++) { const a = r() * 6.3, q = Math.sqrt(r()) * .95 * Phys.wob(e, a); x.fillStyle = H.jp ? i % 2 ? '#ffffff' : '#a39d8e' : i % 2 ? '#fff3cf' : '#b8965a'; x.fillRect(e[0] + Math.cos(a) * q * e[2], e[1] + Math.sin(a) * q * e[3], .08, .08); }
      x.strokeStyle = '#4f9139'; x.globalAlpha = .9; x.lineWidth = .09; x.beginPath(); // grass hanging over the edge
      for (let a = 0; a < 6.3; a += .035) { const q = Phys.wob(e, a), o = 1.04, n = .985 - r() * .05; x.moveTo(e[0] + Math.cos(a) * e[2] * q * o, e[1] + Math.sin(a) * e[3] * q * o); x.lineTo(e[0] + Math.cos(a + .02) * e[2] * q * n, e[1] + Math.sin(a + .02) * e[3] * q * n); } x.stroke(); x.globalAlpha = 1;
    }
    for (const e of H.water) { x.fillStyle = '#6d8d45'; bl(e, 1.46); x.fill(); x.fillStyle = '#c2b384'; bl(e, 1.32); x.fill(); x.fillStyle = '#5b7a6a'; bl(e, 1.14); x.fill(); }
    for (const e of H.knoll) { x.fillStyle = '#8d9490'; el(e, .66); x.fill(); x.fillStyle = '#a7ada7'; el([e[0] - e[2] * .12, e[1] + e[3] * .1, e[2], e[3]], .4); x.fill(); x.fillStyle = '#5d8a4b'; for (let i = 0; i < 26; i++) { const a = r() * 6.3, q = r() * .6; x.beginPath(); x.ellipse(e[0] + Math.cos(a) * q * e[2], e[1] + Math.sin(a) * q * e[3], .6 + r() * 1.8, .5 + r(), a, 0, 7); x.fill(); } }
    for (const v of H.rivers) for (const [w, c] of [[v.w * 2 + 4.6, '#6d8d45'], [v.w * 2 + 1.7, '#a89c78'], [v.w * 2, '#4f7468']]) { x.beginPath(); for (let a = -126; a <= (v.ax === 'X' ? 126 : L + 120); a += 3) v.ax === 'X' ? x.lineTo(a, v.at(a)) : x.lineTo(v.at(a), a); x.strokeStyle = c; x.lineWidth = w; x.stroke(); }
    x.fillStyle = '#1f4d2a'; x.globalAlpha = .38;
    for (const t of H.trees) { x.beginPath(); x.ellipse(t.x + t.h * .42, t.z + t.h * .2, t.h * .5, t.r * .8, .44, 0, 7); x.fill(); }
    x.globalAlpha = 1;
    x.strokeStyle = '#b9a98a'; x.lineCap = 'butt'; // rocky shore
    for (const k of [1, -1]) { const w = H.land ? 9 : 13; x.lineWidth = H.land ? 7 : 9; x.beginPath(); let on = false; for (let z = -60; z < L + 130; z += 3) { const q = H.shore(k, z); if (q < 1e3) { on = true; x.lineTo(k * (q + w), z); } } if (on) x.stroke(); }
    if (!H.land) { x.lineWidth = 9; for (const z of [-34, L + 69]) { x.beginPath(); x.moveTo(-124, z); x.lineTo(124, z); x.stroke(); } }
  }
  ground(H, x0, z0, w, d, res, cell, lift, dig) { // dig: leave room for the finer patches that lie on top
    const T = THREE, c = document.createElement('canvas'); c.width = w * res; c.height = d * res;
    const x = c.getContext('2d'); x.setTransform(res, 0, 0, -res, -x0 * res, (z0 + d) * res); this.paint(x, H);
    const map = new T.CanvasTexture(c); map.encoding = T.sRGBEncoding; map.anisotropy = this.r.capabilities.getMaxAnisotropy();
    const g = new T.PlaneGeometry(w, d, Math.round(w / cell), Math.round(d / cell)), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i) + x0 + w / 2, Z = p.getY(i) + z0 + d / 2; p.setXYZ(i, X, H.h(X, Z) + lift - (dig && H.sand.some(e => Phys.blob(e, X, Z) < 1.24) ? 2.6 : 0), -Z); }
    g.computeVertexNormals();
    const mt = new T.MeshLambertMaterial({ map }); this.wet.push(mt); return new T.Mesh(g, mt);
  }

  load(H) {
    const T = THREE, M = Scene3D.mat;
    if (this.world) { this.s.remove(this.world); this.world.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); if (o.material !== this.water) o.material?.dispose(); }); }
    const W = this.world = new T.Group(); this.hole = H; this.wet = []; this.peak.visible = H.course === 1; this.fuji.visible = H.course === 2; this.rings.forEach(m => m.scale.set(1, H.course === 2 ? .5 : 1, 1)); this.koi = null; this.glow = new T.MeshLambertMaterial({ color: '#fff0cf', emissive: '#ffb04f' });
    W.add(this.ground(H, -124, -48, 248, H.len + 144, 3.4, 2, 0, true));
    const k = H.gr + 4, gx = H.gx - k, gz = H.len - k, green = this.ground(H, gx, gz, k * 2, k * 2, 24, .8, .035, true);
    W.add(green);
    for (const e of H.sand) { const a = e[2] * 1.32 + 3.6, b = e[3] * 1.32 + 3.6; W.add(this.ground(H, e[0] - a, e[1] - b, a * 2, b * 2, 22, .42, .06)); }
    if (H.land) { // the hillside carries on past the edge of the course, except where the lake is
      const plain = new T.MeshLambertMaterial({ color: H.jp ? '#44784a' : '#3a7340' }); plain.base = H.jp ? '#44784a' : '#3a7340'; this.wet.push(plain); // never quite lost in the haze, unless it is foggy
      plain.onBeforeCompile = c => { c.uniforms.haze = this.haze; c.fragmentShader = 'uniform float haze;\n' + c.fragmentShader.replace('#include <fog_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, min(haze, smoothstep(fogNear, fogFar, vFogDepth)));'); };
      const far = (x0, x1, z0, z1) => { const m = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), plain); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 12.5, -(z0 + z1) / 2); W.add(m); };
      const k = H.lake ? H.lake[0][0] === 'R' ? 1 : -1 : 0, e = H.len + 95; if (k !== -1) far(-900, -122, -700, e + 700); if (k !== 1) far(122, 900, -700, e + 700);
      far(k === -1 ? -80 : -124, k === 1 ? 80 : 124, e, e + 700); far(k === -1 ? -80 : -124, k === 1 ? 80 : 124, -700, -46);
    }
    if (H.ruin) for (const [dx, dz, w, d] of [[0, -3.5, 9, .8], [0, 3.5, 9, .8], [-4.5, 0, .8, 7], [4.5, 1.6, .8, 4]]) { const X = H.ruin[0] + dx, Z = H.ruin[1] + dz, m = new T.Mesh(new T.BoxGeometry(w, 1, d), M('#8f958f', { flatShading: true })); m.position.set(X, H.h(X, Z) + .2, -Z); W.add(m); } // old farm foundation
    for (const { e, y } of H.ponds) { const sh = new T.Shape(); for (let a = 0; a < 6.28; a += .16) { const q = Phys.wob(e, a) * 1.34; sh[a ? 'lineTo' : 'moveTo'](e[0] + Math.cos(a) * e[2] * q, e[1] + Math.sin(a) * e[3] * q); } const w = new T.Mesh(new T.ShapeGeometry(sh), this.water); w.rotation.x = -Math.PI / 2; w.position.y = y; W.add(w); }
    // rivers: a ribbon of water a little below the banks
    for (const v of H.rivers) {
      const pos = [], idx = [], end = v.ax === 'X' ? 126 : H.len + 100; let n = 0;
      for (let a = v.ax === 'X' ? -126 : -50; a <= end; a += 2.5, n++) { const c = v.at(a), cx = v.ax === 'X' ? a : c, cz = v.ax === 'X' ? c : a, y = H.dry(cx, cz) - v.dep * .5, q = (v.w + .9) * v.k(a); pos.push(...(v.ax === 'X' ? [cx, y, -(cz - q), cx, y, -(cz + q)] : [cx - q, y, -cz, cx + q, y, -cz])); if (n) { const i = n * 2; idx.push(i - 2, i - 1, i, i - 1, i + 1, i); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); W.add(new T.Mesh(g, this.water));
      if (v.ax === 'X' && v.w >= 2.2) { // a footbridge beside the line of play
        const l = H.line.reduce((a, p) => Math.abs(p[1] - v.at(p[0])) < Math.abs(a[1] - v.at(a[0])) ? p : a), X = l[0] + H.fw * .72, Z = v.at(X), len = v.w * 2 + 5, b = new T.Group(), wood = M('#9a7048'), rail = M('#c8321f'), y = Math.max(H.dry(X, Z - len / 2), H.dry(X, Z + len / 2));
        if (H.jp) b.add(this.arch(len, 1.1)); else { const deck = new T.Mesh(new T.BoxGeometry(2, .16, len), wood); b.add(deck); for (const k of [-.95, .95]) { const bar = new T.Mesh(new T.BoxGeometry(.09, .09, len), rail); bar.position.set(k, .95, 0); b.add(bar); for (let q = 0; q < 4; q++) { const post = new T.Mesh(new T.BoxGeometry(.09, .95, .09), rail); post.position.set(k, .47, (q / 3 - .5) * (len - .3)); b.add(post); } } }
        b.position.set(X, y + .22, -Z); W.add(b);
      }
    }
    // trees and the things scattered between them, each kind drawn in one go
    const o = new T.Object3D(), r = Phys.rng(H.seed * 5 + 3), col = new T.Color();
    const many = (geo, list, put, tone) => {
      if (!list.length) return; const m = new T.InstancedMesh(geo, M('#ffffff', { flatShading: true }), list.length);
      list.forEach((t, i) => { o.rotation.set(0, r() * 6, 0); put(t, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, col.set(tone).offsetHSL((r() - .5) * .03, 0, (r() - .5) * .06)); });
      m.frustumCulled = false; W.add(m);
    };
    // y, sx, sy: height, width and thickness of a part, as shares of the tree. off, turn: how far out from the trunk, and in which direction
    const at = (t, y, sx, sy, off = 0, turn = 0) => { const a = t.x * 7 + t.z * 3 + turn; o.position.set(t.x + Math.cos(a) * off * t.r, t.y + y * t.h, -t.z + Math.sin(a) * off * t.r); o.scale.set(sx * t.r, sy * t.h, sx * t.r); };
    const stem = (a, b) => new T.CylinderGeometry(a, b, 1, 6), cone = () => new T.ConeGeometry(1, 1, 8), ball = () => new T.IcosahedronGeometry(1, 1), bead = () => new T.IcosahedronGeometry(1, 0);
    const TREE = {
      spruce: [[stem(.12, .16), '#6b4a34', .1, 1, .24], [cone(), '#24594a', .36, 1.12, .46], [cone(), '#2c6852', .58, .86, .42], [cone(), '#37795a', .8, .56, .4]],
      pine: [[stem(.07, .12), '#b0683f', .34, 1, .72], [ball(), '#3a6a47', .68, .92, .1, .22], [ball(), '#46794f', .8, .78, .1, .24, 2.4], [ball(), '#528757', .92, .56, .085]],
      larch: [[stem(.09, .15), '#7a5a40', .14, 1, .32], [cone(), '#b58f35', .38, 1, .42], [cone(), '#c7a340', .6, .76, .4], [cone(), '#d6b850', .82, .5, .36]],
      birch: [[stem(.05, .085), '#f1ece2', .3, 1, .62], [ball(), '#a9b03e', .6, 1, .27], [ball(), '#c0bd4a', .82, .66, .19, .12]],
      aspen: [[stem(.08, .13), '#cfcbb8', .2, 1, .42], [ball(), '#8fae4a', .48, 1, .3], [ball(), '#a5bf58', .76, .78, .26]],
      oak: [[stem(.09, .15), '#6f5138', .2, 1, .46], [ball(), '#40702f', .55, .8, .24, .34], [ball(), '#4c7d36', .6, .78, .25, .36, 2.3], [ball(), '#5b8d40', .77, .82, .24, .1, 4.4]],
      rowan: [[stem(.06, .09), '#8a7a68', .24, 1, .5], [ball(), '#6d9845', .66, 1, .34], ...[0, 1.6, 3.1, 4.7].map((a, i) => [bead(), '#d6422b', .56 + i * .06, .17, .07, .86, a])],
      willow: [[stem(.08, .13), '#7d6a4e', .22, 1, .46], [ball(), '#86a852', .7, .96, .27], [new T.CylinderGeometry(.72, 1.02, 1, 10, 1, true), '#9aba60', .45, 1, .46]],
      apple: [[stem(.08, .12), '#6b4a34', .2, 1, .42], [ball(), '#74a94e', .67, 1, .34], ...[.4, 1.9, 3.3, 4.6, 5.6].map((a, i) => [bead(), i % 2 ? '#e8b63c' : '#d8382a', .5 + i * .07, .12, .055, .9, a])],
      sakura: [[stem(.07, .11), '#5b4239', .2, 1, .42], [ball(), '#f4a9c4', .58, .8, .23, .36], [ball(), '#f9c3d6', .63, .8, .24, .36, 2.2], [ball(), '#fbd6e2', .8, .8, .22, .1, 4.3], [ball(), '#ef94b6', .52, .56, .17, .55, 3.4]],
      maple: [[stem(.06, .1), '#5e473a', .2, 1, .44], [ball(), '#c43a26', .56, .84, .22, .3], [ball(), '#dc5a2c', .68, .8, .22, .3, 2.6], [ball(), '#e88838', .86, .56, .16, .05]],
      matsu: [[stem(.07, .12), '#6b4b3a', .34, 1, .68], [ball(), '#2f6146', .52, .62, .075, .55], [ball(), '#376c4c', .68, .66, .08, .45, 2.7], [ball(), '#437b56', .9, .72, .09, .05]],
      bamboo: [...[0, 1.3, 2.6, 3.9, 5.1].map((a, i) => [new T.CylinderGeometry(.045, .06, 1, 5), ['#86ab4f', '#7a9f47', '#94b85c'][i % 3], .46, 1, .92 + (i % 3) * .05, .55, a]), [ball(), '#7fae4c', .7, .95, .15, .35], [ball(), '#90bd58', .88, .85, .13, .3, 2.5]],
      cedar: [[stem(.1, .17), '#7a4a35', .16, 1, .34], [cone(), '#2a5a41', .42, 1, .44], [cone(), '#32674a', .63, .8, .4], [cone(), '#3d7755', .84, .52, .34]],
      ginkgo: [[stem(.07, .11), '#7d6d58', .2, 1, .42], [ball(), '#dcb02f', .46, 1, .25], [ball(), '#e8c23e', .68, .78, .23], [ball(), '#f0d056', .87, .46, .14]],
      snag: [[stem(.03, .3), '#9a9388', .5, 1, 1], [stem(.03, .12), '#a8a196', .66, 1, .26, .7]],
    };
    for (const k in TREE) { const list = H.trees.filter(t => t.kind === k); for (const [geo, tone, ...p] of TREE[k]) many(geo, list, t => at(t, ...p), tone); }
    // places in the rough, away from water and sand
    const TH = Phys.THEMES[H.theme], spots = (n, ok) => { const out = []; for (let i = 0; i < n * 5 && out.length < n; i++) { const X = (r() - .5) * 190, Z = -20 + r() * (H.len + 60); if (H.off(X, Z) > H.fw * (H.disc ? 1 : 1.25) + 1.5 && Math.hypot(X - H.gx, Z - H.len) > H.gr + 7 && Math.hypot(X, Z) > 9 && H.surf(X, Z) === 'rough' && (!ok || ok(X, Z))) out.push([X, H.h(X, Z), Z, .7 + r() * .7]); } return out; };
    const lay = (p, w, h, y = 0) => { o.position.set(p[0], p[1] + y * p[3], -p[2]); o.scale.set(w * p[3], h * p[3], w * p[3]); };
    many(bead(), spots(TH.deco === 'moss' || TH.deco === 'heather' ? 34 : 16), p => lay(p, 1, .7, .15), '#979d97');
    many(ball(), spots(TH.deco === 'fescue' ? 12 : 40), p => lay(p, 1.1, .75, .35), { heather: '#8d6392', reeds: '#7d9d49', leaves: H.jp ? '#c4523a' : '#a9893a', azalea: '#3f7d43' }[TH.deco] || '#4f8b3b');
    if (H.jp) this.japan(H, W, many, spots, lay, o, r);
    if (TH.deco === 'fescue') many(new T.ConeGeometry(1, 1, 5), spots(260), p => lay(p, .3, 1, .45), '#d6c37a');
    if (TH.sheep) { const flock = spots(9, (X, Z) => Math.abs(X) > 34); many(ball(), flock, p => { lay(p, 1, 1); o.position.y = p[1] + .75; o.scale.set(.62, .46, .42); }, '#f4f1e8'); many(bead(), flock, (p, i) => { o.rotation.y = 0; o.position.set(p[0] + .66, p[1] + .9, -p[2]); o.scale.set(.2, .22, .17); }, '#33302c'); many(new T.BoxGeometry(1, 1, 1), flock, p => { o.rotation.y = 0; o.position.set(p[0], p[1] + .2, -p[2]); o.scale.set(.6, .42, .28); }, '#4a443c'); }
    // reeds along ponds, and lilies on the still ones
    const rim = [], pads = []; for (const { e, y } of H.ponds) { for (let i = 0; i < (TH.deco === 'reeds' ? 90 : 26); i++) { const a = (TH.deco === 'reeds' ? r() * 6.283 : (r() * .5 + i % 3 * .33) * 6.283), q = Phys.wob(e, a) * (1.12 + r() * .12); rim.push([e[0] + Math.cos(a) * e[2] * q, y - .1, e[1] + Math.sin(a) * e[3] * q, .8 + r() * .7]); } if (TH.deco === 'reeds' || TH.deco === 'heather') for (let i = 0; i < 22; i++) { const a = 1 + r() * 2.2, q = .45 + r() * .5; pads.push([e[0] + Math.cos(a) * e[2] * q, y + .04, e[1] + Math.sin(a) * e[3] * q, .6 + r() * .7]); } }
    many(new T.ConeGeometry(1, 1, 4), rim, p => lay(p, .09, 1.5, .7), '#8c9f48'); many(new T.CylinderGeometry(1, 1, .05, 9), pads, p => lay(p, .45, 1), '#4f9a4c');
    if (!H.land) for (const [x, z, a] of [[132, H.len * .55, .5], [-138, H.len * .8, -.7]]) { const b = new T.Group(), hull = new T.Mesh(new T.CylinderGeometry(1.3, .8, 1, 4, 1), M('#ffffff')), mast = new T.Mesh(stem(.05, .05), M('#c9b08a')), sail = new T.Mesh(new T.BufferGeometry(), M('#fff6e6', { side: T.DoubleSide, emissive: '#6b665c' })); hull.scale.set(1, 1, 3); mast.scale.y = 8; mast.position.y = 4; sail.geometry.setAttribute('position', new T.Float32BufferAttribute([0, 8, 0, 0, 1.2, 0, 0, 1.2, 3.8], 3)); sail.geometry.computeVertexNormals(); b.add(hull, mast, sail); b.position.set(x, -4.7, -z); b.rotation.y = a; b.scale.setScalar(1.5); W.add(b); }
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
    if (H.disc) { const m = new T.Mesh(new T.BoxGeometry(3, .3, 5), M('#b9bcb8')); m.position.set(0, H.h(0, 0) - .06, 0); W.add(m); }
    else for (const s of [-2.6, 2.6]) { const m = new T.Mesh(new T.SphereGeometry(.14, 12, 10), M('#e23b22')); m.position.set(s, H.h(s, .4) + .12, -.4); W.add(m); }
    this.s.add(W);
    const c = H.cup, y = H.h(c.x, c.z); this.flag.position.set(c.x, y, -c.z); this.cup.position.set(c.x, y + .05, -c.z); this.basket.position.set(c.x, y, -c.z);
    this.trail = [];
  }

  // A curved red bridge, len metres long
  arch(len, rise, wide = 2.2) {
    const T = THREE, M = Scene3D.mat, b = new T.Group(), red = M('#cf3b27'), wood = M('#8a4a34'), cap = M('#d9b45a'), n = 11, at = k => [Math.sin(k * Math.PI) * rise, (k - .5) * len];
    for (let i = 0; i < n; i++) {
      const [y0, z0] = at(i / n), [y1, z1] = at((i + 1) / n), l = Math.hypot(y1 - y0, z1 - z0), a = -Math.atan2(y1 - y0, z1 - z0), put = (w, h, x, y, m) => { const e = new T.Mesh(new T.BoxGeometry(w, h, l + .06), m); e.position.set(x, (y0 + y1) / 2 + y, (z0 + z1) / 2); e.rotation.x = a; b.add(e); };
      put(wide, .16, 0, 0, wood); for (const k of [-1, 1]) { put(.11, .11, k * wide / 2, .98, red); put(.07, .07, k * wide / 2, .56, red); put(.12, .3, k * wide / 2, -.1, red); }
      if (i % 2 === 0 || i === n - 1) for (const k of [-1, 1]) { const p = new T.Mesh(new T.CylinderGeometry(.08, .08, 1.16, 8), red), c = new T.Mesh(new T.SphereGeometry(.12, 8, 6), cap); p.position.set(k * wide / 2, y0 + .55, z0); c.position.set(k * wide / 2, y0 + 1.2, z0); b.add(p, c); }
    }
    return b;
  }
  // What stands around on the Japanese course
  japan(H, W, many, spots, lay, o, r) {
    const T = THREE, M = Scene3D.mat, red = M('#cf3b27'), black = M('#2b2c30'), stone = M('#a4a69f', { flatShading: true }), roofM = M('#3f4a52', { flatShading: true }), wood = M('#6b4632'), paper = M('#f6f0e0', { emissive: '#3a3020' }), box = (w, h, d, m, x, y, z, g) => { const e = new T.Mesh(new T.BoxGeometry(w, h, d), m); e.position.set(x, y, z); g.add(e); return e; };
    const torii = () => { const g = new T.Group(); for (const k of [-1, 1]) { const p = new T.Mesh(new T.CylinderGeometry(.24, .3, 5.4, 12), red); p.position.set(k * 2.15, 2.7, 0); p.rotation.z = k * .035; const f = new T.Mesh(new T.CylinderGeometry(.36, .38, .5, 12), black); f.position.set(k * 2.24, .25, 0); g.add(p, f); const w = box(1.5, .34, .5, red, k * 3, 5.62, 0, g), c = box(1.7, .2, .72, black, k * 3.1, 5.88, 0, g); w.rotation.z = c.rotation.z = k * .16; } box(5, .34, .5, red, 0, 5.5, 0, g); box(5, .2, .72, black, 0, 5.77, 0, g); box(5.6, .3, .3, red, 0, 4.5, 0, g); box(.5, .8, .2, black, 0, 5, 0, g); return g; };
    const hip = (w, d, h, y, g, up = .42) => { const m = new T.Mesh(new T.CylinderGeometry(.707 * up, .707, h, 4, 1), roofM); m.rotation.y = Math.PI / 4; const k = new T.Group(); k.add(m); k.scale.set(w, 1, d); k.position.y = y; g.add(k); const e = new T.Mesh(new T.CylinderGeometry(.707, .76, .16, 4, 1), M('#2f383f')); e.rotation.y = Math.PI / 4; const q = new T.Group(); q.add(e); q.scale.set(w, 1, d); q.position.y = y - h / 2 - .06; g.add(q); };
    const make = {
      torii, big: torii,
      lantern: () => { const g = new T.Group(), c = (a, b, h, y, m = stone, n = 6) => { const e = new T.Mesh(new T.CylinderGeometry(a, b, h, n), m); e.position.y = y; g.add(e); }; c(.42, .5, .25, .12); c(.16, .2, 1, .72); c(.42, .3, .2, 1.3); c(.26, .26, .42, 1.6, this.glow); c(.1, .62, .36, 1.98); c(.02, .12, .24, 2.26); return g; },
      tea: () => { const g = new T.Group(); box(8.4, .3, 6.2, wood, 0, .7, 0, g); for (const x of [-3.9, 0, 3.9]) for (const z of [-2.8, 2.8]) box(.22, 3.4, .22, wood, x, 1.9, z, g); box(7.4, 2.5, 5, paper, 0, 2.1, 0, g); for (let x = -3.4; x <= 3.5; x += .85) for (const z of [-2.52, 2.52]) box(.06, 2.5, .05, wood, x, 2.1, z, g); for (const y of [1.6, 2.4, 3.2]) for (const z of [-2.52, 2.52]) box(7.4, .06, .05, wood, 0, y, z, g); box(1.5, 2, .06, this.glow, 1.7, 1.95, 2.54, g); hip(10.4, 8, 1.9, 4.3, g, .35); return g; },
      pagoda: () => { const g = new T.Group(); box(8.4, 1, 8.4, stone, 0, .5, 0, g); for (let i = 0; i < 5; i++) { const w = 6 - i * .72, y = 1 + i * 4; box(w, 2.5, w, M('#f3ece0'), 0, y + 1.25, 0, g); for (const k of [-1, 1]) { box(.3, 2.5, w + .1, red, k * w / 2, y + 1.25, 0, g); box(w + .1, .3, w + .12, red, 0, y + (k > 0 ? 2.4 : .15), 0, g); } box(1, 1.5, w + .14, i ? wood : this.glow, 0, y + 1.1, 0, g); hip(w + 3.8, w + 3.8, 1.5, y + 3.3, g, .4); } const s = new T.Mesh(new T.CylinderGeometry(.07, .16, 6, 8), M('#c9a24a')); s.position.y = 24; g.add(s); for (let i = 0; i < 6; i++) { const q = new T.Mesh(new T.TorusGeometry(.42 - i * .04, .07, 6, 14), M('#c9a24a')); q.rotation.x = Math.PI / 2; q.position.y = 22.4 + i * .55; g.add(q); } return g; },
    };
    for (const [kind, x, z, k = 1, turn = 0] of H.props || []) {
      if (kind === 'gates') { for (let i = 0; i < k; i++) { const g = torii(), X = x + Math.sin(i * .35) * 3, Z = z + i * 5.4; g.scale.setScalar(.82); g.rotation.y = Math.cos(i * .35) * .18; g.position.set(X, H.h(X, Z) - .1, -Z); W.add(g); } continue; }
      if (kind === 'drum') { const g = this.arch(k, Math.min(4.6, k * .13), 2.6); g.position.set(x, Math.max(H.h(x, z - k / 2), H.h(x, z + k / 2)) + .1, -z); W.add(g); continue; }
      if (kind === 'stones') { const l = [[-.25, .2, 1.5, 1.5], [.2, .42, 1, .9], [.05, -.3, .8, .55]].map(([a, b, s, h]) => { const e = H.sand.find(e => e[0] === x && e[1] === z), X = x + a * e[2], Z = z + b * e[3]; return [X, H.h(X, Z), Z, s, h]; }); many(new T.IcosahedronGeometry(1, 1), l, p => { o.position.set(p[0], p[1] + p[4] * .5, -p[2]); o.scale.set(p[3] * .8, p[4] * 1.2, p[3] * .7); }, '#6f746f'); continue; }
      const g = make[kind](); g.scale.setScalar(k); g.rotation.y = turn; g.position.set(x, kind === 'big' ? -5.6 : H.h(x, z) - .1, -z); W.add(g);
    }
    const D = Phys.THEMES[H.theme].deco;
    if (D === 'azalea' || D === 'petals') { const at = spots(46); many(new T.IcosahedronGeometry(1, 1), at, p => lay(p, 1.15, .8, .4), D === 'azalea' ? '#d9578f' : '#6aa552'); }
    if (D === 'tea') { const rows = []; for (let z = 26; z < H.len + 30; z += 3.7) for (const k of [-1, 1]) for (let a = 0; a < 15; a++) { const x = k * (24 + a * 3.6), q = z + 1.6 * Math.sin(a * .5); if (H.surf(x, q) === 'rough' && H.off(x, q) > H.fw + 4 && Math.hypot(x - H.gx, q - H.len) > H.gr + 9 && !H.trees.some(t => Math.hypot(t.x - x, t.z - q) < 2.6)) rows.push([x, H.h(x, q), q, 1]); } many(new T.IcosahedronGeometry(1, 1), rows, p => { o.rotation.y = .12; o.position.set(p[0], p[1] + .35, -p[2]); o.scale.set(2.2, .95, .95); }, '#5fae45'); }
    // carp circling in the ponds
    const fish = []; for (const { e, y } of H.ponds) for (let i = 0; i < 9; i++) fish.push([e, y + .05, r() * 6.28, .3 + r() * .5, (r() < .5 ? 1 : -1) * (.1 + r() * .12), .8 + r() * .5]);
    if (fish.length) { const g = new T.SphereGeometry(1, 8, 6); g.scale(.16, .05, .48); const m = this.koi = new T.InstancedMesh(g, M('#ffffff', { emissive: '#442211' }), fish.length); fish.forEach((_, i) => m.setColorAt(i, new T.Color(['#ff6a2b', '#ffffff', '#ff8f3a', '#f2452a'][i % 4]))); m.frustumCulled = false; m.fish = fish; W.add(m); }
  }

  swing() { this.sw = 0; }
  // v: { mode: 'tour' | 'aim' | 'fly' | 'rest', ball, dir, target, putt, color, others: [{x, z, color}] }
  frame(dt, v) {
    const T = THREE, H = this.hole, r = this.r, cv = r.domElement, w = cv.clientWidth, h = cv.clientHeight; if (!H || !w || !h) return;
    this.t += dt; this.water.uniforms.t.value = this.t; const DG = !!H.disc;
    if (this.vw !== w || this.vh !== h || this.vp !== this.pad) {
      this.vw = w; this.vh = h; this.vp = this.pad; r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w < h ? 58 : 44;
      this.cam.setViewOffset(w, h, 0, this.pad / 2, w, h); this.cam.updateProjectionMatrix();
    }
    const eye = new T.Vector3(), look = new T.Vector3(); let ease = 3, b = v.ball;
    const g = (x, z) => H.h(x, z), aim = v.mode === 'aim';
    if (v.mode === 'tour') {
      const a = this.t * .05, R = 62; const y = Math.max(0, g(H.gx, H.len)); eye.set(H.gx + Math.sin(a) * R, 25 + y, -H.len + Math.cos(a) * R + 14); look.set(H.gx, 3 + y, -H.len - 8); ease = 50;
    } else if (aim) {
      const back = DG ? v.putt ? 3.4 : 4.4 : v.putt ? 3.6 : 6.6, up = DG ? v.putt ? 1.9 : 2.2 : v.putt ? 1.75 : 2.3, s = Math.sin(v.dir), c = Math.cos(v.dir), side = DG ? .3 : v.putt ? .15 : -.35;
      const place = k => { eye.set(b.x - s * k + c * side, 0, -(b.z - c * k - s * side)); eye.y = Math.max(g(b.x, b.z), g(eye.x, -eye.z)) + up; }; place(back); let rise = 0;
      if (!v.putt) { // rise a little when a ridge hides the target
        const key = [H.name, H.seed, b.x, b.z, v.dir.toFixed(2), v.dist].join(); if (this.liftKey !== key) { this.liftKey = key; const d = Math.max(10, v.dist || 60), y1 = g(b.x + s * d, b.z + c * d) + 1; let up2 = 0; for (let q = 6; q < d - 6; q += 4) { const y = g(b.x + s * q, b.z + c * q) + .4, k = (q + back) / (d + back); up2 = Math.max(up2, (y - y1 * k) / (1 - k) - eye.y); } this.lift = Phys.clamp(up2, 0, DG ? 1 : 2); this.pitch = Phys.clamp((y1 - g(b.x, b.z)) / d, -.12, .14); }
        if (this.lift) { place(back + this.lift * 2.6); eye.y += this.lift; } rise = this.lift * .8 + this.pitch * 16; // further back too, so that the golfer stays in the picture
      }
      const f = v.putt ? Phys.clamp(v.dist, 3, 14) * .7 : 16; look.set(b.x + s * f, (DG && v.putt ? (g(b.x, b.z) + H.basketY) / 2 + .7 : g(b.x, b.z) + (v.putt ? 0 : (DG ? 1.1 : .5) + rise)), -(b.z + c * f)); ease = 4;
    } else if (b) {
      const s = Math.sin(v.dir), c = Math.cos(v.dir);
      if (v.putt) { const k = v.dist0 ?? 5; eye.set(b.x - s * 3.4, b.y + 1.7, -(b.z - c * 3.4)); look.set(b.x + s * Math.min(3, k), b.y, -(b.z + c * Math.min(3, k))); ease = 2.4; }
      else { const far = v.mode === 'rest' ? DG ? 6 : 9 : DG ? 9 : 15; eye.set(b.x - s * far, 0, -(b.z - c * far)); eye.y = Math.max(g(eye.x, -eye.z), -4) + (v.mode === 'rest' ? DG ? 2.6 : 3.4 : DG ? 2.6 : 4.5) + Math.max(0, b.y - g(b.x, b.z)) * .8; look.set(b.x + s * 4, b.y + .5, -(b.z + c * 4)); ease = v.fly < .7 ? .8 : 2.6; }
    }
    if (v.cut) { this.eye.copy(eye); this.look.copy(look); }
    const k = 1 - Math.exp(-dt * ease); this.eye.lerp(eye, k); this.look.lerp(look, k);
    this.eye.y = Math.max(this.eye.y, g(this.eye.x, -this.eye.z) + .8, -4);
    this.cam.position.copy(this.eye); this.cam.lookAt(this.look); this.sky.position.set(this.eye.x, 0, this.eye.z);

    this.sky3(dt, v.wind);
    if (this.koi) { const o = this.ko ??= new T.Object3D(); this.koi.fish.forEach(([e, y, a, q, w, k], i) => { const c = a + this.t * w; o.position.set(e[0] + Math.cos(c) * e[2] * q, y, -(e[1] + Math.sin(c) * e[3] * q)); o.rotation.y = Math.atan2(-Math.sin(c) * e[2] * w, -Math.cos(c) * e[3] * w) + Math.sin(this.t * 5 + i) * .12; o.scale.setScalar(k * 1.5); o.updateMatrix(); this.koi.setMatrixAt(i, o.matrix); }); this.koi.instanceMatrix.needsUpdate = true; }
    const dc = (x, y, z) => Math.hypot(this.eye.x - x, this.eye.y - y, this.eye.z + z);
    this.ball.visible = this.shade.visible = !!b; this.disc.visible = false;
    if (b) {
      const R = Math.max(.035, dc(b.x, b.y, b.z) * .0052), y0 = g(b.x, b.z);
      this.ball.scale.setScalar(R); this.ball.position.set(b.x, b.y + R + .03, -b.z); this.ball.visible = b.mode !== 'holed' && b.mode !== 'water';
      if (DG) {
        const on = b.mode !== 'water' && !(aim), K = Math.max(1.2, dc(b.x, b.y, b.z) * .055), n = b.n || [0, 1, 0]; this.ball.visible = false; this.disc.visible = on; this.discM.color.set(v.color);
        this.disc.scale.setScalar(b.mode === 'holed' ? 1.2 : K); this.disc.position.set(b.x, b.y + .02 * K, -b.z); if (b.mode === 'holed') this.disc.position.set(H.cup.x + .1, H.basketY + .6, -H.cup.z + .08);
        this.disc.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(n[0], n[1], -n[2]).normalize()); if (b.mode === 'air') this.spinG.rotation.y -= (b.spin || 1) * dt * 26;
        this.shade.visible = on && b.mode !== 'holed'; this.shade.scale.setScalar(K * .11); this.shade.position.set(b.x, y0 + .08, -b.z);
      } else {
      this.shade.visible = this.ball.visible; this.shade.scale.setScalar(R * 1.25); this.shade.position.set(b.x, y0 + .06, -b.z);
      }
    }
    // waiting balls of the other players
    const os = v.others || []; while (this.others.children.length < os.length) this.others.add(new T.Mesh(this.ball.geometry, new T.MeshBasicMaterial()));
    this.others.children.forEach((m, i) => { const q = os[i]; m.visible = !!q; if (!q) return; const y = g(q.x, q.z), R = Math.max(.035, dc(q.x, y, q.z) * .0045); m.scale.setScalar(R); m.position.set(q.x, y + R + .03, -q.z); m.material.color.set(q.color); m.geometry = DG ? this.discG : this.ball.geometry; if (DG) m.scale.setScalar(Math.max(1.2, dc(q.x, y, q.z) * .05)); });
    // golfer
    this.man.visible = !DG && !!b && (aim || this.sw !== null) && v.mode !== 'tour'; this.thrower.visible = DG && !!b && (aim || this.sw !== null) && v.mode !== 'tour';
    if (DG && b) { // arm heading, clockwise from the target: a backhand comes round from behind on the left, a forehand from the right
      if (aim) { this.thrower.position.set(b.x - Math.cos(v.dir) * .45, g(b.x, b.z), -(b.z + Math.sin(v.dir) * .45)); this.thrower.rotation.y = -v.dir; this.shirt.color.set(v.color); this.discM.color.set(v.color); this.sw = null; this.style = [v.spin, v.fore]; }
      const [k, fore] = this.style || [1, false], from = v.putt ? 60 : fore ? 115 : 165, to = fore ? 35 : 65, q = this.sw === null ? 0 : 1 - Math.exp(-this.sw * 9), c = (-from + (from + to) * q + (aim ? Math.sin(this.t * 1.5) * 3 : 0)) * k * Math.PI / 180;
      this.armG.rotation.y = -c; this.armG.position.x = k * (fore ? -.24 : .05); this.armG.position.z = fore ? 0 : -.2; this.bodyG.rotation.y = fore ? 0 : k * (1.45 - q * .9); this.held.visible = aim; this.held.rotation.z = -(v.bank || 0) * Math.PI / 180; this.off.forEach((o, i) => { o.position.x = (fore ? k : -k) * (i ? .32 : .27); });
    }
    if (aim) { this.man.position.set(b.x, g(b.x, b.z), -b.z); this.man.rotation.y = -v.dir; this.shirt.color.set(v.color); this.sw = null; }
    let ang = aim ? Math.sin(this.t * 1.6) * .015 : 0;
    if (this.sw !== null && !aim) { this.sw += dt; ang = (v.putt ? .35 : 2.7) * (1 - Math.exp(-this.sw * 7)); if (this.sw > 2.4) this.sw = null; }
    this.swingG.quaternion.setFromAxisAngle(this.axis, ang); this.torso.rotation.y = ang * .35;
    // flag grows with distance so that it can always be found
    const df = dc(H.cup.x, 0, H.cup.z), fs = Math.max(1, df / 62); this.flag.scale.set(fs, fs, fs); this.flag.visible = !DG && !(v.putt && df < 4.2); this.cup.visible = !DG; this.basket.visible = DG; if (DG) { this.basket.scale.setScalar(Math.max(1, df / 34)); this.rattle = Math.max(0, (this.rattle || 0) - dt); this.chains.rotation.set(Math.sin(this.t * 38) * .06 * this.rattle, 0, Math.cos(this.t * 31) * .06 * this.rattle); }
    const ws = v.wind ? Math.hypot(v.wind.x, v.wind.z) : 2, p = this.cloth.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 7 - this.t * (4 + ws * 1.6)) * (.04 + .012 * ws) * p.getX(i) / .75); p.needsUpdate = true; this.cloth.rotation.z = -1.15 * Phys.clamp(1 - ws / 3.5, 0, 1); // hangs down in calm air
    this.flag.rotation.y = v.wind ? Math.atan2(v.wind.z, v.wind.x) : 0;
    // aim line
    this.dots.visible = aim; this.ring.visible = aim && !v.putt && !DG;
    const arc = aim && !v.putt && !DG && v.path; if (arc) { const e = v.path[v.path.length - 1]; this.ring.position.set(e[0], g(e[0], e[2]) + .3, -e[2]); this.ring.scale.setScalar(Math.max(2.2, dc(e[0], 0, e[2]) * .016)); }
    if (aim && DG || arc) { // the whole planned flight, wind and all
      const o = new T.Object3D(), P = v.path || [], n = 44; for (let i = 0; i < n; i++) { const q = P.length ? P[Math.min(P.length - 1, Math.round((i + 1) / n * (P.length - 1)))] : [b.x, -99, b.z]; o.position.set(q[0], q[1], -q[2]); o.quaternion.copy(this.cam.quaternion); o.scale.setScalar(dc(...q) * .003); o.updateMatrix(); this.dots.setMatrixAt(i, o.matrix); } this.dots.count = n; this.dots.instanceMatrix.needsUpdate = true;
    } else if (aim) {
      this.dots.count = 26; const o = new T.Object3D(), s = Math.sin(v.dir), c = Math.cos(v.dir), n = 26, len = v.dist;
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
