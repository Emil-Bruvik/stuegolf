// The big shapes of the landscape: sky and clouds, mountains, forested hills, trees, and the texture of grass.
const Nature = (() => {
  const T = THREE, C = h => new T.Color(h), cl = Phys.clamp, sm = Phys.smooth;
  // Quieter, more natural colours than the ones the course themes are written in
  const tone = (h, dark = 1) => { const c = C(h).convertLinearToSRGB(), l = .3 * c.r + .59 * c.g + .11 * c.b, k = .58, w = (l > .8 ? 1.04 : .9) * dark; return '#' + C(0).setRGB(cl((l + (c.r - l) * k) * w * 1.0, 0, 1), cl((l + (c.g - l) * k) * w * .95, 0, 1), cl((l + (c.b - l) * k) * w * .92, 0, 1)).getHexString(T.LinearSRGBColorSpace); };

  // ---------- noise ----------
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const fbm = (x, y, n = 4) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * noise(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= .5; } return s; };
  const ridge = (x, y, n = 5) => { let s = 0, a = .5, p = 1; for (let i = 0; i < n; i++) { const v = 1 - Math.abs(noise(x, y) * 2 - 1); s += a * v * v * p; p = v; x = x * 2.1 + 5; y = y * 2.1 + 31; a *= .5; } return s; };

  // ---------- sky ----------
  // Clouds are drawn once into a panorama, by the graphics card: red = shape and green = light of fair-weather clouds, blue and alpha the same for a grey cover
  function clouds(r) {
    const R = Phys.rng(23), list = []; for (let i = 0; i < 30; i++) { const far = i > 15; list.push(new T.Vector4((i * .618) % 1, far ? .06 + R() * .09 : .17 + R() * .36, (far ? .022 : .032) + R() * (far ? .03 : .04), (far ? .06 : .12) + R() * (far ? .07 : .16))); }
    const rt = new T.WebGLRenderTarget(2048, 640, { wrapS: T.RepeatWrapping, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, depthBuffer: false }), m = new T.ShaderMaterial({ uniforms: { c: { value: list } }, depthTest: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `varying vec2 v; uniform vec4 c[30];
float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
float f(vec3 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.07 + 3.1; a *= .5; } return s; }
vec3 at(vec2 u, float k){ float a = u.x * 6.28319; return vec3(cos(a) * k, u.y * k * .95, sin(a) * k); } // so that the ends of the panorama meet
float big(vec2 u){ float d = 0.; float w = f(at(u, 9.)); for (int i = 0; i < 30; i++) { vec2 q = u - c[i].xy; q.x -= floor(q.x + .5); q.x += (w - .5) * .03; float y = q.y / c[i].w; q = vec2(q.x / c[i].z, y < 0. ? y * 4.2 : y); d = max(d, 1. - dot(q, q) * (.75 + .5 * abs(q.x))); } return d; }
float fair(vec2 u){ float b = big(u); if (b < -.6) return 0.; float w = f(at(u, 14.)), e = f(at(u, 36.) + 7.); return b * 1.05 + (w - .5) * 1.25 + (e - .5) * .8 - .1; }
float grey(vec2 u){ return f(at(u * vec2(1., 1.7), 5.) + 4.) * 1.35 + f(at(u * vec2(1., 1.6), 17.)) * .5 - .55; }
void main(){ float a = fair(v), g = grey(v), l = 0.; for (int i = 1; i < 5; i++) l += max(0., fair(v + vec2(-.0035, .012) * float(i))); float k = max(0., grey(v + vec2(-.006, .02)));
gl_FragColor = vec4(clamp(a * 1.1, 0., 1.), clamp(1.08 - l * .3, 0., 1.), clamp(g, 0., 1.), clamp(1. - (k - .3) * .75, 0., 1.)); }` });
    const s = new T.Scene(), q = new T.Mesh(new T.PlaneGeometry(2, 2), m), cam = new T.Camera(); q.frustumCulled = false; s.add(q); r.setRenderTarget(rt); r.render(s, cam); r.setRenderTarget(null); m.dispose(); q.geometry.dispose(); rt.texture.anisotropy = 4; return rt.texture;
  }
  function dome(r) {
    const U = { map: { value: clouds(r) }, a: { value: C('#3f79ad') }, b: { value: C('#86b4d2') }, c: { value: C('#cfe0ea') }, haze: { value: C('#d5e8ea') }, sun: { value: new T.Vector3(-1, .5, -.3) }, glow: { value: C('#fff0d0') }, cloud: { value: .2 }, light: { value: 1 }, sunny: { value: 1 }, turn: { value: 0 }, clear: { value: 1 } };
    const m = new T.Mesh(new T.SphereGeometry(3000, 48, 32), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: U, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `uniform sampler2D map; uniform vec3 a, b, c, haze, sun, glow; uniform float cloud, light, sunny, turn, clear; varying vec3 d;
void main(){ vec3 e = normalize(d), s = normalize(sun); float y = max(e.y, 0.), q = max(dot(e, s), 0.);
vec3 k = mix(c, b, smoothstep(0., .22, y)); k = mix(k, a, smoothstep(.14, .75, y)); k = mix(haze, k, smoothstep(-.01, .09, y));
k += glow * sunny * (.16 * pow(q, 5.) + .28 * pow(q, 40.) + 3. * smoothstep(.99935, .9997, q));
float el = asin(clamp(e.y, -1., 1.)) / 1.05, az = atan(e.x, -e.z) / 6.28319 + .5; vec2 u = vec2(az + turn, el);
vec4 t = texture2D(map, vec2(fract(u.x), clamp(u.y, .002, .998)), -.6); float up = smoothstep(.0, .045, el) * smoothstep(1., .8, el), over = smoothstep(.45, .95, cloud);
float f = smoothstep(.17, .52, t.r) * smoothstep(0., .25, cloud + .12) * up, g = smoothstep(.12 + .3 * (1. - over), .75, t.b + over * .25) * over * smoothstep(-.02, .2, el);
vec3 lit = mix(vec3(1.), glow, .35) * light, shade = mix(b * .8, vec3(.58, .62, .67), .72) * light;
k = mix(k, mix(shade, lit, smoothstep(.1, .95, t.g)) * mix(1., .93, y), f * .96 * (1. - .6 * over)); k = mix(k, mix(shade * .62, shade * 1.12, t.a), g * .9);
k = mix(k, haze, max(smoothstep(.1, -.02, e.y) * .8, (1. - smoothstep(.15, .6, clear)) * smoothstep(1.1, .15, e.y))); gl_FragColor = vec4(k, 1.);
#include <encodings_fragment>
}` })); m.renderOrder = -20; m.frustumCulled = false; m.U = U; return m;
  }

  // ---------- mountains and forest far away ----------
  // Far things fade into the air, more so low down; clear = 1 in good weather, 0 in fog
  function hazy(m, U, stone) {
    m.fog = false; if (stone) U = { ...U, blade: { value: ART().grass } };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nwq = instanceMatrix * wq;\n#endif\nvW = (modelMatrix * wq).xyz;'); s.fragmentShader = 'uniform vec3 air; uniform float clear, thick; varying vec3 vW;\n' + (stone ? 'uniform sampler2D blade;\n' : '') + (stone ? s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n{ vec2 q = vec2(vW.x + vW.z * .8, vW.y * .8); float a = texture2D(blade, q * .0021).r + texture2D(blade, q.yx * .0009 + .37).r + texture2D(blade, vec2(q.x * .006, q.y * .0016)).r - 1.5; diffuseColor.rgb *= 1. + a * 1.7; }') : s.fragmentShader).replace('#include <encodings_fragment>', 'float dd = distance(vW, cameraPosition), hk = clamp((1. - exp(-dd * thick)) + .2 * exp(-max(vW.y, 0.) * .02) * smoothstep(300., 1100., dd), 0., .7); gl_FragColor.rgb = mix(gl_FragColor.rgb, air, 1. - (1. - hk) * smoothstep(.12, .95, clear) * mix(exp(-dd * .004), 1., smoothstep(.2, .7, clear)));\n#include <encodings_fragment>'); }; return m;
  }
  const mesh = (pos, col, idx) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const ROCK = { pale: C('#a89f90'), dark: C('#5b5a58'), warm: C('#8b7f6f'), snow: C('#dfe5e8'), wood: C('#2f4a37'), grass: C('#5c7048') };
  // colour by height and steepness: woods, then bare rock, then snow where it can lie
  const skin = (y, steep, n, line, snow) => { const c = ROCK.wood.clone().lerp(ROCK.grass, sm(.35, .75, n) * .5), k = sm(line * .75, line * 1.15, y + (n - .5) * line * .7 + steep * line * .25); c.lerp(ROCK.dark.clone().lerp(n > .5 ? ROCK.pale : ROCK.warm, sm(.25, .7, n)), k); return c.lerp(ROCK.snow, sm(snow * .9, snow * 1.12, y + (n - .5) * snow * .35) * (1 - sm(.75, 1.25, steep))); };
  function range(kind, mat) { // a ring of mountains round the horizon
    const N = 420, M = 40, pos = [], idx = [], col = [], hs = [], P = { fjord: { top: 300, seed: 3, low: 700, gap: .62, line: 80, snow: 235 }, voss: { top: 235, seed: 11, low: 900, gap: .45, line: 125, snow: 190 }, japan: { top: 135, seed: 27, low: 900, gap: .2, line: 400, snow: 900 }, coast: { top: 210, seed: 33, low: 1100, gap: 0, line: 400, snow: 900, open: 1.15 }, links: { top: 62, seed: 45, low: 1000, gap: 0, line: 400, snow: 900, open: 1.35 } }[kind];
    const R = j => P.low + (2650 - P.low) * Math.pow(j / M, 1.35), at = (i, j) => { const a = i / N * 6.28319, r = R(j), x = Math.sin(a) * r, z = Math.cos(a) * r, e = sm(P.low, P.low + 700, r), front = Math.exp(-((Math.min(a, 6.28319 - a) / .5) ** 2)); const sea = P.open ? sm(P.open - .25, P.open + .25, Math.abs(a - 1.5708 > 3.14159 ? a - 7.854 : a - 1.5708)) : 1; return -9 + 2 * sea + sea * e * (1 - P.gap * front) * P.top * (.12 + 1.15 * ridge(x * .0016 + P.seed, z * .0016 + P.seed) + .22 * fbm(x * .006, z * .006 + 4)) * (.55 + .45 * sm(P.low, 2300, r)); };
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const a = i / N * 6.28319, r = R(j), y = at(i % N, j); hs.push(y); pos.push(Math.sin(a) * r, y, -Math.cos(a) * r); }
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const y = hs[j * (N + 1) + i], w = R(j) * 6.28 / N, dx = (hs[j * (N + 1) + (i + 1) % N] - hs[j * (N + 1) + (i + N - 1) % N]) / (2 * w), dr = (hs[Math.min(M, j + 1) * (N + 1) + i] - hs[Math.max(0, j - 1) * (N + 1) + i]) / (R(Math.min(M, j + 1)) - R(Math.max(0, j - 1))), c = skin(y, Math.hypot(dx, dr), fbm(i * .31, j * .45 + P.seed, 3) * 1.1, P.line, P.snow); col.push(c.r, c.g, c.b); }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const m = new T.Mesh(mesh(pos, col, idx), mat); m.at = (a, r) => { const j = M * Math.pow((r - P.low) / (2650 - P.low), 1 / 1.35), i = ((a / 6.28319 * N) % N + N) % N, J = Math.floor(j), I = Math.floor(i), f = i - I, g = j - J, h = (p, q) => hs[Math.min(M, q) * (N + 1) + p % N]; return (h(I, J) * (1 - f) + h(I + 1, J) * f) * (1 - g) + (h(I, J + 1) * (1 - f) + h(I + 1, J + 1) * f) * g; }; m.low = P.low; return m;
  }
  // one mountain worth looking at
  function peak({ top, rad, deep = .6, pow = 1.2, rough = 1, seed = 1, line, snow, fuji }, mat) {
    const N = 260, M = 84, pos = [], idx = [], col = [], hs = [];
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const a = i / N * 6.28319, f = Math.pow(j / M, .9), x = Math.sin(a) * rad * f, z = Math.cos(a) * rad * deep * f, w = (1 - f) * f * 4, base = fuji ? Math.pow(1 - (.05 + .95 * f), 1.85) * 1.1 : Math.pow(1 - f, pow), k = rough * (fuji ? .022 * (Math.sin(a * 17 + 2.4 * Math.sin(a * 5)) + .6 * Math.sin(a * 41 + 3 * Math.sin(a * 11))) * sm(.05, .3, f) * (1 - f) * 2 : (ridge(x * .0031 + seed * 3.7, z * .0044 + seed, 6) - .4) * .8 * w + (ridge(x * .0105 + seed, z * .014 + 3, 4) - .4) * .3 * sm(0, .12, f) * Math.min(1, (1 - f) * 2)); const y = top * Math.max(0, base + k * (fuji ? base : 1)) - 8; hs.push(y); pos.push(x, y, z); }
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const y = hs[j * (N + 1) + i], n = fbm(i * .4 + seed, j * .24, 3) * 1.1; let c; if (fuji) { const u = (y + 8) / top, l = .6 + .07 * Math.sin(i * .83) + .07 * Math.sin(i * 2.1 + 1) + (n - .5) * .2; c = C('#48604f').lerp(C('#6a6f80'), sm(.14, .42, u)).lerp(ROCK.snow, sm(l, l + .05, u)); } else { const o = (k, q) => hs[cl(k, 0, M) * (N + 1) + (q + N) % N], st = Math.hypot((o(j, i + 1) - o(j, i - 1)) / (rad * Math.max(.05, j / M) * .084), (o(j + 1, i) - o(j - 1, i)) / (rad * 2 / M)); c = skin(y, st * .55, n, line, snow); } col.push(c.r, c.g, c.b); }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    return new T.Mesh(mesh(pos, col, idx), mat);
  }

  // ---------- leaves and boughs, painted on small cards ----------
  const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), Phys.rng(w + h * 3 + f.length)); const t = new T.CanvasTexture(c); t.premultiplyAlpha = true; t.anisotropy = 4; return t; }, grey = v => `rgb(${v | 0},${v | 0},${v | 0})`;
  let art = null; const ART = () => art ??= {
    // a spruce bough seen from above and a little from the side: root at the left, tip at the right
    bough: paint(256, 160, (x, r) => { x.lineCap = 'round'; for (let p = 0; p < 2; p++) for (let i = 0; i < 430; i++) { const u = Math.pow(r(), .8), s = r() < .5 ? -1 : 1, wide = 62 * Math.sin(Math.PI * Math.min(1, u * .8 + .16)) * (1 - u * .35) * (.42 + .58 * Math.abs(Math.sin(u * 17 + s))), q = Math.pow(r(), .8), X = 4 + u * 214, Y = 80 + s * q * wide, l = 15 + r() * 19; x.strokeStyle = grey((p ? 175 : 95) + r() * 80 * (.4 + u * .6)); x.lineWidth = 1.8 + r() * 2; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + l * .95, Y + s * l * (.2 + r() * .5)); x.stroke(); } }),
    // a clump of small leaves
    leaf: paint(192, 192, (x, r) => { for (let i = 0; i < 230; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * 76 * (.8 + .2 * Math.sin(a * 5)), X = 96 + Math.cos(a) * q, Y = 96 + Math.sin(a) * q; x.fillStyle = grey(110 + i / 230 * 95 + r() * 50); x.save(); x.translate(X, Y); x.rotate(r() * 6.28); x.beginPath(); x.ellipse(0, 0, 10 + r() * 5, 5 + r() * 2.5, 0, 0, 7); x.fill(); x.restore(); } }),
    // pine needles in flat, layered tufts
    tuft: paint(224, 144, (x, r) => { x.lineCap = 'round'; for (let i = 0; i < 46; i++) { const a = r() * 6.28, q = Math.sqrt(r()), X = 112 + Math.cos(a) * q * 82, Y = 78 + Math.sin(a) * q * 40, v = 115 + i / 46 * 90; for (let k = 0; k < 15; k++) { const b = -Math.PI * (r() * 1.15 - .08), l = 13 + r() * 13; x.strokeStyle = grey(v + r() * 50); x.lineWidth = 2 + r() * 1.6; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(b) * l, Y + Math.sin(b) * l * .8); x.stroke(); } } }),
    bloom: paint(192, 192, (x, r) => { for (let i = 0; i < 190; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * 78, X = 96 + Math.cos(a) * q, Y = 96 + Math.sin(a) * q, k = r() * 6; x.fillStyle = grey(165 + i / 190 * 60 + r() * 30); for (let j = 0; j < 5; j++) { x.beginPath(); x.arc(X + Math.cos(k + j * 1.257) * 5, Y + Math.sin(k + j * 1.257) * 5, 4.4, 0, 7); x.fill(); } } }),
    cane: paint(160, 192, (x, r) => { for (let i = 0; i < 95; i++) { const X = 18 + r() * 124, Y = 14 + r() * 110, a = 1.57 + (r() - .5) * 1.5; x.fillStyle = grey(120 + r() * 125); x.save(); x.translate(X, Y); x.rotate(a); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(18, -7, 46 + r() * 14, 0); x.quadraticCurveTo(18, 7, 0, 0); x.fill(); x.restore(); } }),
    // a whole spruce and a whole round tree, for the forest far away
    far: paint(256, 256, (x, r) => { x.lineCap = 'round'; for (let k = 0; k < 2; k++) for (let i = 0; i < 1500; i++) { const v = Math.pow(r(), .75), y = 8 + v * 236, w = 4 + 46 * v * (.72 + .28 * Math.abs(Math.sin(v * 27))), s = r() * 2 - 1, X = (k ? 192 : 64) + s * w; x.strokeStyle = grey(95 + r() * 90 + (s < 0 ? 45 : 0)); x.lineWidth = 3; x.beginPath(); x.moveTo(X, y); x.lineTo(X + s * 9, y + 7 + r() * 6); x.stroke(); } }),
    grass: (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), r = Phys.rng(5); x.fillStyle = grey(128); x.fillRect(0, 0, 512, 512); for (let i = 0; i < 15000; i++) { const X = r() * 512, Y = r() * 512, a = -1.57 + (r() - .5) * 1.7, l = 5 + r() * 9; x.strokeStyle = grey(i % 7 ? 92 + r() * 60 : 185 + r() * 60); x.globalAlpha = .55; x.lineWidth = .8 + r() * .8; for (const [p, q] of [[0, 0], [512, 0], [0, 512], [-512, 0], [0, -512]]) { if (p && Math.abs(X + p - 256) > 275 || q && Math.abs(Y + q - 256) > 275) continue; x.beginPath(); x.moveTo(X + p, Y + q); x.lineTo(X + p + Math.cos(a) * l, Y + q + Math.sin(a) * l); x.stroke(); } } const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; })(),
  };
  const time = { value: 0 }, sway = { value: .4 };
  const foliage = {}; function leaves(name) { // cards that are lit as one soft crown, not card by card
    if (foliage[name]) return foliage[name]; const map = ART()[name], m = foliage[name] = new T.MeshLambertMaterial({ map, alphaTest: .42, side: T.DoubleSide, vertexColors: true });
    m.onBeforeCompile = s => { s.uniforms.time = time; s.uniforms.sway = sway; s.vertexShader = 'uniform float time, sway;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat pw = instanceMatrix[3].x * .21 + instanceMatrix[3].z * .17; transformed.x += sway * position.y * position.y * (.05 * sin(time * 1.3 + pw) + .018 * sin(time * 3.1 + pw * 3. + position.y * 9. + position.z * 5.));\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `vec4 tx = texture2D(map, vUv); float lod = max(0., log2(max(length(dFdx(vUv)), length(dFdy(vUv))) * 200.)); diffuseColor *= vec4(tx.rgb / max(tx.a, .02) * 1.45, min(1., tx.a * (1. + lod * .34)));`).replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 geometryNormal = normal; float faceDirection = 1.;'); }; return m;
  }

  // ---------- trees ----------
  const KIND = { // form, trunk colour, [dark, mid, light] of the crown, card, and how it is built
    spruce: ['fir', '#5c4636', ['#13271e', '#33604a', '#76a274'], 'bough', { n: 19, m: 8, droop: .95, lo: .05, w: .8 }],
    cedar:  ['fir', '#75513f', ['#15291f', '#3a6147', '#7fa36c'], 'bough', { n: 22, m: 7, droop: .75, lo: .14, w: .8 }],
    larch:  ['fir', '#6f5a45', ['#6d5322', '#b38b34', '#e0c05c'], 'bough', { n: 17, m: 7, droop: .7, lo: .12, w: .74 }],
    pine:   ['pads', '#8d5b42', ['#26391d', '#5f7a34', '#a3b355'], 'tuft', { n: 11, lo: .42, wide: 1.05, lean: .12 }],
    matsu:  ['pads', '#66503f', ['#1a3626', '#3b6644', '#6f9a5c'], 'tuft', { n: 8, lo: .36, wide: 1.1, lean: .5 }],
    cypress: ['pads', '#77695a', ['#1b2d20', '#3c5a35', '#74884a'], 'tuft', { n: 11, lo: .5, wide: 1.25, lean: .55 }],
    oak:    ['leafy', '#594738', ['#1f3318', '#49692f', '#86a04a'], 'leaf', { n: 92, lobes: 6, lo: .26, size: .34 }],
    birch:  ['leafy', '#e6e2d8', ['#4b5a22', '#8b9a3e', '#c4c45c'], 'leaf', { n: 58, lobes: 4, lo: .3, size: .36 }],
    aspen:  ['leafy', '#b9b5a3', ['#3a5525', '#7a9440', '#b3bd5c'], 'leaf', { n: 66, lobes: 5, lo: .16, size: .42, thin: .92 }],
    rowan:  ['leafy', '#7d7061', ['#2c4520', '#5c7d38', '#93a852'], 'leaf', { n: 44, lobes: 3, lo: .3, size: .36, fruit: '#c8402c' }],
    apple:  ['leafy', '#64503f', ['#2c4822', '#5e843c', '#97b257'], 'leaf', { n: 46, lobes: 3, lo: .3, size: .36, fruit: '#c93a2c' }],
    willow: ['leafy', '#6f604a', ['#39522a', '#7b9248', '#aebc68'], 'cane', { n: 80, lobes: 5, lo: .1, size: .42, hang: .5 }],
    sakura: ['leafy', '#4f3d38', ['#a8637f', '#e6a9bf', '#fbdfe7'], 'bloom', { n: 82, lobes: 6, lo: .32, size: .34 }],
    maple:  ['leafy', '#57453a', ['#6f1f17', '#bb4326', '#e88a3c'], 'leaf', { n: 70, lobes: 5, lo: .28, size: .34 }],
    ginkgo: ['leafy', '#75675a', ['#8a6a1c', '#d2a632', '#f2d560'], 'leaf', { n: 66, lobes: 5, lo: .2, size: .36, cone: .5 }],
    bamboo: ['cane', '#8aa35a', ['#3a5626', '#6f9440', '#a7bd62'], 'cane', { n: 30, lo: .4, size: .8 }],
    snag:   ['bare', '#a09a90', [], null, {}],
  };
  const pen = () => { const p = [], n = [], u = [], c = []; return { p, quad(a, b, d, e, na, cs, uv = [[0, 0], [1, 0], [1, 1], [0, 1]], ns) { const v = [a, b, d, e]; for (const i of [0, 1, 2, 0, 2, 3]) { p.push(v[i].x, v[i].y, v[i].z); const m = ns ? ns[i] : na; n.push(m.x, m.y, m.z); u.push(...uv[i]); const k = cs[i] || cs[0]; c.push(k.r, k.g, k.b); } }, done(r, h) { for (let i = 0; i < p.length; i += 3) { p[i] /= r; p[i + 1] /= h; p[i + 2] /= r; n[i] *= r; n[i + 1] *= h; n[i + 2] *= r; const l = Math.hypot(n[i], n[i + 1], n[i + 2]); n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; } const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['color', c, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); return g; } }; };
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const tube = (P, a, b, ra, rb, col, n = 7) => { const t = b.clone().sub(a).normalize(), s = Math.abs(t.y) > .9 ? V(1, 0, 0) : V(0, 1, 0), x = s.clone().cross(t).normalize(), z = t.clone().cross(x); for (let i = 0; i < n; i++) { const d = [i, i + 1].map(k => x.clone().multiplyScalar(Math.cos(k / n * 6.28319)).addScaledVector(z, Math.sin(k / n * 6.28319))), at = (o, k, r) => o.clone().addScaledVector(d[k], r); P.quad(at(a, 0, ra), at(a, 1, ra), at(b, 1, rb), at(b, 0, rb), d[0], [col], undefined, [d[0], d[1], d[1], d[0]]); } };
  const store = {};
  // Geometry of one tree: [wood, crown], one metre wide in radius and one metre high, so that it can be stretched to any size. few = simpler, for trees far off the line
  function shape(kind, v, few) {
    const key = kind + v + few; if (store[key]) return store[key]; const [form, bark, tones, , o] = KIND[kind], S = Phys.SPECIES[kind], h = (S.h[0] + S.h[1]) / 2, r = (S.r[0] + S.r[1]) / 2, R = Phys.rng(kind.length * 97 + v * 31 + kind.charCodeAt(1) * 7 + 5), W = pen(), L = pen(), Bk = C(bark), Bd = C(bark).multiplyScalar(.62), [D, M, U] = tones.map(C), mix = k => k < .5 ? D.clone().lerp(M, k * 2) : M.clone().lerp(U, k * 2 - 1), e = few ? .5 : 1;
    if (form === 'fir') {
      tube(W, V(0, -.3, 0), V(0, h * .97, 0), r * .085, .015, Bd, 6); const n = Math.round(o.n * (few ? .62 : 1)), m = few ? 5 : o.m;
      for (let i = 0; i < n; i++) { const f = i / (n - 1), y = h * (o.lo + (.985 - o.lo) * Math.pow(f, .92)), q = r * (.05 + .98 * Math.pow(1 - f, .86)) * (.86 + R() * .24), a0 = R() * 6.28; for (let k = 0; k < m; k++) { const a = a0 + (k + (R() - .5) * .5) / m * 6.28319, l = q * (.74 + R() * .46), w = Math.max(l * (few ? 1.05 : o.w), .26), c = Math.cos(a), s = Math.sin(a), dr = o.droop * l * (1 - f * .35) * (.7 + R() * .55), p = (t, g, y1) => V(c * l * t - s * w * g, y + jy + y1, s * l * t + c * w * g), jy = (R() - .5) * h / n * 1.5, nn = V(c * .9, .62, s * .9).normalize(), n2 = V(c * .75, .95, s * .75).normalize(), lo = mix(.03 + f * .1), md = mix(.3 + f * .2 + R() * .1), hi = mix(.55 + f * .25 + R() * .3), y0 = l * .3, ym = -dr * .3, y1 = -dr * .92; L.quad(p(0, -.45, y0), p(0, .45, y0), p(.55, 1, ym), p(.55, -1, ym), n2, [lo, lo, md, md], [[0, .1], [0, .9], [.55, 1], [.55, 0]]); L.quad(p(.55, -1, ym), p(.55, 1, ym), p(1.04, .8, y1), p(1.04, -.8, y1), nn, [md, md, hi, hi], [[.55, 0], [.55, 1], [1, .9], [1, .1]]); } }
      const c = mix(.95); for (const a of [0, 1.57]) L.quad(V(-Math.cos(a) * r * .1, h * .9, -Math.sin(a) * r * .1), V(Math.cos(a) * r * .1, h * .9, Math.sin(a) * r * .1), V(Math.cos(a) * .02, h, Math.sin(a) * .02), V(-Math.cos(a) * .02, h, -Math.sin(a) * .02), V(0, 1, 0), [c], [[.4, .3], [.4, .7], [1, .55], [1, .45]]);
    } else if (form === 'pads') { // layered pads of needles on bare branches
      const bend = y => V(Math.sin(y * 2.4 + v) * o.lean * r, y * h, Math.sin(y * 3.1 + v * 2) * o.lean * r * .6); for (let i = 0; i < 6; i++) tube(W, bend(i / 6).setY(i ? i / 6 * h : -.3), bend((i + 1) / 6 * .98), r * .08 * (1 - i / 7), r * .08 * (1 - (i + 1) / 7), i < 2 ? Bd : Bk, 6);
      for (let i = 0; i < o.n; i++) { const f = i / (o.n - 1), y = o.lo + (.95 - o.lo) * f, a = i * 2.4 + v, q = i === o.n - 1 ? 0 : r * o.wide * (.42 + .3 * R()) * (1 - f * .45), c = bend(y), p = V(c.x + Math.cos(a) * q, y * h + .02 * h, c.z + Math.sin(a) * q), w = r * (.52 + R() * .2) * (1 - f * .22); if (q) tube(W, bend(y - .05), p, r * .028, r * .012, Bd, 4); for (let k = 0, m = few ? 4 : 9; k < m; k++) { const b = k / m * 6.28 + R(), d = V(Math.cos(b), 0, Math.sin(b)), g = p.clone().addScaledVector(d, w * .42 * (k ? 1 : 0)), z = w * (.62 + R() * .2) * (few ? 1.35 : 1), x = V(-d.z, 0, d.x).multiplyScalar(z), up = V(d.x * .35, .5, d.z * .35).multiplyScalar(z * .72), nn = V(d.x * .55, .85, d.z * .55).normalize(), lo = mix(.1 + f * .15), hi = mix(.6 + f * .3 + R() * .12); L.quad(g.clone().sub(x).sub(up), g.clone().add(x).sub(up), g.clone().add(x).add(up), g.clone().sub(x).add(up), nn, [lo, lo, hi, hi]); } }
    } else if (form === 'leafy') {
      const top = h * (o.lo + .2), lean = V((R() - .5) * .3 * r, 0, (R() - .5) * .3 * r), fork = V(lean.x, top, lean.z), mid = (o.lo + 1) / 2 * h, hy = (1 - o.lo) / 2 * h, cen = V(lean.x, mid, lean.z); tube(W, V(0, -.3, 0), fork, r * .085, r * .055, Bk, 7); const lobe = [];
      for (let i = 0; i < o.lobes; i++) { const a = i / o.lobes * 6.283 + R() * .8, u = i % 2 ? .32 : -.22 + R() * .2, q = r * (o.cone ? .4 * (1 - (u + .3) * .6) : .46), p = i === 0 ? V(cen.x, mid + hy * .42, cen.z) : V(cen.x + Math.cos(a) * q, mid + u * hy, cen.z + Math.sin(a) * q); lobe.push([p, r * (.5 + R() * .12) * (o.thin || 1), hy * (.46 + R() * .1)]); tube(W, fork, p, r * .04, r * .012, Bk, 5); }
      for (let i = 0, n = Math.round(o.n * e); i < n; i++) { const [p, rr, ry] = lobe[i % lobe.length], y = 1 - 2 * ((i + .5) / n * .93 + R() * .05), a = i * 2.39996 + R() * .4, q = Math.sqrt(Math.max(0, 1 - y * y)), d = V(Math.cos(a) * q, y, Math.sin(a) * q), k = .8 + R() * .24, g = V(p.x + d.x * rr * k, p.y + d.y * ry * k, p.z + d.z * rr * k), out = g.clone().sub(cen); out.y *= r / hy; const nn = out.clone().normalize().lerp(d, .35).normalize(), z = r * o.size * (.85 + R() * .4) * (few ? 1.35 : 1), f = d.clone().add(V(R() - .5, R() - .5, R() - .5).multiplyScalar(1.1)).normalize(), t = R() * 6.28, x = (Math.abs(f.y) > .95 ? V(1, 0, 0) : V(0, 1, 0)).cross(f).normalize(), y1 = f.clone().cross(x), X = x.clone().multiplyScalar(Math.cos(t)).addScaledVector(y1, Math.sin(t)).multiplyScalar(z), Y = o.hang ? V(0, z * 1.35, 0) : y1.clone().multiplyScalar(Math.cos(t)).addScaledVector(x, -Math.sin(t)).multiplyScalar(z), hang = o.hang ? V(0, -z * .6, 0) : V(0, 0, 0), b = q => { const w = q.clone().sub(cen); return mix(cl(.4 + w.y / hy * .42 + (R() - .5) * .2 + .06 * w.length() / r, .02, 1)); }, co = [g.clone().sub(X).sub(Y).add(hang), g.clone().add(X).sub(Y).add(hang), g.clone().add(X).add(Y).add(hang), g.clone().sub(X).add(Y).add(hang)]; L.quad(...co, nn, co.map(b)); }
      if (o.fruit) for (let i = 0; i < 26; i++) { const a = R() * 6.28, y = R() * 1.5 - .75, q = Math.sqrt(1 - y * y) * .95, p = V(cen.x + Math.cos(a) * q * r, mid + y * hy * .95, cen.z + Math.sin(a) * q * r), k = .075, c = C(o.fruit); for (const w of [0, 1.57]) W.quad(V(p.x - Math.cos(w) * k, p.y - k, p.z - Math.sin(w) * k), V(p.x + Math.cos(w) * k, p.y - k, p.z + Math.sin(w) * k), V(p.x + Math.cos(w) * k, p.y + k, p.z + Math.sin(w) * k), V(p.x - Math.cos(w) * k, p.y + k, p.z - Math.sin(w) * k), V(Math.cos(a), .4, Math.sin(a)), [c]); }
    } else if (form === 'cane') {
      for (let i = 0, n = few ? 4 : 7; i < n; i++) { const a = i * 2.4 + v, q = .2 + R() * .6, x = Math.cos(a) * q * r, z = Math.sin(a) * q * r, t = h * (.78 + R() * .2), l = V((R() - .5) * 1.2, 0, (R() - .5) * 1.2), at = f => V(x + l.x * f * f, t * f - .2, z + l.z * f * f); for (let k = 0; k < 4; k++) tube(W, at(k / 4), at((k + 1) / 4), .05, .045 - k * .006, k % 2 ? Bk : C(bark).multiplyScalar(.85), 5); for (let k = 0, m = Math.round(o.n * e / n * 2); k < m; k++) { const f = o.lo + (1.02 - o.lo) * (k + R()) / m, p = at(f), b = R() * 6.28, w = r * (.5 + R() * .3) * (1.1 - f * .4), d = V(Math.cos(b), 0, Math.sin(b)), g = p.addScaledVector(d, w * .5), X = d.clone().multiplyScalar(w), Y = V(0, w * 1.15, 0), nn = V(d.x * .5, .8, d.z * .5).normalize(), lo = mix(.15 + f * .2), hi = mix(.55 + f * .35); L.quad(g.clone().sub(X).sub(Y), g.clone().add(X).sub(Y), g.clone().add(X).add(Y), g.clone().sub(X).add(Y), nn, [lo, lo, hi, hi]); } }
    } else { tube(W, V(0, -.3, 0), V(.1, h, .05), r * .3, .03, Bk, 7); for (let i = 0; i < 7; i++) { const y = h * (.35 + i * .085), a = i * 2.4; tube(W, V(.03, y, 0), V(Math.cos(a) * r * (1.7 - i * .15), y + h * .09, Math.sin(a) * r * (1.7 - i * .15)), r * .09, .012, Bk, 4); } }
    return store[key] = [W.done(r, h), L.p.length ? L.done(r, h) : null];
  }
  const wood = new T.MeshLambertMaterial({ vertexColors: true });
  function trees(H, W) {
    const o = new T.Object3D(), t0 = C(0), R = Phys.rng(H.seed * 5 + 1), sets = {};
    for (const t of H.trees) { const few = H.off(t.x, t.z) > (H.disc ? 34 : 52), v = (t.x * 13 + t.z * 7 | 0) & 1; (sets[t.kind + '|' + v + '|' + (few ? 1 : 0)] ??= []).push(t); }
    for (const k in sets) { const [kind, v, few] = k.split('|'), [trunk, crown] = shape(kind, +v, !!+few), list = sets[k], turn = list.map(() => R() * 6.28); for (const [g, m, tint] of [[trunk, wood, 0], [crown, crown && leaves(KIND[kind][3]), 1]]) { if (!g) continue; const q = new T.InstancedMesh(g, m, list.length); list.forEach((t, i) => { o.position.set(t.x, t.y, -t.z); o.rotation.set(0, turn[i], 0); o.scale.set(t.r, t.h, t.r); o.updateMatrix(); q.setMatrixAt(i, o.matrix); const l = .84 + ((t.x * 3.7 + t.z * 1.3) % 1 + 1) % 1 * .3; q.setColorAt(i, tint ? t0.setRGB(l * (1 + (l - 1) * .5), l, l * .96) : t0.setScalar(1)); }); q.castShadow = true; q.receiveShadow = true; q.frustumCulled = false; q.userData.keep = true; W.add(q); } }
  }

  // ---------- the wooded hills round a course ----------
  function forest(list, air, tints = ['#31553f', '#3d6146', '#2a4a3a', '#6e7f3c']) { // list: [x, y, z, height]
    const g = new T.BufferGeometry(), p = [], u = [], n = []; for (const a of [0, 1.05, 2.1]) { const c = Math.cos(a) * .24, s = Math.sin(a) * .24, h = a > 1.5 ? .5 : 0; for (const [i, j] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { p.push(c * i, j, s * i); u.push(h + (i + 1) / 4, j); n.push(.3 * c * i, .9, .3 * s * i); } } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    const m = new T.MeshLambertMaterial({ map: ART().far, alphaTest: .4, side: T.DoubleSide }); hazy(m, air); const old = m.onBeforeCompile; m.onBeforeCompile = s => { old(s); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec4 tx = texture2D(map, vUv); float lod = max(0., log2(max(length(dFdx(vUv)), length(dFdy(vUv))) * 256.)); diffuseColor *= vec4(tx.rgb / max(tx.a, .02), min(1., tx.a * (1. + lod * .4)));').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 geometryNormal = normal; float faceDirection = 1.;'); };
    const q = new T.InstancedMesh(g, m, list.length), o = new T.Object3D(), c = C(0), R = Phys.rng(list.length + 7); list.forEach(([x, y, z, h], i) => { o.position.set(x, y - .4, z); o.rotation.y = R() * 6; o.scale.set(h * (.85 + R() * .3), h, h * (.85 + R() * .3)); o.updateMatrix(); q.setMatrixAt(i, o.matrix); q.setColorAt(i, c.set(tints[R() < .8 ? i % 3 : 3 % tints.length]).multiplyScalar(1.2 + R() * .5)); }); q.frustumCulled = false; return q;
  }
  // Rolling hills outside an inland course: they meet its edge exactly and rise from there
  function hills(H, air) {
    const L = H.len, side = H.lake ? H.lake[0][0] === 'R' ? 1 : -1 : 0, steps = [0, 14, 32, 56, 90, 135, 190, 260, 350, 460, 600, 780], xs = [...steps.map(s => -122 - s).reverse(), -80, -40, 0, 40, 80, ...steps.map(s => 122 + s)], zs = [...steps.map(s => -46 - s).reverse()]; for (let z = -46 + 30; z < L + 90; z += 30) zs.push(z); zs.push(...steps.map(s => L + 95 + s)); const top = H.crest ?? (H.jp ? 40 : 84), rim = (H.rim ?? 13) - .4;
    const at = (x, z) => { const d = Math.hypot(Math.max(0, Math.abs(x) - 122), Math.max(0, -46 - z, z - L - 95)), y = rim + sm(0, 420, d) * top * (.25 + 1.1 * fbm(x * .006 + H.seed, z * .006)) + (H.links ? 5 : 7) * sm(0, 40, d) * (fbm(x * .02, z * .02 + H.seed) - .35), wet = Math.max(side ? sm(80, 128, x * side) : 0, H.end ? sm(L + 70, L + 94, z) : 0); return y * (1 - wet) - 22 * wet; }, inside = (x, z) => Math.abs(x) < 121 && z > -45 && z < L + 94;
    const pos = [], col = [], idx = [], n = xs.length, base = C(tone(H.links ? '#8b9a52' : H.coast ? '#7f8f4c' : H.jp ? '#4b7a45' : '#46763f', .8)), dry = C(tone(H.links ? '#b3a75c' : H.coast ? '#b8a660' : '#8b8a55', .85)); zs.forEach(z => xs.forEach(x => { const c = base.clone().lerp(dry, sm(.45, .8, fbm(x * .013 + 3, z * .013)) * .6); pos.push(x, at(x, z), -z); col.push(c.r, c.g, c.b); }));
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < n - 1; i++) { if (inside((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2)) continue; const a = j * n + i, b = a + n; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const G = new T.Group(), m = new T.Mesh(mesh(pos, col, idx), hazy(new T.MeshLambertMaterial({ vertexColors: true }), air)), R = Phys.rng(H.seed * 13 + 1), list = []; G.add(m);
    for (let i = 0; i < 5200 && list.length < (H.links ? 0 : H.coast ? 700 : 1500); i++) { const k = 1 + R() * R() * 480, w = R(), x = w < .72 ? (R() < .5 ? -1 : 1) * (122 + k) : (R() - .5) * 500, z = w < .72 ? -60 + R() * (L + 420) : L + 98 + k; if (side && x * side > 78 || H.end && z > L + 60 || fbm(x * .011 + 9, z * .011) < .34) continue; list.push([x, at(x, z), -z, 8 + R() * 10]); }
    if (list.length) G.add(forest(list, air, H.jp ? ['#2f5540', '#3a6145', '#4b6b3f', '#8d7a4a'] : undefined)); return G;
  }
  // What the ground shader needs to know about the green: a map (slope across and along, metres inside the edge), where the hole is cut, and the slope grid
  const GREEN = {
    gMap: { value: null }, gBox: { value: new T.Vector4(0, 0, 1, 0) }, gCol: { value: C('#ffffff') }, cup: { value: new T.Vector3(0, 0, 0) },
    eyeAt: { value: new T.Vector3() }, // three.js does not give the camera's place to this kind of material
    grid: { value: new T.Vector4(0, 0, 0, 1) }, gridC: { value: new T.Vector4(0, 0, 0, 0) }, // from x, z, direction; height of the ball, strength, length, time
  };
  // Grass blades on top of the painted ground, close by. On the green: short, even turf mown in two directions, and the grid
  function blades(m, trim) { // trim: leave out what lies on the green, which has a patch of its own
    m.onBeforeCompile = s => {
      s.uniforms.blade = { value: ART().grass }; Object.assign(s.uniforms, GREEN, { trim: { value: trim ? 1 : 0 } });
      s.vertexShader = 'varying vec3 vG;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvG = transformed;');
      s.fragmentShader = `uniform sampler2D blade, gMap; uniform float trim; uniform vec4 gBox, grid, gridC; uniform vec3 gCol, cup, eyeAt; varying vec3 vG;
        vec4 onGreen(vec2 P) { vec2 q = (P - gBox.xy) / gBox.z * .5 + .5, e = step(vec2(0.), q) * step(q, vec2(1.)); return mix(vec4(0., 0., -9., 0.), texture2D(gMap, clamp(q, 0., 1.)), e.x * e.y * gBox.w); }
        float hash(vec2 p) { return fract(sin(dot(p, vec2(12.7, 78.2))) * 4375.5); }
        // a bead that runs downhill along one line of one square: at = place along and distance from the line, s = fall
        float bead(vec2 at, float s, float seed, float w) { float ph = fract(seed + s * 20. * gridC.w), r = max(.04, w) * smoothstep(0., .14, ph) * smoothstep(1., .86, ph) * smoothstep(.003, .012, abs(s)); return r > 0. ? 1. - smoothstep(r * .7, r + w * .6, length(vec2(at.x - ph, at.y))) : 0.; }\n` + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        vec2 gP = vec2(vG.x, -vG.z); if (distance(gP, cup.xy) < cup.z) discard;
        vec4 gm = onGreen(gP); if (trim > .5 && gm.b > .12) discard; {
          float dd = distance(vG, eyeAt), g = smoothstep(.0, .05, diffuseColor.g - diffuseColor.r), n = texture2D(blade, vG.xz * .85).r - .5, f = texture2D(blade, vG.xz * .06 + .3).r - .5, w = texture2D(blade, vG.zx * .011).r - .5, aa = max(fwidth(gm.b), .02);
          float on = smoothstep(-aa, aa, gm.b), collar = smoothstep(-aa, aa, gm.b + 1.05) - on;
          vec3 rough = diffuseColor.rgb * (1. + g * (n * 1.5 * exp(-dd * .06) + f * .5 * exp(-dd * .012) + w * .55));
          rough = mix(rough, gCol * .8 * (1. + n * 1.1 * exp(-dd * .07) + w * .3), collar * .8);
          vec2 A = vec2(.829, .559), B = vec2(-.559, .829), V = normalize(gP - vec2(eyeAt.x, -eyeAt.z)); // the bands look light or dark by whether they were mown away from you
          vec2 k = vec2(dot(gP, A), dot(gP, B)) * 3.14159 / 1.25, fw = fwidth(k), sq = smoothstep(-.12 - fw, .12 + fw, sin(k)) * 2. - 1.;
          float mow = (sq.x * dot(V, B) + sq.y * dot(V, A) * .8) * exp(-dd * .012), fine = (texture2D(blade, vG.xz * 2.9).r - .5) * exp(-dd * .12) * .8 + n * .3 * exp(-dd * .05);
          vec3 turf = gCol * (1. + mow * .085 + fine + w * .22 + f * .06) * (1. - .2 * exp(-max(gm.b, 0.) * 9.));
          diffuseColor.rgb = mix(rough, turf, on);
        }`).replace('#include <fog_fragment>', `#include <fog_fragment>
        if (gridC.y > .003) {
          vec2 q = gP - grid.xy, D = grid.zw, R = vec2(grid.w, -grid.z), uv = vec2(dot(q, D), dot(q, R) + .5); float seg = length(vec2(uv.x - clamp(uv.x, 0., gridC.z), uv.y - .5));
          vec2 fw = fwidth(uv); float k = gridC.y * smoothstep(-.05, .08, gm.b) * (1. - smoothstep(3., 6.5, seg)), px = max(fw.x, fw.y);
          if (k > .003) {
            vec2 near = abs(fract(uv - .5) - .5), wide = max(vec2(.007), fw * .5), l = (1. - smoothstep(wide, wide + fw, near)) * (1. - smoothstep(vec2(.22), vec2(.55), fw));
            float up = clamp((vG.y - gridC.x) / .32, -1., 1.); vec3 tint = up > 0. ? mix(vec3(1.), vec3(1., .36, .1), pow(up, .7)) : mix(vec3(1.), vec3(.12, .5, 1.), pow(-up, .7));
            gl_FragColor.rgb = mix(gl_FragColor.rgb, tint, max(l.x, l.y) * k * (.62 - .3 * smoothstep(.02, .14, px)));
            vec2 a = vec2(floor(uv.x), floor(uv.y + .5)), b = vec2(floor(uv.x + .5), floor(uv.y)); // the nearest line along the putt and the nearest across it
            float sa = -dot(onGreen(grid.xy + D * (a.x + .5) + R * (a.y - .5)).rg, D), sb = -dot(onGreen(grid.xy + D * b.x + R * b.y).rg, R);
            float dots = max(bead(vec2(uv.x - a.x, uv.y - a.y), sa, hash(a), px), bead(vec2(uv.y - b.y, uv.x - b.x), sb, hash(b + 31.), px));
            gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1., .96, .45), dots * k * (1. - smoothstep(.05, .16, px)));
          }
        }`);
    }; return m;
  }
  return { GREEN, tone, noise, fbm, dome, range, peak, hazy, forest, hills, trees, blades, time, sway, KIND, shape, leaves, ART };
})();
