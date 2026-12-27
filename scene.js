// Everything you see on the course. three.js uses -z for "forward", so course z is flipped here only.
class Scene3D {
  constructor(canvas) {
    const T = THREE; T.ColorManagement.legacyMode = false;
    this.r = new T.WebGLRenderer({ canvas, antialias: true });
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.r.outputEncoding = T.sRGBEncoding; this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFSoftShadowMap; this.r.shadowMap.autoUpdate = false;
    this.s = new T.Scene(); this.s.fog = new T.Fog('#f3d3b4', 260, 1500);
    this.cam = new T.PerspectiveCamera(50, 1, .1, 5000);
    this.eye = new T.Vector3(0, 30, 60); this.look = new T.Vector3();
    this.hemi = new T.HemisphereLight('#a9c6dc', '#4c5c40', .5); this.sunL = new T.DirectionalLight('#ffe2b8', 1); this.s.add(this.hemi, this.sunL, this.sunL.target); this.toSun = new T.Vector3(-1, .6, -.4);
    // One big shadow picture for the whole hole. Nothing that casts shadows there moves, so it is drawn only when the sun does
    this.sunL.castShadow = true; this.sunL.shadow.mapSize.set(Math.min(4096, this.r.capabilities.maxTextureSize), 2048); this.sunL.shadow.bias = -.0006; this.sunL.shadow.normalBias = .12; this.sunL.shadow.radius = 1.6;
    this.pad = 0; this.t = 0; this.hole = null; this.trail = [];
    this.backdrop(); this.props(); this.weather();
  }
  static mat(c, o) { return new THREE.MeshLambertMaterial({ color: c, ...o }); }

  backdrop() {
    const T = THREE; this.sky = new T.Group(); this.dome = Nature.dome(this.r); this.sky.add(this.dome);
    this.air = { air: { value: this.s.fog.color }, clear: { value: 1 }, thick: { value: .00016 } }; const rock = Nature.hazy(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), this.air, true), R = Phys.rng(41);
    // Three horizons: steep walls along the fjord, wooded mountains round Voss, low hills in Japan. Each has one mountain to look at
    const put = (m, x, z) => { m.position.set(x, 0, z); return m; };
    this.places = [['fjord', [{ top: 430, rad: 640, deep: .7, pow: 1.02, rough: .72, seed: 4, line: 60, snow: 400 }, 560, -1430], [{ top: 300, rad: 600, deep: .7, pow: 1.1, rough: .68, seed: 9, line: 70, snow: 330 }, -780, -1420]], ['voss', [{ top: 420, rad: 1080, deep: .6, pow: 1.25, rough: .8, seed: 12, line: 140, snow: 265 }, 380, -1560]], ['japan', [{ top: 420, rad: 1000, deep: .6, fuji: true }, 230, -1720]], ['coast'], ['links', [{ top: 150, rad: 330, deep: .9, pow: 1.15, rough: .35, seed: 31, line: 900, snow: 2000 }, -600, -1300]], ['links'], ['tropic', [{ top: 330, rad: 640, deep: .6, pow: 1.75, rough: .95, seed: 17, line: 900, snow: 9000 }, -620, -1500], [{ top: 170, rad: 420, deep: .6, pow: 1.6, rough: .9, seed: 23, line: 900, snow: 9000 }, 940, -1250], [{ top: 90, rad: 330, deep: .5, pow: 1.6, rough: .8, seed: 29, line: 900, snow: 9000 }, 240, -2100]], ['alps', [{ top: 760, rad: 1050, deep: .75, rough: .8, seed: 12, line: 190, snow: 330, horn: true }, 330, -1720], [{ top: 480, rad: 760, deep: .7, pow: 1.05, rough: .85, seed: 37, line: 170, snow: 300 }, -720, -1600]], ['moon']].map(([kind, ...tops], n) => {
      const g = new T.Group(), ring = Nature.range(kind, rock), list = []; g.add(ring); for (const [o, x, z] of tops) g.add(put(Nature.peak(o, rock), x, z));
      if (n === 4) g.add(put(Places.island(rock), 760, -1250));
      if (kind !== 'tropic' && kind !== 'moon') for (let i = 0; i < 6000 && list.length < (kind === 'links' ? 160 : 1300); i++) { const a = R() * 6.283, q = ring.low + 60 + R() * R() * 900, y = ring.at(a, q); if (y > 4 && y < (kind === 'fjord' ? 105 : kind === 'alps' ? 175 : 150) && Nature.fbm(Math.sin(a) * q * .006, Math.cos(a) * q * .006) > .36) list.push([Math.sin(a) * q, y, -Math.cos(a) * q, 15 + R() * 13]); }
      if (list.length) g.add(Nature.forest(list, this.air)); g.visible = false; this.sky.add(g); return g;
    });
    this.s.add(this.sky);
    // all water: slow ripples, brighter towards the horizon, with small glints
    this.water = new T.ShaderMaterial({
      fog: true, side: T.DoubleSide, uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { t: { value: 0 }, deep: { value: new T.Color('#2f7f92') }, sky: { value: new T.Color('#f3d3b4') } }]),
      vertexShader: '#include <fog_pars_vertex>\nvarying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; vec4 mvPosition = viewMatrix * p; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
      fragmentShader: `#include <common>
#include <fog_pars_fragment>
uniform float t; uniform vec3 deep, sky; varying vec3 w;
float w2(vec2 p){ return sin(p.x * 1.7 + t * .9 + 1.3 * sin(p.y * .8 + t * .4)) * sin(p.y * 2.1 - t * .7 + 1.7 * sin(p.x * .6)); }
void main(){ vec3 e = cameraPosition - w; float d = length(e), near = exp(-d * .02), f = pow(1. - abs(e.y) / d, 4.);
float a = w2(w.xz * .55) * .5 + w2(w.zx * 1.35 + 4.) * .3 + w2(w.xz * 3.1 + 9.) * .2 * near, b = w2(vec2(w.x * .09, w.z * .05));
vec3 c = mix(deep * (.8 + .18 * b), sky * .92, clamp(.07 + .4 * f + a * (.08 + .16 * f), 0., 1.)); c += smoothstep(.55, .95, a) * (.05 + .1 * near) * sky;
gl_FragColor = vec4(c, 1.);
#include <fog_fragment>
#include <encodings_fragment>
}` });
    // the sea round the tropical island: clear over the sand, turquoise, then deep blue. map = metres inland, so the shader knows how far out it is
    this.lagoon = new T.ShaderMaterial({ fog: true, transparent: true, depthWrite: false, uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { t: { value: 0 }, sun: { value: 1 }, light: { value: 1 }, deep: { value: new T.Color('#1d5a68') }, sky: { value: new T.Color('#c9e6ee') }, map: { value: null }, box: { value: new T.Vector4(-124, -48, 248, 500) }, cA: { value: new T.Color('#a5eadb') }, cB: { value: new T.Color('#45cbc9') }, cC: { value: new T.Color('#1691b8') }, cD: { value: new T.Color('#0d5f92') } }]), vertexShader: this.water.vertexShader,
      fragmentShader: `#include <common>
#include <fog_pars_fragment>
uniform float t, sun, light; uniform vec3 deep, sky, cA, cB, cC, cD; uniform sampler2D map; uniform vec4 box; varying vec3 w;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
float w2(vec2 p){ return sin(p.x * 1.7 + t * .9 + 1.3 * sin(p.y * .8 + t * .4)) * sin(p.y * 2.1 - t * .7 + 1.7 * sin(p.x * .6)); }
void main(){ vec2 P = vec2(w.x, -w.z), q = (P - box.xy) / box.zw, k = clamp(q, .002, .998); float away = length((q - k) * box.zw), off = max(0., 2.6 - texture2D(map, k).r + away * .55);
vec3 e = cameraPosition - w; float d = length(e), near = exp(-d * .018), f = pow(1. - abs(e.y) / d, 4.), slow = n2(P * .021), mid = n2(P * .083 + 7.), o = off + (mid - .5) * 9. * smoothstep(2., 20., off);
vec3 c = mix(cA, cB, smoothstep(0., 13., o)); c = mix(c, cC, smoothstep(16., 58., o + slow * 10. - 5.)); c = mix(c, cD, smoothstep(62., 150., o + slow * 40. - 20.));
c *= 1. - .34 * smoothstep(.56, .72, mid * .55 + slow * .5) * smoothstep(9., 20., off) * (1. - smoothstep(48., 80., off)); // coral
float net = pow(1. - abs(w2(P * 1.15) * .6 + w2(P.yx * 1.9 + 3.) * .4), 7.); c += net * .16 * near * (1. - smoothstep(4., 22., off)) * sun; // light playing on the sand
c = mix(c, deep * 1.25, (1. - sun) * .5) * (.4 + .6 * light);
float a = w2(P * .55) * .5 + w2(P.yx * 1.35 + 4.) * .3 + w2(P * 3.1 + 9.) * .2 * near; c = mix(c, sky * .95, clamp(.03 + .46 * f + a * (.03 + .16 * f), 0., .8)); c += smoothstep(.6, .97, a) * (.04 + .12 * near) * sky * (.3 + .7 * sun);
float rag = n2(P * .45 + t * .05), roll = fract(off / 12. + t * .075 + slow * 1.6 + mid * .25), crest = smoothstep(0., .035, roll) * smoothstep(.2, .035, roll) * smoothstep(15., 6., off) * smoothstep(.22, .5, rag + .18); // small waves running in
float lap = 1.5 + .9 * sin(t * .55 + slow * 20.), edge = smoothstep(lap, lap - .55, off) * smoothstep(.12, .45, n2(P * 1.6 + vec2(t * .1, 0.)) + .12), out1 = 64. + 26. * (slow - .5), reef = smoothstep(5., 0., abs(off - out1 - 2.5 * sin(t * .3 + mid * 8.))) * smoothstep(.45, .7, n2(P * .19 + vec2(0., t * .06))) * smoothstep(.35, .55, slow + mid * .3); // the lap of the water, and breakers on the reef
float foam = clamp(crest * .8 + edge * .75 + reef * .85, 0., 1.); c = mix(c, vec3(.97, .98, .97) * (.5 + .5 * light), foam);
gl_FragColor = vec4(c, max(mix(.2, .985, smoothstep(0., 15., off)) + f * .25, foam * .92));
#include <fog_fragment>
#include <encodings_fragment>
}` });
    const sea = this.sea = new T.Mesh(new T.CircleGeometry(2900, 48), this.water);
    sea.rotation.x = -Math.PI / 2; sea.position.y = -5; this.s.add(sea);
  }

  // ---------- weather and time of day ----------
  weather() {
    const T = THREE, S = this.sky;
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
    const jp = course === 2, sea = course > 2, C = h => new THREE.Color(h), P = {
      dawn: ['#5580ab', '#9ab5c9', '#dfd0c6', '#ffcf9c', '#ffcf9c', '#cbc9c8'], day: ['#4a7aa9', '#86adc9', '#c3d6e0', '#ffeccb', '#ffeccb', '#b4c6cf'], dusk: ['#49759f', '#90acbc', '#e5ceae', '#ffbf78', '#ffbf78', '#cfc2b1'], sunset: ['#40628c', '#8595b0', '#dcb193', '#ff9f60', '#ff9f60', '#bfab9f'],
      over: ['#7d8e9a', '#a1afb7', '#bfc9cd', '#ced5d6', '#ced5d6', '#c0cacd'], storm: ['#3f4b58', '#5d6a76', '#808c93', '#929da1', '#929da1', '#8a969c'], mist: ['#bac5c9', '#cdd5d7', '#dce1e1', '#e3e6e5', '#e3e6e5', '#d8dede'], snow: ['#9aa8b4', '#bbc6ce', '#d7dee2', '#e4e9eb', '#e4e9eb', '#d7dee2'],
    }, K = Weather.KINDS[kind], steps = [[0, 'dawn'], [.22, 'day'], [.62, 'day'], [.84, 'dusk'], [1, 'sunset']], out = []; let i = 0; while (i < 3 && time > steps[i + 1][0]) i++;
    if (jp) Object.assign(P, { dawn: ['#6f8fba', '#b3bbd4', '#ecd2d6', '#ffc6b4', '#ffc6b4', '#d8cbd0'], day: ['#5585b3', '#92b7d0', '#d2dde3', '#ffe9d6', '#ffe9d6', '#c3cfd5'], dusk: ['#5a7cab', '#a7a9c9', '#ebc0c4', '#ffb18f', '#ffb18f', '#d6bfc2'], sunset: ['#48608f', '#8d90b3', '#dba9a6', '#ff9b70', '#ff9b70', '#c4a9aa'] });
    if (course === 6) Object.assign(P, { dawn: ['#4f86bf', '#a5bfd8', '#f0d3c6', '#ffc79c', '#ffc79c', '#d9d3d2'], day: ['#2b72b8', '#69aede', '#c4e4ee', '#fff0cf', '#fff0cf', '#b9dbe6'], dusk: ['#3f76ae', '#9ab3cc', '#f3cda6', '#ffb56c', '#ffb56c', '#dcc8b4'], sunset: ['#3b558c', '#a184ab', '#f0ac8a', '#ff9558', '#ff9558', '#d9a898'] });
    if (course === 7) Object.assign(P, { dawn: ['#4a7cb6', '#a4b9d4', '#ecd0c8', '#ffc4a0', '#ffc4a0', '#cfd0d8'], day: ['#2a62a6', '#5f9acb', '#bcd8e8', '#fff1d6', '#fff1d6', '#b3cddd'], dusk: ['#3c69a3', '#8fa9c8', '#eec7ae', '#ffb27a', '#ffb27a', '#d3c3bb'], sunset: ['#3a5288', '#8d84ac', '#e8a595', '#ff9566', '#ff9566', '#c7a5a5'] });
    if (course === 8) { const k = ['#000000', '#000000', '#000000', '#fff6e8', '#fff6e8', '#000000']; for (const n in P) P[n] = k; time = .3; } // no air, no weather, and a day that lasts for two weeks
    const f = Phys.clamp((time - steps[i][0]) / (steps[i + 1][0] - steps[i][0]), 0, 1), low = course === 8 ? 0 : Math.max(1 - time / .22, (time - .7) / .3, 0), push = c => out.push(c.r, c.g, c.b);
    for (let n = 0; n < 6; n++) push(C(P[steps[i][1]][n]).lerp(C(P[steps[i + 1][1]][n]), f).lerp(C(P[K.sky][n]), K.k)); // 0-17: five sky colours, then the haze
    push(C('#fff4e0').lerp(C('#ffc793'), low).lerp(C('#dfe6ea'), K.k)); // 18-20 sunlight
    push(C(['#1f4650', '#1f4353', '#27544f', '#1d5a68', '#2b5560', '#2b5560', '#1a6a80', '#1d7d88', '#000000'][course]).lerp(C('#48697a'), K.k * .55)); // 21-23 water
    out.push(...K.fog, K.light * (1 - .12 * low), K.cloud, K.rain, K.snow, K.soft, 1 - K.k, kind === 'clear' && ['rain', 'drizzle', 'storm'].includes(from) ? 1 : 0, Phys.clamp(K.fog[1] / 900, .1, 1), Math.sin(Math.PI * (.14 + .72 * time))); // 24 near, 25 far, 26 light, 27 cloud, 28 rain, 29 snow, 30 wet, 31 sun, 32 rainbow, 33 hills, 34 sun height
    if (course === 8) { out[24] = 9e4; out[25] = 1e5; out[27] = 0; out[34] = .3; }
    return out;
  }
  setWeather(kind, time, from, now) { this.kind = kind; this.want = Scene3D.env(this.hole.look, kind, time, from); if (now || !this.env) { this.env = [...this.want]; this.dirty = true; } }
  sky3(dt, wind) {
    const T = THREE, E = this.env, W = this.want, k = 1 - Math.exp(-dt * .6); if (!E) return; let move = 0; for (let i = 0; i < E.length; i++) { const d = W[i] - E[i]; if (i < 24) move = Math.max(move, Math.abs(d)); E[i] += d * k; }
    const col = (c, i) => c.setRGB(E[i], E[i + 1], E[i + 2], T.LinearSRGBColorSpace), tmp = this.tmp ??= new T.Color(); this.fl = (this.fl || 0) + 1;
    { const u = this.dome.U; col(u.a.value, 0); col(u.b.value, 3); col(u.c.value, 6); col(u.glow.value, 9); col(u.haze.value, 15); u.cloud.value = E[27]; u.light.value = .42 + .58 * E[26]; u.sunny.value = E[31]; u.clear.value = E[33]; u.turn.value = this.t * .00045; }
    { const moon = +(this.hole.look === 8); this.dome.U.space.value = moon; this.air.thick.value = moon ? 0 : .00016; Nature.GREEN.dust.value = moon; this.moon = moon; Worlds.tick(this.t); }
    // lightning now and then in a storm
    if (this.kind === 'storm' && this.want === W && E[28] > .7) { this.next -= dt; if (this.next < 0) { this.next = 6 + Math.random() * 9; if (!this.calm) { this.flash = 1; this.bolt(); } this.onThunder?.(); } } this.flash = Math.max(0, this.flash - dt * 3.2); if (this.boltM) this.boltM.visible = this.flash > .45;
    const L = E[26], fl = this.flash * .55; col(this.s.fog.color, 15); this.s.fog.near = E[24]; this.s.fog.far = E[25]; this.hemi.intensity = (.5 + .5 * (1 - E[31])) * (.3 + .7 * L) + fl; this.sunL.intensity = 1.34 * L * (.16 + .84 * E[31]); if (this.moon) { this.hemi.intensity = .17; this.sunL.intensity = 2.6; } col(this.sunL.color, 18);
    const e = .14 + .66 * E[34]; if (this.moved || Math.abs(e - this.toSun.y) > .035) { this.toSun.set(-1, e, -.42); this.aimSun(); } this.dome.U.sun.value.copy(this.toSun); Nature.time.value = this.t % 900; Nature.sway.value = this.calm ? 0 : .25 + .16 * Math.hypot(wind?.x || 0, wind?.z || 0); this.air.clear.value = E[33];
    this.water.uniforms.sky.value.copy(this.s.fog.color); col(this.water.uniforms.deep.value, 21).multiplyScalar(.45 + .55 * L);
    { const u = this.lagoon.uniforms; u.t.value = this.t % 900; u.sky.value.copy(this.s.fog.color); u.deep.value.copy(this.water.uniforms.deep.value); u.sun.value = E[31]; u.light.value = L; }
    this.bow.children.forEach(m => { m.material.opacity = E[32] * .32; }); this.bow.visible = E[32] > .03;
    const fall = { petals: ['#ffd3e0', '#f7a8c4'], leaves: ['#d8472e', '#eda23a'] }[this.hole.jp && Phys.THEMES[this.hole.theme].deco]; if (fall) { this.petals.material.uniforms.c1.value.set(fall[0]); this.petals.material.uniforms.c2.value.set(fall[1]); }
    this.glow.emissiveIntensity = Phys.clamp(1.5 - E[34] * 1.5 + (1 - L) * 1.2, .15, 1.3);
    for (const [m, a] of [[this.rain, E[28]], [this.snow, E[29]], [this.petals, fall ? (1 - .8 * E[28]) * Phys.clamp(.34 + .1 * Math.hypot(wind?.x || 0, wind?.z || 0), 0, 1) : 0]]) { m.visible = a > .02; const u = m.material.uniforms; u.t.value = this.t % 600; u.amt.value = a; u.eye.value.copy(this.eye); u.wind.value.set(wind?.x || 0, -(wind?.z || 0)); }
    for (const m of this.wet || []) { m.color.set(m.base || '#ffffff').multiplyScalar(1 - .2 * E[30] * (1 - E[29])); m.emissive.setScalar(.1 * E[29]); }
  }
  // Point the sun, fit the shadow picture to the hole and draw it once
  aimSun() {
    const H = this.hole, T = THREE, l = this.sunL, d = this.toSun.clone().normalize(), c = l.shadow.camera; this.moved = false; l.target.position.set(0, 0, -(H.len / 2 + 14)); l.position.copy(l.target.position).addScaledVector(d, 500); l.target.updateMatrixWorld(); l.updateMatrixWorld();
    c.position.copy(l.position); c.lookAt(l.target.position); c.updateMatrixWorld(); const b = new T.Box3(), v = new T.Vector3(), w = H.disc ? 60 : 92; for (const x of [-w, w]) for (const y of [-7, 26]) for (const z of [-24, H.len + 56]) b.expandByPoint(v.set(x, y, -z).applyMatrix4(c.matrixWorldInverse));
    c.left = b.min.x; c.right = b.max.x; c.bottom = b.min.y; c.top = b.max.y; c.near = -b.max.z - 60; c.far = -b.min.z + 30; c.updateProjectionMatrix(); this.r.shadowMap.needsUpdate = true;
  }
  bolt() { const T = THREE, x = (Math.random() - .5) * 1100, p = []; for (let i = 0; i <= 9; i++) p.push(new T.Vector3(x + (Math.random() - .5) * 90 + i * 9, 560 - i * 60, -1400)); if (this.boltM) { this.sky.remove(this.boltM); this.boltM.geometry.dispose(); } this.boltM = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p, false, 'catmullrom', .05), 36, 2.6, 4), new T.MeshBasicMaterial({ color: '#f4f6ff', fog: false })); this.sky.add(this.boltM); }

  props() {
    const T = THREE, M = Scene3D.mat;
    this.ball = this.ballModel();
    this.shade = new T.Mesh(new T.CircleGeometry(1, 20), new T.MeshBasicMaterial({ color: '#0b2a22', transparent: true, opacity: .2, depthWrite: false }));
    this.shade.rotation.x = -Math.PI / 2;
    this.others = new T.Group(); this.marks = new T.Group(); this.markG = new T.ConeGeometry(.5, 1.3, 20).rotateX(Math.PI);
    // flag
    this.flag = new T.Group();
    const pole = new T.Mesh(new T.CylinderGeometry(.018, .018, 2.55, 10), M('#ffffff')); pole.position.y = 1.025;
    this.cloth = new T.Mesh(new T.PlaneGeometry(.75, .48, 8, 1), M('#e23b22', { side: T.DoubleSide, emissive: '#5a1206' }));
    this.cloth.geometry.translate(.375, 0, 0); this.cloth.position.y = 2.04; this.flag.add(pole, this.cloth);
    this.cupModel();
    // aim: a dotted line and a ring where the shot should end
    this.dots = new T.InstancedMesh(new T.CircleGeometry(1, 12), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .85, depthTest: false, fog: false }), 44);
    this.dots.frustumCulled = false;
    this.ring = new T.Mesh(new T.RingGeometry(.78, 1, 40), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .9, side: T.DoubleSide, depthTest: false, fog: false }));
    this.ring.rotation.x = -Math.PI / 2;
    // ball tracer
    const g = new T.BufferGeometry(); this.maxTrail = 420;
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.maxTrail * 6), 3));
    const idx = []; for (let i = 0; i < this.maxTrail - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx);
    this.tracer = new T.Mesh(g, new T.MeshBasicMaterial({ color: '#4f8dff', side: T.DoubleSide, transparent: true, opacity: .95, depthWrite: false, fog: false }));
    this.tracer.frustumCulled = false;
    this.discs(); this.people();
    this.s.add(this.ball, this.shade, this.others, this.marks, this.flag, this.cup, this.dots, this.ring, this.tracer, this.basket, this.disc);
  }

  // White, dimpled, with a line in the player's colour that shows how it rolls
  ballModel() {
    const T = THREE, c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 512, 256);
    for (let r = 0; r < 13; r++) { const lat = (r + .5) / 13 * Math.PI, n = Math.max(3, Math.round(24 * Math.sin(lat))); for (let i = 0; i < n; i++) { const X = (i + r % 2 * .5) / n * 512, Y = lat / Math.PI * 256, w = 7.4 / Math.max(.2, Math.sin(lat)); for (const o of [0, -512]) { x.fillStyle = '#c3c9c8'; x.beginPath(); x.ellipse(X + o, Y - .8, w, 7.4, 0, 0, 7); x.fill(); x.fillStyle = '#edf0ef'; x.beginPath(); x.ellipse(X + o, Y + 1.1, w * .86, 6.2, 0, 0, 7); x.fill(); } } }
    const map = new T.CanvasTexture(c); map.encoding = T.sRGBEncoding; map.anisotropy = 4; const b = new T.Mesh(new T.SphereGeometry(1, 28, 20), new T.MeshLambertMaterial({ map, emissive: '#6f7472' }));
    const g = new T.TorusGeometry(1, .075, 6, 26, 1.9); g.rotateZ(Math.PI / 2 - .95); g.rotateY(Math.PI / 2); g.scale(1, 1.004, 1.004); this.band = new T.Mesh(g, new T.MeshBasicMaterial({ color: '#e23b22' })); this.band.scale.setScalar(.965); b.add(this.band); return b;
  }
  // The hole: a white cup set below a band of cut earth, a dark bottom, and a painted edge
  cupModel() {
    const T = THREE, P = Phys, R = P.CUP, B = m => new T.MeshBasicMaterial({ fog: false, ...m }), pic = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; }, g = this.cup = new T.Group();
    const side = pic(256, 128, x => { // one side is lit, all of it darker further down
      const r = P.rng(8); x.fillStyle = '#dfe3df'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#4c3b2a'; x.fillRect(0, 0, 256, 30); for (let i = 0; i < 420; i++) { x.fillStyle = ['#5f4a34', '#3a2c1f', '#6d583f', '#57633a'][i % 4]; x.fillRect(r() * 256, r() * 30 * (i % 4 === 3 ? .4 : 1), 1 + r() * 4, 1 + r() * 2); } x.fillStyle = '#f4f6f3'; x.fillRect(0, 30, 256, 4);
      const down = x.createLinearGradient(0, 0, 0, 128); down.addColorStop(0, 'rgba(8,16,14,0)'); down.addColorStop(.35, 'rgba(8,16,14,.12)'); down.addColorStop(1, 'rgba(8,16,14,.7)'); x.fillStyle = down; x.fillRect(0, 0, 256, 128);
      const round = x.createLinearGradient(0, 0, 256, 0); round.addColorStop(0, 'rgba(8,16,14,.42)'); round.addColorStop(.5, 'rgba(8,16,14,0)'); round.addColorStop(1, 'rgba(8,16,14,.42)'); x.fillStyle = round; x.fillRect(0, 0, 256, 128);
    });
    this.well = new T.Mesh(new T.CylinderGeometry(R * 1.03, R * 1.03, P.DEEP + .03, 40, 1, true), B({ map: side, side: T.BackSide })); this.well.position.y = -(P.DEEP + .03) / 2;
    const floor = new T.Mesh(new T.CircleGeometry(R * 1.03, 32), B({ map: pic(64, 64, x => { const q = x.createRadialGradient(32, 32, 4, 32, 32, 32); q.addColorStop(0, '#8b938e'); q.addColorStop(1, '#39423e'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); }) })); floor.rotation.x = -Math.PI / 2; floor.position.y = -P.DEEP - .028;
    this.lipG = new T.RingGeometry(R, R + 1, 48, 1); this.lipG.rotateX(-Math.PI / 2); const lip = new T.Mesh(this.lipG, B({ color: '#f6f7f2', polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); lip.position.y = .006; g.add(this.well, floor, lip);
  }
  // Slope and outline of the green for the ground shader
  greenMap(H) {
    const T = THREE, G = Nature.GREEN, n = 112, k = H.gr + 7, h = new Float32Array((n + 2) * (n + 2)), d = 2 * k / n, F = T.DataUtils.toHalfFloat, a = new Uint16Array(n * n * 4); G.gBox.value.set(H.gx, H.len, k, H.disc ? 0 : 1); this.gMap?.dispose();
    if (!H.disc) { const X = i => H.gx - k + (i - .5) * d, Z = j => H.len - k + (j - .5) * d; for (let j = 0; j < n + 2; j++) for (let i = 0; i < n + 2; i++) h[j * (n + 2) + i] = H.h(X(i), Z(j)); for (let j = 1; j <= n; j++) for (let i = 1; i <= n; i++) { const o = ((j - 1) * n + i - 1) * 4, q = j * (n + 2) + i; a[o] = F((h[q + 1] - h[q - 1]) / (2 * d)); a[o + 1] = F((h[q + n + 2] - h[q - n - 2]) / (2 * d)); a[o + 2] = F(Phys.clamp(H.fringe(X(i), Z(j)), -9, 20)); a[o + 3] = F(1); } }
    this.gMap = G.gMap.value = new T.DataTexture(a, n, n, T.RGBAFormat, T.HalfFloatType); this.gMap.minFilter = this.gMap.magFilter = T.LinearFilter; this.gMap.needsUpdate = true; G.cup.value.set(H.cup.x, H.cup.z, H.disc ? 0 : Phys.CUP); G.gCol.value.copy(new T.Color(H.trop ? '#86b45e' : H.links ? '#94a261' : H.jp ? '#87a566' : H.coast ? '#92a964' : '#8aa964'));
  }

  // The golfer or thrower, a tee peg, and the bits of turf and sand that fly up
  people() {
    const T = THREE, M = Scene3D.mat; this.man = new Person(this.shade.material); this.man.g.visible = false; const held = new T.Mesh(this.discG, this.discM); held.scale.setScalar(1.05); this.man.disc.add(held);
    this.peg = new T.Mesh(new T.CylinderGeometry(.011, .004, .05, 8), M('#f3efe2')); this.peg.visible = false;
    const n = 70, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3).fill(-999), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3), 3)); this.bits = new T.Points(g, new T.PointsMaterial({ size: .06, vertexColors: true })); this.bits.frustumCulled = false; this.bitL = [];
    this.cart = new Cart(this.shade.material); this.s.add(this.cart.g); this.s.add(this.man.g, this.man.cast, this.peg, this.bits);
  }
  // what flies up: 'turf', 'sand' or 'water', at a point, along dir
  spray(kind, x, z, dir = 0, n = 30, high = 0, tree) { // high = up in a tree
    const y = this.hole.h(x, z), y0 = high || y, C = { turf: ['#4c7a2f', '#6b4e32', '#7fae4c'], sand: this.hole.jp ? ['#ebe7dc', '#d9d4c6', '#ffffff'] : ['#f3dfac', '#e6cb91', '#d8b877'], water: ['#ffffff', '#cfe8f2', '#a9d3e4'], leaves: tree && Nature.KIND[tree][2] }[kind], up = kind === 'leaves' ? .8 : kind === 'water' ? 4.2 : kind === 'sand' ? 2.6 : 2.1, on = kind === 'water' ? 0 : kind === 'sand' ? 2.6 : 3.2;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, q = Math.random(), f = on * (.4 + Math.random() * .8); if (this.bitL.length >= 70) this.bitL.shift(); this.bitL.push({ p: [x + Math.cos(a) * .06, y0 + .04, z + Math.sin(a) * .06], v: [Math.cos(a) * q * 1.1 + Math.sin(dir) * f, up * (.35 + Math.random() * .75), Math.sin(a) * q * 1.1 + Math.cos(dir) * f], y: y - .02, c: new THREE.Color(C[i % 3]) }); }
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
  }

  // Paint the hole from above; used for the whole course and again, sharper, for the green
  paint(x, H) {
    if (!x.quiet) { x.quiet = true; const memo = {}; for (const k of ['fillStyle', 'strokeStyle']) { const p = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, k); Object.defineProperty(x, k, { set(v) { p.set.call(x, memo[v] ??= H.moon && Math.abs(parseInt(v.slice(1, 3), 16) - parseInt(v.slice(5, 7), 16)) < 24 ? v : Nature.tone(v, .98)); }, get() { return p.get.call(x); } }); } } // the whole ground in calmer colours
    const el = (e, k) => { x.beginPath(); x.ellipse(e[0], e[1], e[2] * k, e[3] * k, 0, 0, 7); };
    const bl = (e, k) => { x.beginPath(); for (let a = 0; a < 6.3; a += .12) { const q = Phys.wob(e, a) * k; x.lineTo(e[0] + Math.cos(a) * e[2] * q, e[1] + Math.sin(a) * e[3] * q); } x.closePath(); };
    const path = to => { x.beginPath(); H.line.forEach((p, i) => { if (to && p[1] < (H.disc ? 0 : 38)) return; x.lineTo(p[0], p[1]); }); };
    const r = Phys.rng(H.seed * 31), L = H.len, TH = Phys.THEMES[H.theme], blot = (n, cols, a, big, ok) => { for (let i = 0; i < n; i++) { const X = (r() - .5) * 240, Z = -45 + r() * (L + 140), k = big * (.4 + r()); if (ok && !ok(X, Z)) continue; x.fillStyle = cols[i % cols.length]; x.globalAlpha = a; x.beginPath(); x.ellipse(X, Z, k, k * (.5 + r() * .5), r() * 3, 0, 7); x.fill(); } x.globalAlpha = 1; };
    x.fillStyle = TH.rough[0]; x.fillRect(-130, -60, 260, L + 180);
    for (let i = 0; i < 2600; i++) { x.fillStyle = r() < .5 ? TH.rough[1] : TH.rough[2]; x.globalAlpha = .5; x.beginPath(); x.ellipse((r() - .5) * 240, -50 + r() * (L + 150), .5 + r() * 2.4, .4 + r() * 1.2, 0, 0, 7); x.fill(); }
    blot(70, [TH.rough[1], TH.rough[2]], .3, 12); blot(120, [Plants.MIX[H.theme].tall, TH.rough[2], Plants.MIX[H.theme].g[0] || TH.rough[1]], .2, 5); // the rough is never one colour
    if (TH.deco === 'heather') { blot(260, ['#8b6592', '#9c7aa0', '#7a6a55'], .42, 3.2); blot(500, ['#a873a8', '#6f8f4a'], .6, .7); }
    if (TH.deco === 'fescue') { blot(420, ['#c9b566', '#b9a65a', '#d6c67e'], .4, 3.4); blot(900, ['#d9c987', '#a8984e'], .55, .6); }
    if (TH.deco === 'moss') { blot(260, ['#5f9a3a', '#2f6330', '#6a5a3c'], .4, 2.6); }
    if (TH.deco === 'reeds') blot(240, ['#7f9f4a', '#8aa554', '#4b7a3c'], .4, 3);
    if (TH.deco === 'flowers') for (let i = 0; i < 90; i++) { const X = (r() - .5) * 220, Z = -40 + r() * (L + 120), c = ['#ffffff', '#f3d34e', '#e08ab8', '#8f82dd', '#f07f4a'][i % 5]; x.fillStyle = c; x.globalAlpha = .9; for (let k = 0; k < 26; k++) { x.beginPath(); x.arc(X + (r() + r() - 1) * 5, Z + (r() + r() - 1) * 4, .1 + r() * .14, 0, 7); x.fill(); } }
    const litter = { leaves: H.jp ? ['#d8472e', '#eda23a', '#b83324'] : ['#d9a13a', '#c9772f', '#b8b04a'], petals: ['#ffd9e4', '#f9b6cd', '#ffffff'] }[TH.deco];
    if (litter) for (const t of H.trees) for (let k = 0; k < (TH.deco === 'petals' ? 34 : 14); k++) { x.fillStyle = litter[k % 3]; x.globalAlpha = .7; x.beginPath(); x.arc(t.x + (r() + r() - 1) * t.r * 1.5, t.z + (r() + r() - 1) * t.r * 1.5, .12 + r() * .16, 0, 7); x.fill(); }
    x.globalAlpha = 1;
    if (H.land) for (let i = 0; i < 900; i++) { // a wooded slope outside the course
      const a = (r() - .5) * 256, b = -50 + r() * (L + 160); if (H.edge(a, b)[1] > .12) { x.fillStyle = H.moon ? r() < .5 ? '#94969c' : '#83858b' : r() < .5 ? '#41763f' : '#386b3a'; x.globalAlpha = H.moon ? .25 : .7; x.beginPath(); x.ellipse(a, b, 3 + r() * 5, 2 + r() * 4, 0, 0, 7); x.fill(); }
    }
    if (H.moon) this.craters(x, H, r, blot);
    for (const e of H.deep) for (let i = 0; i < e[2] * e[3] * .55; i++) { const a = r() * 6.3, q = Math.sqrt(r()); x.fillStyle = [Plants.MIX[H.theme]?.tall || '#b7a75a', TH.rough[1], TH.rough[2]][i % 3]; x.globalAlpha = .75; x.beginPath(); x.ellipse(e[0] + Math.cos(a) * q * e[2], e[1] + Math.sin(a) * q * e[3], .5 + r(), .35 + r() * .5, 0, 0, 7); x.fill(); }
    x.globalAlpha = 1; x.lineCap = x.lineJoin = 'round';
    if (H.par > 3 || H.disc) {
      if (H.disc) for (const [c, w] of [['#5fa547', 6], ['#74bd52', 0]]) { path(1); x.strokeStyle = c; x.lineWidth = H.fw * 2 + w; x.stroke(); }
      else for (const [c, w] of [['#5fa547', 6], ['#74bd52', 0]]) for (let z = 38; z < L; z += 2.5) { x.fillStyle = c; x.beginPath(); x.arc(H.mid(z), z, H.fwAt(z) + w / 2, 0, 7); x.fill(); } // as wide as the fairway is at each spot
      x.save(); x.globalCompositeOperation = 'source-atop'; x.strokeStyle = '#7bc359'; x.lineCap = 'butt'; // mowing bands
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
      x.fillStyle = '#97d368'; x.beginPath(); for (let a = 0; a < 6.28; a += .06) { const R = H.fringe(H.gx + Math.cos(a) * .01, L + Math.sin(a) * .01); x.lineTo(H.gx + Math.cos(a) * R, L + Math.sin(a) * R); } x.closePath(); x.fill();
      x.fillStyle = '#83ca5e'; x.fillRect(-4, -5, 8, 10);
    }
    for (const e of H.sand) {
      if (H.moon) { for (const [k, c] of [[1.42, '#aeb0b5'], [1.25, '#c0c2c7'], [1.08, '#cfd1d5'], [.98, '#9fa1a6'], [.8, '#8a8c92'], [.5, '#7e8086']]) { x.fillStyle = c; bl(e, k); x.fill(); } for (let i = 0; i < 260; i++) { const a = r() * 6.3, q = Math.sqrt(r()) * 1.3; x.fillStyle = i % 2 ? '#b9bbc0' : '#74767c'; x.globalAlpha = .35; x.beginPath(); x.arc(e[0] + Math.cos(a) * q * e[2], e[1] + Math.sin(a) * q * e[3], .05 + r() * .22, 0, 7); x.fill(); } x.globalAlpha = 1; continue; }
      x.fillStyle = '#5c9f43'; bl(e, 1.22); x.fill(); x.fillStyle = '#7cc257'; bl(e, 1.12); x.fill(); // turfed lip
      const SD = H.jp ? ['#5d574a', '#bdb7a8', '#d9d4c6', '#ebe7dc', '#a8a294'] : ['#8f8566', '#ddd2b4', '#f0e7cd', '#fbf5e2', '#d3c8aa']; // white gravel in Japan
      [1.015, .985, .84, .66].forEach((k, i) => { x.fillStyle = SD[i]; bl(e, k); x.fill(); });
      x.strokeStyle = SD[4]; x.globalAlpha = H.jp ? .5 : .35; x.lineWidth = H.jp ? .1 : .06; for (let k = .12; k < .94; k += .055) { bl(e, k); x.stroke(); } // raked
      for (let i = 0; i < 160; i++) { const a = r() * 6.3, q = Math.sqrt(r()) * .95 * Phys.wob(e, a); x.fillStyle = H.jp ? i % 2 ? '#ffffff' : '#a39d8e' : i % 2 ? '#fffaf0' : '#c9bd9c'; x.fillRect(e[0] + Math.cos(a) * q * e[2], e[1] + Math.sin(a) * q * e[3], .08, .08); }
      x.globalAlpha = 1; if (H.revet) for (let k = 0; k < 7; k++) { x.strokeStyle = k % 2 ? '#7d7046' : '#a39a5c'; x.lineWidth = .17; bl(e, .8 + k * .034); x.stroke(); } // a wall of stacked turf
    }
    for (const e of H.water) { x.fillStyle = '#6d8d45'; bl(e, 1.46); x.fill(); x.fillStyle = '#a39c74'; bl(e, 1.3); x.fill(); x.fillStyle = '#5b7a6a'; bl(e, 1.14); x.fill(); }
    for (const e of H.knoll) { x.fillStyle = '#8d9490'; el(e, .66); x.fill(); x.fillStyle = '#a7ada7'; el([e[0] - e[2] * .12, e[1] + e[3] * .1, e[2], e[3]], .4); x.fill(); x.fillStyle = '#5d8a4b'; for (let i = 0; i < 26; i++) { const a = r() * 6.3, q = r() * .6; x.beginPath(); x.ellipse(e[0] + Math.cos(a) * q * e[2], e[1] + Math.sin(a) * q * e[3], .6 + r() * 1.8, .5 + r(), a, 0, 7); x.fill(); } }
    for (const v of H.rivers) for (const [w, c] of [[v.w * 2 + 4.6, '#6d8d45'], [v.w * 2 + 1.4, '#8f8a68'], [v.w * 2, '#4f7468']]) { x.beginPath(); for (let a = -126; a <= (v.ax === 'X' ? 126 : L + 120); a += 3) v.ax === 'X' ? x.lineTo(a, v.at(a)) : x.lineTo(v.at(a), a); x.strokeStyle = c; x.lineWidth = w; x.stroke(); }
    x.globalAlpha = 1;
    for (const [a, b, c, d, w] of H.roads) { x.lineCap = 'butt'; for (const [k, col] of H.moon ? [[w + 1.2, '#92949a'], [w, '#75777d'], [w * .82, '#82848a']] : [[w + 1.2, '#8f8d6a'], [w, '#8d8a83'], [w * .82, '#99968e']]) { x.strokeStyle = col; x.lineWidth = k; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); } }
    if (H.cart) { x.lineJoin = x.lineCap = 'round'; for (const [k, col] of H.moon ? [[2.9, '#8b8d93'], [2.3, '#bfc1c6']] : [[2.9, '#8d8a6a'], [2.3, '#a29d92']]) { x.strokeStyle = col; x.lineWidth = k; x.beginPath(); H.cart.forEach((p, i) => { const n = H.cart[i + 1]; if (!i) x.moveTo(...p); else if (n) x.quadraticCurveTo(...p, (p[0] + n[0]) / 2, (p[1] + n[1]) / 2); else x.lineTo(...p); }); x.stroke(); } }
    if (H.trop) return;
    for (const [cx, cz, rx, rz] of H.coves) for (const [k, col] of [[2, H.links ? '#d8cba0' : '#a08f72'], [-2.5, H.links ? '#cdbf95' : '#85765f'], [-6, '#6a6250']]) { x.fillStyle = col; x.beginPath(); x.ellipse(cx, cz, rx + k, rz + k, 0, 0, 7); x.fill(); }
    x.strokeStyle = H.links ? '#ddd0a6' : H.coast ? '#96866b' : '#b9a98a'; x.lineCap = 'butt'; // rocky shore, or a beach
    for (const k of [1, -1]) { const w = H.cliff ? H.cliff * .6 : H.land ? 9 : 13; x.lineWidth = H.links ? 14 : H.cliff ? H.cliff : H.land ? 7 : 9; x.beginPath(); let on = false; for (let z = -60; z < L + 130; z += 3) { const q = H.shore(k, z); if (q < 1e3) { on = true; x.lineTo(k * (q + w), z); } } if (on) x.stroke(); }
    if (H.end) { x.lineWidth = H.links ? 14 : 8; x.beginPath(); x.moveTo(-124, L + H.gr + H.end + (H.cliff || 18) * .55); x.lineTo(124, L + H.gr + H.end + (H.cliff || 18) * .55); x.stroke(); }
    if (!H.land) { x.lineWidth = 9; for (const z of [-34, L + 69]) { x.beginPath(); x.moveTo(-124, z); x.lineTo(124, z); x.stroke(); } }
  }
  // The Moon from above: dark seas, bright rays, and craters with pale rims
  craters(x, H, r, blot) {
    blot(26, ['#7b7d84', '#858790'], .28, 26); blot(200, ['#b9bbc0', '#7d7f86'], .16, 6); blot(1500, ['#c6c8cc', '#6d6f76'], .3, .5);
    for (const [a, b, k] of H.craters) { const n = k > 4 ? 26 : 9; x.strokeStyle = '#d9dbde'; for (let i = 0; i < n; i++) { const t = r() * 6.28, q = k * (1.1 + r() * (k > 4 ? 1.5 : 1)); x.globalAlpha = .1 + r() * .12; x.lineWidth = k * (.05 + r() * .12); x.beginPath(); x.moveTo(a + Math.cos(t) * k, b + Math.sin(t) * k); x.lineTo(a + Math.cos(t) * q, b + Math.sin(t) * q); x.stroke(); } for (const [m, c, o] of [[1.3, '#b4b6bb', .35], [1.08, '#cdcfd3', .6], [.94, '#999ba1', .7], [.7, '#83858c', .6], [.4, '#777980', .5]]) { x.globalAlpha = o; x.fillStyle = c; x.beginPath(); x.arc(a, b, k * m, 0, 7); x.fill(); } } x.globalAlpha = 1;
  }
  // Sand along the water: pale and dry higher up, darker where the waves reach, with a line of seaweed between
  beaches(x, H, x0, z0, w, d, per) {
    const W = Math.round(w * per), D = Math.round(d * per), c = document.createElement('canvas'); c.width = W; c.height = D; const g = c.getContext('2d'), im = g.createImageData(W, D), sm = Phys.smooth, dry = [243, 231, 203], damp = [214, 192, 150], sea = [226, 212, 170];
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { const X = x0 + (i + .5) / per, Z = z0 + d - (j + .5) / per, q = H.inland(X, Z); if (q > 22) continue; const n = Nature.noise(X * .5, Z * .5), b = q + (n - .5) * 1.6; let k = 0; for (let e = -1; e <= 1; e += 1) k += H.beach(X + e * .5, Z + e * .4) ? 1 / 3 : 0; if (!k) continue; if (!H.disc && (H.fringe(X, Z) > -1.1 || Math.abs(X) < 4 && Math.abs(Z) < 5)) continue;
      const wet = sm(5.4, 3.4, b), under = sm(2.4, .4, q), weed = Math.max(0, 1 - Math.abs(b - 5.9 - 1.1 * Math.sin(Z * .11 + X * .08)) / .5) * (Nature.noise(X * 1.7, Z * 1.7) > .52 ? .42 : 0), sp = (Nature.noise(X * 3.1, Z * 3.1) - .5) * 14 + (n - .5) * 12, o = (j * W + i) * 4; for (let e = 0; e < 3; e++) im.data[o + e] = ((dry[e] * (1 - wet) + damp[e] * wet) * (1 - under) + sea[e] * under + sp) * (1 - weed * (.55 + e * .1)); im.data[o + 3] = 255 * k; }
    g.putImageData(im, 0, 0); x.save(); x.imageSmoothingQuality = 'high'; x.translate(x0, z0 + d); x.scale(1 / per, -1 / per); x.drawImage(c, 0, 0); x.restore();
  }
  ground(H, x0, z0, w, d, res, cell, lift, dig, plump) { // dig: leave room for the finer patches that lie on top
    const T = THREE, c = document.createElement('canvas'); c.width = w * res; c.height = d * res;
    const x = c.getContext('2d'); x.setTransform(res, 0, 0, -res, -x0 * res, (z0 + d) * res); this.paint(x, H); if (H.trop) this.beaches(x, H, x0, z0, w, d, res > 5 ? 5 : 2.4);
    const map = new T.CanvasTexture(c); map.encoding = T.sRGBEncoding; map.anisotropy = this.r.capabilities.getMaxAnisotropy();
    const g = new T.PlaneGeometry(w, d, Math.round(w / cell), Math.round(d / cell)), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i) + x0 + w / 2, Z = p.getY(i) + z0 + d / 2; p.setXYZ(i, X, H.h(X, Z) + lift - (dig && H.sand.some(e => Phys.blob(e, X, Z) < (dig === 2 ? 1.24 : 1.17)) ? 2.6 : dig === 2 && !H.disc && Math.max(Math.abs(X - H.gx), Math.abs(Z - H.len)) < H.gr + 1.9 ? .32 : 0), -Z); }
    g.computeVertexNormals(); if (plump) { const q = g.attributes.normal; for (let i = 0; i < q.count; i++) { const f = 1 + 1.5 * Phys.smooth(-2.5, 1.5, H.fringe(p.getX(i), -p.getZ(i))), a = q.getX(i) * f, b = q.getZ(i) * f, y = q.getY(i), l = Math.hypot(a, y, b); q.setXYZ(i, a / l, y / l, b / l); } } // light and shade that bring out soft slopes
    const mt = Nature.blades(new T.MeshLambertMaterial({ map }), !dig), m = new T.Mesh(g, mt); this.wet.push(mt); m.receiveShadow = true; m.userData.ground = true; return m;
  }

  load(H) {
    const T = THREE, M = Scene3D.mat;
    if (this.world) { this.s.remove(this.world); this.world.traverse(o => { if (o.userData.keep) return o.dispose?.(); o.geometry?.dispose(); if (o.userData.ground) o.material.map.dispose(); if (o.material !== this.water) o.material?.dispose(); }); }
    const W = this.world = new T.Group(); this.hole = H; this.wet = []; this.sea.visible = !H.moon; this.places.forEach((g, i) => { g.visible = i === H.look; g.rotation.y = i > 2 && i < 6 && !H.lake && H.end ? Math.PI / 2 : 0; g.scale.x = i > 2 && H.lake?.[0][0] === 'L' ? -1 : 1; }); this.moved = true; this.koi = null; this.glow = new T.MeshLambertMaterial({ color: '#fff0cf', emissive: '#ffb04f' });
    this.sea.material = H.trop ? this.lagoon : this.water; this.sea.renderOrder = H.trop ? -5 : 0; if (H.trop) { const n = 128, m = 256, u = this.lagoon.uniforms, box = u.box.value.set(-124, -48, 248, H.len + 144), a = new Uint16Array(n * m * 4); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = Phys.clamp(H.inland(box.x + (i + .5) / n * box.z, box.y + (j + .5) / m * box.w), -200, 60), o = (j * n + i) * 4; a[o] = T.DataUtils.toHalfFloat(q); a[o + 3] = T.DataUtils.toHalfFloat(1); } u.map.value?.dispose(); u.map.value = new T.DataTexture(a, n, m, T.RGBAFormat, T.HalfFloatType); u.map.value.minFilter = u.map.value.magFilter = T.LinearFilter; u.map.value.needsUpdate = true; }
    W.add(this.ground(H, -124, -48, 248, H.len + 144, 3.4, 2, 0, 2));
    const k = H.gr + 4, gx = H.gx - k, gz = H.len - k, green = this.ground(H, gx, gz, k * 2, k * 2, 14, .5, .035, true, !H.disc); this.greenMap(H);
    W.add(green);
    for (const e of H.sand) { const a = e[2] * 1.32 + 3.6, b = e[3] * 1.32 + 3.6; W.add(this.ground(H, e[0] - a, e[1] - b, a * 2, b * 2, 22, .42, .06, 0, !H.disc)); }
    if (H.land) W.add(this.hillG = Nature.hills(H, this.air)); else this.hillG = null;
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
      if (!list.length) return; const m = new T.InstancedMesh(geo, M('#ffffff', geo.attributes.color ? { vertexColors: true, side: T.DoubleSide } : {}), list.length);
      list.forEach((t, i) => { o.rotation.set(0, r() * 6, 0); put(t, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, col.set(tone).offsetHSL((r() - .5) * .03, 0, (r() - .5) * .06)); });
      m.frustumCulled = false; W.add(m);
    };
    const stem = (a, b) => new T.CylinderGeometry(a, b, 1, 6), cone = () => new T.ConeGeometry(1, 1, 8), ball = () => new T.IcosahedronGeometry(1, 1), bead = () => new T.IcosahedronGeometry(1, 0);
    Nature.trees(H, W);
    // places in the rough, away from water and sand
    const TH = Phys.THEMES[H.theme], spots = (n, ok) => { const out = []; for (let i = 0; i < n * 5 && out.length < n; i++) { const X = (r() - .5) * 190, Z = -20 + r() * (H.len + 60); if (H.off(X, Z) > H.fw * (H.disc ? 1 : 1.25) + 1.5 && Math.hypot(X - H.gx, Z - H.len) > H.gr + 7 && Math.hypot(X, Z) > 9 && H.surf(X, Z) === 'rough' && (!ok || ok(X, Z))) out.push([X, H.h(X, Z), Z, .7 + r() * .7]); } return out; };
    const lay = (p, w, h, y = 0) => { o.position.set(p[0], p[1] + y * p[3], -p[2]); o.scale.set(w * p[3], h * p[3], w * p[3]); };
    const pt = performance.now(); H.away = Cart.away(H); H.film = H.away && [H.away[2][0] - (Math.sign(H.away[0][0] - H.gx) || 1) * 4.2, H.away[2][1] * .75 + H.away[3][1] * .25]; this.grass = Plants.plant(H, W, r); this.lighten(); this.plantMs = performance.now() - pt;
    Places.put(H, W, r, this.glow);
    if (H.jp) this.japan(H, W, many, spots, lay, o, r);
    if (TH.sheep) { const flock = spots(9, (X, Z) => Math.abs(X) > 34); many(ball(), flock, p => { lay(p, 1, 1); o.position.y = p[1] + .75; o.scale.set(.62, .46, .42); }, '#f4f1e8'); many(bead(), flock, (p, i) => { o.rotation.y = 0; o.position.set(p[0] + .66, p[1] + .9, -p[2]); o.scale.set(.2, .22, .17); }, '#33302c'); many(new T.BoxGeometry(1, 1, 1), flock, p => { o.rotation.y = 0; o.position.set(p[0], p[1] + .2, -p[2]); o.scale.set(.6, .42, .28); }, '#4a443c'); }
    // reeds along ponds, and lilies on the still ones
    const rim = [], pads = []; for (const { e, y } of H.ponds) { for (let i = 0; i < (TH.deco === 'reeds' ? 90 : 26); i++) { const a = (TH.deco === 'reeds' ? r() * 6.283 : (r() * .5 + i % 3 * .33) * 6.283), q = Phys.wob(e, a) * (1.12 + r() * .12); rim.push([e[0] + Math.cos(a) * e[2] * q, y - .1, e[1] + Math.sin(a) * e[3] * q, .8 + r() * .7]); } if (TH.deco === 'reeds' || TH.deco === 'heather') for (let i = 0; i < 22; i++) { const a = 1 + r() * 2.2, q = .45 + r() * .5; pads.push([e[0] + Math.cos(a) * e[2] * q, y + .04, e[1] + Math.sin(a) * e[3] * q, .6 + r() * .7]); } }
    many(Plants.MAKE.tall(r, '#9aa653'), rim, p => lay(p, .8, 1.1), '#ffffff'); many(new T.CylinderGeometry(1, 1, .05, 9), pads, p => lay(p, .45, 1), '#4f9a4c');
    if (!H.land && H.boats !== false) for (const [x, z, a] of [[132, H.len * .55, .5], [-138, H.len * .8, -.7]]) { const b = new T.Group(), hull = new T.Mesh(new T.CylinderGeometry(1.3, .8, 1, 4, 1), M('#ffffff')), mast = new T.Mesh(stem(.05, .05), M('#c9b08a')), sail = new T.Mesh(new T.BufferGeometry(), M('#fff6e6', { side: T.DoubleSide, emissive: '#6b665c' })); hull.scale.set(1, 1, 3); mast.scale.y = 8; mast.position.y = 4; sail.geometry.setAttribute('position', new T.Float32BufferAttribute([0, 8, 0, 0, 1.2, 0, 0, 1.2, 3.8], 3)); sail.geometry.computeVertexNormals(); b.add(hull, mast, sail); b.position.set(x, -4.7, -z); b.rotation.y = a; b.scale.setScalar(1.5); W.add(b); }
    // boathouses behind the green
    if (!H.land && H.houses !== false || H.houses) [[-26, 34, .5], [-13, 40, .2]].forEach(([dx, dz, a], i) => {
      const x = Phys.clamp(H.gx + dx, -80, 80), z = H.len + dz, h = new T.Group(), wall = M(i ? '#d9a441' : '#a8321f');
      const b = new T.Mesh(new T.BoxGeometry(7, 3.6, 5), wall); b.position.y = 1.6;
      const roof = new T.Mesh(new T.CylinderGeometry(0, 3.95, 2.4, 4, 1), M('#39434a')); roof.rotation.y = Math.PI / 4; roof.scale.set(1.35, 1, 1); roof.position.y = 4.55;
      const door = new T.Mesh(new T.BoxGeometry(1.7, 2.4, .1), M('#ffffff')); door.position.set(0, 1.2, 2.52);
      h.add(b, roof, door); for (const s of [-2.3, 2.3]) { const w = new T.Mesh(new T.BoxGeometry(.9, .9, .1), M('#ffffff')); w.position.set(s, 2, 2.52); h.add(w); }
      h.position.set(x, H.h(x, z), -z); h.rotation.y = a; W.add(h);
    });
    // tee markers
    if (H.disc) { const m = new T.Mesh(new T.BoxGeometry(3, .3, 5), M('#b9bcb8')); m.position.set(0, H.h(0, 0) - .135, 0); W.add(m); }
    else for (const s of [-2.6, 2.6]) { const m = new T.Mesh(new T.SphereGeometry(.07, 14, 12), M('#f2f2ee')); m.position.set(s, H.h(s, .4) + .12, -.4); W.add(m); }
    W.traverse(m => { if (m.isMesh && m.material.isMeshLambertMaterial && !m.userData.ground && !m.userData.keep) { m.receiveShadow = true; m.castShadow = true; } }); for (const g of [this.grass, this.hillG]) g?.traverse(m => { m.castShadow = false; if (g === this.hillG) m.receiveShadow = false; });
    this.s.add(W);
    const c = H.cup, y = H.h(c.x, c.z); this.flag.position.set(c.x, y, -c.z); this.flagOut = false; { const e = .2, up = new T.Vector3(-(H.h(c.x + e, c.z) - H.h(c.x - e, c.z)) / (2 * e), 1, (H.h(c.x, c.z + e) - H.h(c.x, c.z - e)) / (2 * e)).normalize(); this.cup.position.set(c.x, y + .035, -c.z); this.cup.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), up); } this.basket.position.set(c.x, y, -c.z);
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

  // On a slow machine: first fewer pixels, then no grass and flowers
  lighten(k = this.light || 0) { if (k !== this.light) { this.light = k; this.ratio ??= this.r.getPixelRatio(); this.r.setPixelRatio(this.ratio * [1, .75, .6, .5][k]); this.vw = 0; } if (this.grass) this.grass.visible = k < 2; if (this.sunL.castShadow !== k < 3) { this.sunL.castShadow = k < 3; this.moved = true; } }
  // Swing or throw now, this hard (0..1). Returns the seconds until the ball is struck
  swing(p) { return this.manKey ? this.man.hit(p) : 0; }
  // the player has started a backswing (2), stands ready (1), or has given it up (0)
  wind(k) { this.man.calm = k > 0; this.man.wind(k === 2); }
  // v: { mode: 'tour' | 'aim' | 'fly' | 'rest', ball, dir, target, putt, color, others: [{x, z, color}] }
  frame(dt, v) {
    const T = THREE, H = this.hole, r = this.r, cv = r.domElement, w = cv.clientWidth, h = cv.clientHeight; if (!H || !w || !h) return;
    this.t += dt; this.water.uniforms.t.value = this.t; const DG = !!H.disc;
    this.vp = this.vp === undefined || v.cut || Math.abs(this.vp - this.pad) < 1 ? this.pad : this.vp + (this.pad - this.vp) * (1 - Math.exp(-dt * 5)); // the picture glides when the panel comes or goes
    const fov = v.mode === 'ride' && v.ride.part ? w < h ? 74 : 62 : w < h ? 58 : 44;
    if (this.vw !== w || this.vh !== h || this.va !== this.vp || this.cam.fov !== fov) {
      if (this.vw !== w || this.vh !== h) r.setSize(w, h, false); this.vw = w; this.vh = h; this.va = this.vp; this.cam.aspect = w / h; this.cam.fov = fov;
      this.cam.setViewOffset(w, h, 0, this.vp / 2, w, h); this.cam.updateProjectionMatrix();
    }
    const eye = new T.Vector3(), look = new T.Vector3(); let ease = 3, b = v.ball;
    const g = (x, z) => H.h(x, z), aim = v.mode === 'aim';
    if (v.mode === 'ride') { // from outside while it drives off, from the seat when it arrives
      const C = this.cart, q = v.ride; this.speed = C.drive(q.t, dt); if (q.part) { const p = C.n > 1 ? .3 : -.3, r = C.riders[C.n > 1 ? 1 : 0]; if (C.n > 1) r.g.visible = false; else r.headless(true); C.g.updateMatrixWorld(); eye.set(p, 1.53, C.n > 1 ? .12 : -.04).applyMatrix4(C.g.matrixWorld); look.set(p * .55 + C.turn * 2.2, 1.36, -4).applyMatrix4(C.g.matrixWorld); }
      else { C.riders.forEach(r => r.headless(false)); const [X, Z] = H.film; eye.set(X, g(X, Z) + 1.7, -Z); look.copy(C.g.position); look.y += .95; }
    } else if (v.mode === 'tour') {
      const a = this.t * .05, R = 62; const y = Math.max(0, g(H.gx, H.len)); eye.set(H.gx + Math.sin(a) * R, 25 + y, -H.len + Math.cos(a) * R + 14); look.set(H.gx, 3 + y, -H.len - 8); ease = 50;
    } else if (v.mode === 'pick' && v.picks.length) { // from above and behind, with all the balls of the team in the picture
      const s = Math.sin(v.dir), c = Math.cos(v.dir), A = v.picks.map(q => q.x * s + q.z * c), B = v.picks.map(q => q.x * c - q.z * s), a0 = Math.min(...A), a1 = Math.max(...A), m = (Math.min(...B) + Math.max(...B)) / 2, w = (Math.max(...B) - Math.min(...B)) / 2, k = a0 - (v.putt ? 3.5 : 9) - w * 1.15, l = (a0 + a1) / 2 + (v.putt ? 0 : 3), at = (a, y) => new T.Vector3(a * s + m * c, y, -(a * c - m * s));
      eye.copy(at(k, 0)); eye.y = g(eye.x, -eye.z) + (v.putt ? 2.4 : 5) + (a1 - a0) * .3 + w * .3; look.copy(at(l, 0)); look.y = g(look.x, -look.z);
    } else if (aim) {
      const back = DG ? v.putt ? 3.6 : 5.4 : v.putt ? 3.6 : 5.6, up = DG ? v.putt ? 1.9 : 2.2 : v.putt ? 1.75 : 2.05, s = Math.sin(v.dir), c = Math.cos(v.dir), side = DG ? .3 : v.putt ? .15 : -.25;
      const place = k => { eye.set(b.x - s * k + c * side, 0, -(b.z - c * k - s * side)); eye.y = Math.max(g(b.x, b.z) + up, g(eye.x, -eye.z) + 1.25); }; place(back); let rise = 0;
      if (!v.putt) { // rise a little when a ridge hides the target
        const key = [H.name, H.seed, b.x, b.z, v.dir.toFixed(2), v.dist].join(); if (this.liftKey !== key) { this.liftKey = key; const d = Math.max(10, v.dist || 60), y1 = g(b.x + s * d, b.z + c * d) + 1; let up2 = 0; for (let q = 6; q < d - 6; q += 4) { const y = g(b.x + s * q, b.z + c * q) + .4, k = (q + back) / (d + back); up2 = Math.max(up2, (y - y1 * k) / (1 - k) - eye.y); } this.lift = Phys.clamp(up2, 0, DG ? 1 : 1.3); this.pitch = Phys.clamp((y1 - g(b.x, b.z)) / d, -.12, .14); }
        if (this.lift) { place(back + this.lift * 2.6); eye.y += this.lift; } rise = this.lift * .8 + this.pitch * 16; // further back too, so that the golfer stays in the picture
      }
      if (v.shot === 'bunker') rise -= 1.3; else if (DG && !v.putt) rise -= .7; // look down a little, so that the panel does not cover the player
      const f = v.putt ? Phys.clamp(v.dist, 3, 14) * .7 : 16; look.set(b.x + s * f, (DG && v.putt ? (g(b.x, b.z) + H.basketY) / 2 + .7 : g(b.x, b.z) + (v.putt ? 0 : (DG ? 1.1 : .5) + rise)), -(b.z + c * f)); ease = 4;
    } else if (b) {
      const s = Math.sin(v.dir), c = Math.cos(v.dir);
      if (v.putt) { const k = v.dist0 ?? 5; eye.set(b.x - s * 3.4, b.y + 1.7, -(b.z - c * 3.4)); look.set(b.x + s * Math.min(3, k), b.y, -(b.z + c * Math.min(3, k))); ease = 2.4; }
      else { const far = v.mode === 'rest' ? DG ? 6 : 9 : DG ? 9 : 15; eye.set(b.x - s * far, 0, -(b.z - c * far)); eye.y = Math.max(g(eye.x, -eye.z), -4) + (v.mode === 'rest' ? DG ? 2.6 : 3.4 : DG ? 2.6 : 4.5) + Math.max(0, b.y - g(b.x, b.z)) * .8; look.set(b.x + s * 4, b.y + .5, -(b.z + c * 4)); ease = v.fly < .5 ? .3 : v.fly < 1.3 ? .3 + (v.fly - .5) * 2.9 : 2.6; }
    }
    if (!DG && b && !aim && v.mode !== 'ride' && v.mode !== 'tour' && b.close && b.mode !== 'air') { // the hole, close up, when the ball gets near it
      const n = b.mode === 'holed' ? 1 : 1 - Phys.smooth(.7, v.putt ? 2.8 : 5, Math.hypot(b.x - H.cup.x, b.z - H.cup.z)), s = Math.sin(v.dir), c = Math.cos(v.dir), y = this.cup.position.y;
      if (n > 0) { const q = b.mode === 'holed' ? .62 : 1.25; eye.lerp(new T.Vector3(H.cup.x - s * q + c * .4 * q, y + (q < 1 ? 1.3 : 1.12), -(H.cup.z - c * q - s * .4 * q)), n); look.lerp(new T.Vector3(H.cup.x + s * (q < 1 ? .06 : .3), y, -(H.cup.z + c * (q < 1 ? .06 : .3))), n); ease = Math.max(ease, 2.4 + n * 2.2); }
    }
    if (v.cut || v.mode === 'ride') { this.eye.copy(eye); this.look.copy(look); }
    const k = 1 - Math.exp(-dt * ease); this.eye.lerp(eye, k); this.look.lerp(look, k);
    this.eye.y = Math.max(this.eye.y, g(this.eye.x, -this.eye.z) + .8, -4);
    this.cam.position.copy(this.eye); this.cam.lookAt(this.look); this.sky.position.set(this.eye.x, 0, this.eye.z); Nature.GREEN.eyeAt.value.copy(this.eye);

    this.sky3(dt, v.wind);
    if (this.koi) { const o = this.ko ??= new T.Object3D(); this.koi.fish.forEach(([e, y, a, q, w, k], i) => { const c = a + this.t * w; o.position.set(e[0] + Math.cos(c) * e[2] * q, y, -(e[1] + Math.sin(c) * e[3] * q)); o.rotation.y = Math.atan2(-Math.sin(c) * e[2] * w, -Math.cos(c) * e[3] * w) + Math.sin(this.t * 5 + i) * .12; o.scale.setScalar(k * 1.5); o.updateMatrix(); this.koi.setMatrixAt(i, o.matrix); }); this.koi.instanceMatrix.needsUpdate = true; }
    const dc = (x, y, z) => Math.hypot(this.eye.x - x, this.eye.y - y, this.eye.z + z);
    this.ball.visible = this.shade.visible = !!b; this.disc.visible = false;
    if (b) {
      const R = Math.max(Phys.BALL, dc(b.x, b.y, b.z) * .0052), y0 = g(b.x, b.z);
      this.ball.scale.setScalar(R); this.ball.position.set(b.x, b.y + R * .97 + (v.tee && aim ? .05 : .035), -b.z); this.ball.visible = b.mode !== 'water' && (b.mode !== 'holed' || !!b.sink); this.band.material.color.set(v.color || '#e23b22');
      { const q = this.ballAt ??= [b.x, b.z], mx = b.x - q[0], mz = b.z - q[1], m = Math.hypot(mx, mz); this.ballAt = [b.x, b.z]; if (aim && !v.hold) this.ball.rotation.set(0, -v.dir, 0); else if (m > 1e-4 && m < 6) this.ball.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(-mz / m, 0, -mx / m), Math.min(1.1, m / (R * 1.5)))); }
      if (DG) {
        const on = b.mode !== 'water' && !(aim), K = Math.max(1.2, dc(b.x, b.y, b.z) * .055), n = b.n || [0, 1, 0]; this.ball.visible = false; this.disc.visible = on; this.discM.color.set(v.color);
        this.disc.scale.setScalar(b.mode === 'holed' ? 1.2 : K); this.disc.position.set(b.x, b.y + .02 * K, -b.z); if (b.mode === 'holed') this.disc.position.set(H.cup.x + .1, H.basketY + .6, -H.cup.z + .08);
        this.disc.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(n[0], n[1], -n[2]).normalize()); if (b.mode === 'air') this.spinG.rotation.y -= (b.spin || 1) * dt * 26;
        this.shade.visible = on && b.mode !== 'holed'; this.shade.scale.setScalar(K * .11); this.shade.position.set(b.x, y0 + .08, -b.z);
      } else {
      this.shade.visible = this.ball.visible && b.mode !== 'holed'; this.shade.scale.setScalar(R * 1.25); this.shade.position.set(b.x, y0 + .06, -b.z);
      }
    }
    // waiting balls of the other players
    { const P = v.picks || [], M = this.marks; while (M.children.length < P.length) M.add(new T.Mesh(this.markG, new T.MeshBasicMaterial({ fog: false }))); M.children.forEach((m, i) => { const q = P[i]; m.visible = !!q; if (!q) return; const y = g(q.x, q.z), k = Math.max(.12, dc(q.x, y, q.z) * .02); m.scale.setScalar(k); m.position.set(q.x, y + .1 + k * (1.1 + .12 * Math.sin(this.t * 3 + i)), -q.z); m.material.color.set(q.color); }); }
    Nature.NEAR.value = aim ? (DG ? v.putt ? 3 : 4.8 : v.putt ? 3 : 4.9) : 0;
    if (aim) Nature.CLEAR.value.set(b.x, -b.z, this.eye.x, this.eye.z); else Nature.CLEAR.value.set(0, 9999, 0, 9999);
    const os = v.others || []; while (this.others.children.length < os.length) this.others.add(new T.Mesh(this.ball.geometry, new T.MeshBasicMaterial()));
    this.others.children.forEach((m, i) => { const q = os[i]; m.visible = !!q; if (!q) return; const y = g(q.x, q.z), R = Math.max(.035, dc(q.x, y, q.z) * .0045); m.scale.setScalar(R); m.position.set(q.x, y + R + .03, -q.z); m.material.color.set(q.color); m.geometry = DG ? this.discG : this.ball.geometry; if (DG) m.scale.setScalar(Math.max(1.2, dc(q.x, y, q.z) * .05)); });
    // golfer
    const P = this.man; P.g.visible = !!b && !!this.manKey && v.mode !== 'tour' && (!P.key || !!P.body || !!P.simple);
    if (b && aim) {
      this.shirt = P.shirt; P.suit = H.look === 8 ? 'astro' : null; P.dress(v.look || 0, v.color); this.discM.color.set(v.color); const sn = Math.sin(v.dir), cs = Math.cos(v.dir), key = [H.name, H.seed, v.shot, v.club, v.lefty].join();
      if (!v.hold) {
        const local = (x, z) => g(P.g.position.x + x * cs - z * sn, -(P.g.position.z + x * sn + z * cs)) - P.g.position.y;
        if (this.manKey !== key || ['thru', 'down', 'rush'].includes(P.phase)) { this.manKey = key; DG ? P.setupThrow(v.shot, v.lefty ? -1 : 1, local) : P.setup(v.shot, v.club, v.amp, local); } P.amp = v.amp;
        let ox = 0, oz = 0; if (DG) { const [lx, lz] = P.release; ox = -(lx * cs - lz * sn); oz = -(lx * sn + lz * cs); }
        P.g.position.set(b.x + ox, 0, -b.z + oz); P.g.position.y = DG ? g(P.g.position.x, -P.g.position.z) : g(b.x, b.z); P.g.rotation.y = -v.dir;
        if (v.pull) { P.phase = 'back'; P.b = P.want = Math.min(1, v.pull / Math.max(.25, v.need || 1)); } else if (this.pulled) P.want = 0; this.pulled = !!v.pull;
      }
    }
    if (P.g.visible) { P.step(dt, v.bank); const q = P.g.position, e = .7; P.shadow(this.toSun, [-(g(q.x + e, -q.z) - g(q.x - e, -q.z)) / (2 * e), 1, (g(q.x, -q.z + e) - g(q.x, -q.z - e)) / (2 * e)], q, .62 * Phys.clamp(this.sunL.intensity / 1.1, 0, 1)); const dx = this.eye.x - P.g.position.x, dz = this.eye.z - P.g.position.z; if (!aim && Math.hypot(dx, dz) < 2 && this.eye.y - P.g.position.y < 2.6) P.g.visible = false; } P.cast.visible = P.g.visible; // the camera is flying past
    this.peg.visible = !DG && !!b && v.tee; if (this.peg.visible && aim) { this.peg.position.set(b.x, g(b.x, b.z) + .02, -b.z); }
    if (this.bitL.length || this.bitOn) { this.bitOn = this.bitL.length; const p = this.bits.geometry.attributes.position, c = this.bits.geometry.attributes.color; this.bitL = this.bitL.filter(q => { q.v[1] -= 9.8 * dt; for (let i = 0; i < 3; i++) q.p[i] += q.v[i] * dt; return q.p[1] > q.y; }); for (let i = 0; i < p.count; i++) { const q = this.bitL[i]; q ? (p.setXYZ(i, q.p[0], q.p[1], -q.p[2]), c.setXYZ(i, q.c.r, q.c.g, q.c.b)) : p.setXYZ(i, 0, -999, 0); } p.needsUpdate = c.needsUpdate = true; }
    if (v.mode !== 'ride') { // parked near the player
      const C = this.cart; if (!v.cart || v.mode === 'tour') C.g.visible = false; else if (aim && !v.hold && b) { const key = [H.name, H.seed, b.x, b.z].join(); if (this.cartKey !== key) { this.cartKey = key; const p = v.putt || v.dist < 30 ? null : Cart.wait(H, b, v.dir, v.kind === 'tee'); C.g.visible = !!p; if (p) { C.place(H, ...p); C.riders.forEach(r => { r.g.visible = false; }); } } }
      if (C.g.visible) { const c = C.g.position, dx = this.eye.x - c.x, dz = this.eye.z - c.z; if (dx * dx + dz * dz < 9 && this.eye.y - c.y < 3) C.g.visible = false; }
    } else this.cartKey = null;
    // flag grows with distance so that it can always be found
    const df = dc(H.cup.x, 0, H.cup.z), fs = Math.max(1, df / 62); this.flag.visible = !DG; this.cup.visible = !DG;
    if (!DG) {
      if (aim && !v.hold) this.flagOut = v.putt && v.dist < 9 && Math.hypot(b.x - H.cup.x, b.z - H.cup.z) < 9 ? [Math.sin(v.dir), Math.cos(v.dir)] : null; else if (v.mode === 'tour') this.flagOut = null;
      const c = this.flagOut; this.flag.scale.setScalar(c ? 1 : fs); this.flag.position.set(H.cup.x, g(H.cup.x, H.cup.z), -H.cup.z);
      if (c) { const x = H.cup.x + c[0] * .5 + c[1] * 1.5, z = H.cup.z + c[1] * .5 - c[0] * 1.5, D = new T.Vector3(c[0] * .93 + c[1] * .36, 0, -(c[1] * .93 - c[0] * .36)); D.y = (g(x + D.x * 2, z - D.z * 2) - g(x, z)) / 2; D.normalize(); const S = new T.Vector3(0, 1, 0).cross(D).normalize(); this.flag.position.set(x, g(x, z) + .07, -z); this.flag.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(S, D, S.clone().cross(D))); this.cloth.rotation.z = 0; } // taken out and laid on the green
      if (this.lipW !== (this.lipW = Math.max(.011, df * .0016))) { const q = this.lipG.attributes.position; for (let i = q.count / 2; i < q.count; i++) { const a = Math.hypot(q.getX(i), q.getZ(i)), k = (Phys.CUP + this.lipW) / a; q.setXYZ(i, q.getX(i) * k, 0, q.getZ(i) * k); } q.needsUpdate = true; } // never thinner than a line on the screen
      this.well.rotation.y = Math.atan2(this.toSun.x, this.toSun.z);
    }
    { const G = Nature.GREEN, want = aim && !v.hold && !DG && v.grid && (v.putt || v.dist < 26) ? 1 : 0; this.gridK = v.cut ? want : (this.gridK || 0) + (want - (this.gridK || 0)) * (1 - Math.exp(-dt * 6)); if (want) { const dx = H.cup.x - b.x, dz = H.cup.z - b.z, l = Math.hypot(dx, dz) || 1; G.grid.value.set(b.x, b.z, dx / l, dz / l); G.gridC.value.x = g(b.x, b.z) + .035; G.gridC.value.z = l; } G.gridC.value.y = this.gridK; G.gridC.value.w = this.t; } this.basket.visible = DG; if (DG) { this.basket.scale.setScalar(Math.max(1, df / 34)); this.rattle = Math.max(0, (this.rattle || 0) - dt); this.chains.rotation.set(Math.sin(this.t * 38) * .06 * this.rattle, 0, Math.cos(this.t * 31) * .06 * this.rattle); }
    const ws = v.wind ? Math.hypot(v.wind.x, v.wind.z) : 2, p = this.cloth.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 7 - this.t * (4 + ws * 1.6)) * (this.flagOut ? .3 : 1) * (.04 + .012 * ws) * p.getX(i) / .75); p.needsUpdate = true; this.cloth.rotation.z = this.flagOut ? 0 : -1.15 * Phys.clamp(1 - ws / 3.5, 0, 1); // hangs down in calm air
    if (!this.flagOut) this.flag.rotation.set(0, v.wind ? Math.atan2(v.wind.z, v.wind.x) : 0, 0);
    // aim line
    this.dots.visible = aim && !v.hold && v.line; this.ring.visible = aim && !v.hold && !v.putt && !DG && v.line;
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
    if (v.mode === 'fly' && b && b.mode !== 'holed' && this.trail.length < this.maxTrail) { const l = this.trail[this.trail.length - 1]; if (!l || Math.hypot(l[0] - b.x, l[1] - b.y, l[2] - b.z) > (v.putt ? .12 : .7)) this.trail.push([b.x, b.y + .06, b.z]); }
    if (aim || v.mode === 'tour') this.trail.length = 0;
    const tp = this.tracer.geometry.attributes.position, tr = this.trail, A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3();
    for (let i = 0; i < tr.length; i++) {
      const q = tr[i], n = tr[Math.min(i + 1, tr.length - 1)], m = tr[Math.max(i - 1, 0)];
      A.set(n[0] - m[0], n[1] - m[1], -(n[2] - m[2])); B.set(this.eye.x - q[0], this.eye.y - q[1], this.eye.z + q[2]); const d = B.length();
      C.crossVectors(A, B).normalize().multiplyScalar(d * .0024 + .004); tp.setXYZ(i * 2, q[0] + C.x, q[1] + C.y, -q[2] + C.z); tp.setXYZ(i * 2 + 1, q[0] - C.x, q[1] - C.y, -q[2] - C.z);
    }
    tp.needsUpdate = true; this.tracer.geometry.setDrawRange(0, Math.max(0, tr.length - 1) * 6); this.tracer.visible = tr.length > 1;
    this.draw(dt, v);
  }
  draw() { this.r.render(this.s, this.cam); } // hd/scene.js does a good deal more here
}
