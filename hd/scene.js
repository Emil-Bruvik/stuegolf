// HD version: the same course as scene.js builds, in better light. See hd/material.js for the surfaces and hd/post.js for what is done to the finished picture.
{
  const T = THREE, U = HD.U, V = v => ({ value: v });

  // ---------- leaves: soft edges, light shining through, no two clumps alike ----------
  for (const k of ['bough', 'leaf', 'tuft', 'bloom', 'cane', 'frond']) {
    const m = Nature.leaves(k).is('HD_SSS', '1.'); m.defines.HD_THIN = 1; m.roughness = k === 'frond' ? .5 : .68; m.blending = T.NoBlending; m.alphaToCoverage = true;
    m.tweaks.push(s => { s.fragmentShader = 'uniform float hdMS;\n' + s.fragmentShader.replace('#include <alphatest_fragment>', 'diffuseColor.a = clamp((diffuseColor.a - .42) / max(fwidth(diffuseColor.a), 1e-4) + .5, 0., 1.); if (diffuseColor.a < mix(.5, .04, hdMS)) discard;').replace('#include <lights_physical_fragment>', '{ vec3 q = cameraPosition + (vec4(-vViewPosition, 0.) * viewMatrix).xyz; float a = hd_n3(q * 7.), b = hd_n3(q * 7. + 40.), c = hd_n3(q * 1.3); normal = normalize(normal + vec3(a - .5, b - .5, 0.) * .75); roughnessFactor *= .8 + .35 * b; diffuseColor.rgb *= .78 + .34 * c + .14 * a; }\n#include <lights_physical_fragment>'); });
  }
  Nature.wood.defines.HD_SURF = 2;

  // ---------- the ground ----------
  const blades = Nature.blades; Nature.blades = (m, trim) => {
    blades(m, trim); m.is('HD_SSS', 'hdG'); const N = HD.maps(SceneHD.r);
    m.tweaks.push(s => {
      Object.assign(s.uniforms, { nGrass: V(N.grass), nSand: V(N.sand), nStone: V(N.stone) });
      s.fragmentShader = 'uniform sampler2D nGrass, nSand, nStone;\n' + s.fragmentShader.replace('(n * 1.5 * exp(', '(n * mix(1.4, .3, smoothstep(.25, .38, diffuseColor.g)) * exp(').replace('mix(gl_FragColor.rgb, tint,', 'mix(gl_FragColor.rgb, tint * 2.6,').replace('vec3(1., .96, .45), dots', 'vec3(3., 2.6, .6), dots').replace('vec2 gP = vec2(vG.x, -vG.z);', 'vec3 hdB = diffuseColor.rgb; float hdG = 0.; vec2 gP = vec2(vG.x, -vG.z);').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float d = length(vViewPosition), g = smoothstep(0., .05, hdB.g - hdB.r), sand = (1. - g) * smoothstep(.3, .5, hdB.r), st = (1. - g) * (1. - sand), on = smoothstep(-.05, .1, gm.b), fair = g * (1. - on) * smoothstep(.27, .4, hdB.g), near = exp(-d * .045), mid = exp(-d * .011);
  vec4 a = mix(texture2D(nGrass, gP * .9), texture2D(nGrass, gP * 2.6), max(fair, on)), b = texture2D(nGrass, gP * .21 + .4), c = texture2D(nSand, gP * .42), e = texture2D(nSand, gP.yx * .13), f = texture2D(nStone, gP * .45);
  float cut = max(fair, on); vec2 fine = vec2(hd_n(gP * 47.) - .5, hd_n(gP * 47. + 31.) - .5) + vec2(hd_n(gP * 120.) - .5, hd_n(gP * 120. + 9.) - .5) * .8; vec2 n = ((a.rg - .5) * near * mix(1.5, .1, cut) + (b.rg - .5) * mid * (1. - cut) + vec2(hd_n(gP * 1.3) - .5, hd_n(gP * 1.3 + 17.) - .5) * .16 * cut * mid + fine * cut * .17 * exp(-d * .16)) * g + ((c.rg - .5) * near * 1.2 + (e.rg - .5) * mid * .7) * sand + (f.rg - .5) * near * 1.9 * st;
  normal = normalize(normal + (viewMatrix * vec4(n.x * 2., 0., -n.y * 2., 0.)).xyz);
  float big = hd_f(gP * .045), small = hd_f(gP * .35 + 9.); vec3 dry = mix(vec3(.88, .96, .82), vec3(1.2, 1.08, .92), smoothstep(.25, .7, big));
  diffuseColor.rgb *= mix(vec3(1.), vec3(1.05, 1., .84), g); diffuseColor.rgb *= mix(vec3(1.), dry * (.86 + .3 * small), g * mix(1., .55, max(fair, on))); diffuseColor.rgb *= mix(1., .5 + .78 * a.a, near * g * mix(1., .16, cut)) * (1. + (fine.x + fine.y) * .16 * cut * g * exp(-d * .16)); diffuseColor.rgb *= mix(1., .8 + .3 * c.a, near * sand) * mix(1., .62 + .5 * f.a, near * st); diffuseColor.rgb *= 1. - sand * (.24 + .1 * small);
  roughnessFactor = mix(mix(.93, .74, a.a * near), .7, on) * g + mix(.96, c.b, near) * sand + mix(.9, f.b, near) * st; roughnessFactor = mix(roughnessFactor, .24 + .3 * small, hdWet * .75); hdG = g * .3; }`);
    }); return m;
  };

  // ---------- sky: bright enough to light everything under it, with finer clouds ----------
  const dome = Nature.dome; Nature.dome = r => {
    const m = dome(r), M = m.material, sub = (a, b) => { if (!M.fragmentShader.includes(a)) throw new Error('HD: the sky has changed'); M.fragmentShader = M.fragmentShader.replace(a, b); };
    m.U.ground = V(new T.Color('#3c4a24')); M.fragmentShader = '#include <common>\nuniform vec3 ground;\n' + M.fragmentShader;
    sub('+ 3. * smoothstep(.99935, .9997, q)', `
#ifndef ENV
      + 1.6 * pow(q, 420.) + 60. * smoothstep(.99984, .99993, q)
#endif
`);
    sub('float f = smoothstep(.17, .52, t.r)', 'float er = hd_n3(e * 34. + turn * 200.) * .5 + hd_n3(e * 83.) * .3 + hd_n3(e * 190.) * .2; t.r -= (er - .3) * .36 * smoothstep(.02, .14, t.r) * (1. - smoothstep(.4, .95, t.r)); t.g = clamp(t.g + (er - .5) * .32, 0., 1.); float f = smoothstep(.13, .44, t.r)');
    sub('gl_FragColor = vec4(k, 1.);', `k += (1. - space) * glow * sunny * f * (1. - f) * 4. * (.25 * pow(q, 3.) + 2.2 * pow(q, 24.)) * light;
#ifdef ENV
      k = mix(k, ground * light, smoothstep(.02, -.12, e.y));
#endif
#ifdef ENV
      k = mix(k, vec3(dot(k, vec3(.3, .55, .15))), .45) * .56 * mix(1., .3, space);
#endif
      k = mix(vec3(dot(k, vec3(.3, .55, .15))), k, 1.18); gl_FragColor = vec4(max(k, 0.) * 1.12, 1.);`);
    return m;
  };

  // ---------- water: a mirror picture of the course where there is one, otherwise the sky, bent by small waves ----------
  const WATER = `
uniform sampler2D waves, mirror, bed, land; uniform mat4 mirrorM; uniform vec4 plane, lot; uniform vec3 sunD, sunC, sA, sB, sC, sH; uniform float rain;
vec3 hdSky(vec3 e) { float y = max(e.y, 0.); vec3 k = mix(sC, sB, smoothstep(0., .22, y)); k = mix(k, sA, smoothstep(.14, .75, y)); return mix(sH, k, smoothstep(-.01, .09, y)) * 1.1; }
vec3 hdWave(vec3 w, float d, float amp) { vec2 p = w.xz, a = texture2D(waves, p * .031 + vec2(.006, .004) * t).rg - .5, b = texture2D(waves, p.yx * .083 + vec2(-.011, .013) * t).rg - .5, c = texture2D(waves, p * .27 + vec2(.03, -.022) * t).rg - .5; vec2 n = (a * .5 + b * .42) * exp(-d * .0025) + c * .3 * exp(-d * .02);
  if (rain > .02) { vec2 q = p * 1.6, i = floor(q), f = fract(q) - .5; float k = hd_h(i), ph = fract(t * 1.4 + k * 7.), l = length(f - (vec2(hd_h(i + 3.), hd_h(i + 9.)) - .5) * .5); n += normalize(f + 1e-4) * sin((l - ph * .4) * 60.) * smoothstep(.06, .0, abs(l - ph * .4)) * (1. - ph) * .5 * rain * exp(-d * .05); }
  return normalize(vec3(n.x * amp, 1., n.y * amp)); }
// what the surface shows (rgb) and how much of it (a)
vec4 hdShine(vec3 w, vec3 n, vec3 v, float d) { vec3 r = reflect(-v, n); r.y = abs(r.y); vec3 c = hdSky(r); if (plane.w > 0.) { vec4 q = mirrorM * vec4(w, 1.); vec2 u = q.xy / q.w + n.xz * vec2(.16, .22) * (.35 + .65 * exp(-d * .012)); vec2 e = smoothstep(vec2(0.), vec2(.03), u) * smoothstep(vec2(1.), vec2(.97), u); c = mix(c, texture2D(mirror, clamp(u, .002, .998)).rgb, e.x * e.y * plane.w * (1. - smoothstep(.35, 1.1, abs(w.y - plane.y)))); }
  float f = .02 + .98 * pow(1. - max(dot(v, n), 0.), 5.), s = max(dot(r, sunD), 0.); c += sunC * (pow(s, 900.) * 26. + pow(s, 90.) * .55) * (.4 + .6 * exp(-d * .003)); return vec4(min(c, vec3(30.)), clamp(f, 0., 1.)); }
`;

  window.SceneHD = class SceneHD extends Scene3D {
    constructor(canvas) {
      super(canvas); const r = this.r; if (!r.capabilities.isWebGL2) throw new Error('The HD version needs WebGL 2');
      r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); this.post = new Post(r); this.pm = new T.PMREMGenerator(r);
      // the close-up shadow: everything that moves
      const n = this.nearL = new T.DirectionalLight('#000000', 1); n.castShadow = true; n.shadow.mapSize.set(1536, 1536); n.shadow.bias = -.0006; n.shadow.normalBias = .012; Object.assign(n.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 90 }); this.s.add(n, n.target); this.sunL.shadow.normalBias = .1;
      const draw = r.shadowMap.render, SM = r.shadowMap; SM.autoUpdate = false; SM.render = (lights, scene, cam) => {
        if (scene !== this.s || this.shaded || !this.world) return; this.shaded = true; const far = SM.needsUpdate, one = list => ({ visible: true, layers: this.s.layers, children: list }); if (!lights.length) return;
        if (far) { SM.needsUpdate = true; draw.call(SM, [this.sunL], one([this.world]), cam); } SM.needsUpdate = true; draw.call(SM, [this.nearL], one([this.man.g, this.cart.g, this.ball, this.disc, this.flag, this.basket, this.others]), cam);
      };
      for (const g of [this.dots, this.ring, this.marks]) g.layers.set(1); // drawn on top of the finished picture
      this.finish(); this.dust(); this.field(); this.menu();
    }
    menu() {
      const l = document.createElement('label'), s = document.createElement('select'); l.append('Graphics', s); s.id = 'hdq'; for (const [v, n] of [['auto', 'Automatic'], ['0', 'Highest'], ['1', 'High'], ['2', 'Medium'], ['3', 'Low']]) s.append(Object.assign(document.createElement('option'), { value: v, textContent: n })); s.value = store.get('hd') ?? 'auto'; s.onchange = () => { store.set('hd', s.value); store.set('hdauto', 0, sessionStorage); this.light = undefined; this.lighten(0); }; $('cart')?.closest('label').after(l);
    }

    // Skin, cloth, steel and paint
    finish() {
      const M = this.man, each = (g, f) => g.traverse(m => { if (m.isMesh && m.material instanceof HD.Surface) f(m.material, m); }), metal = (m, rough) => { m.metalness = 1; m.roughness = rough; m.color.multiplyScalar(1.15); };
      const seen = new Set(), once = f => m => { if (!seen.has(m)) { seen.add(m); f(m); } };
      each(M.club, once(m => { const c = m.color; m.is(); if (c.r > .3) metal(m, .24); else m.roughness = .3; })); each(M.g, once(m => { m.is(m === M.skin ? 'HD_SKIN' : null); m.roughness = m === M.skin ? .52 : m === M.leather || m === M.white ? .45 : .88; }));
      each(this.cart.g, once(m => { m.is(); const l = m.color.r + m.color.g + m.color.b; m.roughness = l > 1 ? .26 : l > .25 ? .5 : .72; })); each(this.basket, once(m => { m.is(); metal(m, .38); })); each(this.flag, once(m => { m.is(m === this.cloth.material ? 'HD_SSS' : null, '.7'); m.roughness = .7; if (m !== this.cloth.material) m.emissive.set('#4a4a46'); }));
      for (const g of [M.g, this.cart.g, this.flag, this.basket, this.disc]) g.traverse(m => { if (m.isMesh && m.material instanceof HD.Surface) m.castShadow = m.receiveShadow = true; }); this.cloth.material.emissive.set('#1c0402');
      const b = this.ball.material; b.is(); b.roughness = .22; b.emissive.set('#5d5f5c'); b.bumpMap = b.map; b.bumpScale = .004; this.ball.castShadow = true; this.discM.is?.(); if (this.discM.isMeshStandardMaterial) this.discM.roughness = .35; this.bits.visible = false; this.cart.shade.visible = false;
      this.sky.traverse(m => { if (m.material instanceof HD.Surface) { m.material.is(); m.material.roughness = .95; m.material.envMapIntensity = .8; } }); this.tracer.material.color.multiplyScalar(2.2);
    }

    backdrop() {
      SceneHD.r = this.r; super.backdrop(); const N = HD.maps(this.r), D = this.dome.U, black = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true; this.none = black;
      const W = this.wu = { waves: V(N.water), mirror: V(black), bed: V(black), land: V(black), mirrorM: V(new T.Matrix4()), plane: V(new T.Vector4()), lot: V(new T.Vector4(-124, -48, 248, 500)), sunD: V(new T.Vector3(0, 1, 0)), sunC: V(new T.Color()), sA: D.a, sB: D.b, sC: D.c, sH: D.haze, rain: V(0) }, vs = this.water.vertexShader;
      this.water = new T.ShaderMaterial({ fog: true, side: T.DoubleSide, vertexShader: vs, uniforms: { ...T.UniformsUtils.clone(this.water.uniforms), ...W }, fragmentShader: `#include <common>
#include <fog_pars_fragment>
uniform float t; uniform vec3 deep, sky; varying vec3 w;
${WATER}
void main() { vec3 e = cameraPosition - w; float d = length(e); vec3 v = e / d, n = hdWave(w, d, 1.15); vec2 P = vec2(w.x, -w.z), q = (P - lot.xy) / lot.zw, k = clamp(q, .002, .998); float away = length((q - k) * lot.zw);
  vec2 bent = k + n.xz * .9 / lot.zw; float ground = texture2D(land, bent).r, down = max(0., w.y - ground) + away * .2, way = down * (1. + .6 / max(v.y, .25)); vec3 clear = exp(-way * vec3(1.5, .62, .55));
  vec3 bot = texture2D(bed, bent).rgb * .55 * (.55 + .45 * sunD.y); float net = pow(1. - abs(texture2D(waves, P * .16 + t * .02).a * 1.6 - 1.), 6.); bot *= 1. + net * 1.4 * exp(-down * .8);
  vec3 c = mix(deep * (.55 + .12 * hd_f(P * .03 + t * .01)), bot, clear); vec4 s = hdShine(w, n, v, d); c = mix(c, s.rgb, s.a);
  float edge = smoothstep(.16 + .05 * sin(t * .8 + P.x), .02, w.y - texture2D(land, k).r) * step(away, .01) * smoothstep(.35, .7, hd_f(P * 2.2 + t * .15)); c = mix(c, vec3(.8) * (.3 + sunC), edge * .45); gl_FragColor = vec4(c, 1.);
#include <fog_fragment>
#include <encodings_fragment>
}` });
      const L = this.lagoon, old = 'c = mix(c, sky * .95, clamp(.03 + .46 * f + a * (.03 + .16 * f), 0., .8)); c += smoothstep(.6, .97, a) * (.04 + .12 * near) * sky * (.3 + .7 * sun);'; if (!L.fragmentShader.includes(old)) throw new Error('HD: the sea has changed');
      L.fragmentShader = L.fragmentShader.replace('varying vec3 w;', 'varying vec3 w;\n' + WATER).replace(old, 'vec3 N = hdWave(w, d, 1.25); vec4 S = hdShine(w, N, e / d, d); c = mix(c * (.86 + .5 * (N.x + N.z)), S.rgb, S.a); f = S.a;'); L.uniforms = { ...L.uniforms, ...W };
      this.sea.material = this.water;
      this.probe = new T.Scene(); const m = this.dome.material, env = new T.Mesh(this.dome.geometry, new T.ShaderMaterial({ uniforms: this.dome.U, vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, side: T.BackSide, depthWrite: false, defines: { ENV: 1 } })); env.frustumCulled = false; this.probe.add(env);
    }

    // ---------- particles ----------
    dust() {
      // specks in the sunlight, and drops that splash on the ground
      const seeds = n => { const p = new Float32Array(n * 3), id = new Float32Array(n); for (let i = 0; i < n; i++) { p[i * 3] = Math.random(); p[i * 3 + 1] = Math.random(); p[i * 3 + 2] = Math.random(); id[i] = Math.random(); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('id', new T.BufferAttribute(id, 1)); return g; };
      const W = this.wu, u = this.mu = { t: V(0), eye: V(new T.Vector3()), wind: V(new T.Vector2()), amt: V(0), px: V(1), sunD: W.sunD, sunC: W.sunC, land: W.land, lot: W.lot, near: V(new T.Vector4()) }, head = '#include <common>\nattribute float id; uniform float t, amt, px; uniform vec3 eye, sunD, sunC; uniform vec2 wind; uniform sampler2D land; uniform vec4 lot; varying float k;\n';
      const mote = this.motes = new T.Points(seeds(900), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: head + `void main() { vec3 p = position * vec3(26., 7., 26.); p.y = mod(p.y + sin(t * .3 + id * 40.) * .5 - t * .05 - eye.y, 7.) - 3. + eye.y; p.xz = mod(p.xz + wind * t * .35 + vec2(sin(t * .5 + id * 50.), cos(t * .4 + id * 70.)) * .6 - eye.xz, 26.) - 13. + eye.xz; vec4 m = viewMatrix * vec4(p, 1.); vec3 v = normalize(p - eye); float s = max(dot(v, sunD), 0.);
  k = (.05 + 1.1 * pow(s, 6.)) * amt * smoothstep(.5, 2., -m.z) * smoothstep(13., 8., -m.z) * (.4 + .6 * sin(t * 2. + id * 90.)); gl_Position = projectionMatrix * m; gl_PointSize = clamp(px * (9. + 14. * id) / -m.z, 1., 14. * px); }`, fragmentShader: 'uniform vec3 sunC; varying float k; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(sunC * max(k, 0.) * smoothstep(1., .1, d), 1.); }' }));
      const splash = this.splash = new T.Points(seeds(700), new T.ShaderMaterial({ uniforms: { ...u, amt: V(0) }, transparent: true, depthWrite: false, vertexShader: head + `void main() { float life = t * 2.6 + id * 10., n = floor(life); vec2 q = vec2(hd_h(vec2(id * 971., n)), hd_h(vec2(n, id * 571.))) * 30.; q = mod(q - eye.xz, 30.) - 15. + eye.xz; float y = texture2D(land, (vec2(q.x, -q.y) - lot.xy) / lot.zw).r; k = fract(life); vec4 m = viewMatrix * vec4(q.x, max(y, -5.) + .04 + .1 * k * (1. - k) * 4., q.y, 1.); gl_Position = id < amt ? projectionMatrix * m : vec4(9.); gl_PointSize = clamp(px * (16. + 60. * k) / -m.z, 1., 40. * px); }`, fragmentShader: 'varying float k; void main() { vec2 q = gl_PointCoord - .5; q.y *= 1.7; float d = length(q) * 2., r = smoothstep(.22, 0., abs(d - .25 - .6 * k)); gl_FragColor = vec4(.8, .86, .9, r * (1. - k) * .55); }' }));
      // turf, sand, water and leaves that fly up
      const n = this.fxN = 700, g = new T.BufferGeometry(), at = (k, s) => g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * s), s)); at('position', 3); at('tone', 4); at('size', 2); this.fxL = []; this.fxU = { px: V(1), light: V(new T.Color()) };
      const fx = this.fx = new T.Points(g, new T.ShaderMaterial({ uniforms: this.fxU, transparent: true, depthWrite: false, vertexShader: 'attribute vec4 tone; attribute vec2 size; uniform float px; varying vec4 c; varying float s; void main() { c = tone; s = size.y; vec4 m = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = min(px * size.x / -m.z, 420.); }', fragmentShader: 'uniform vec3 light; varying vec4 c; varying float s; void main() { vec2 q = gl_PointCoord - .5; float d = length(q) * 2., a = s > .5 ? smoothstep(1., 0., d) : smoothstep(1., .72, d); if (a * c.a < .004) discard; float lit = s > .5 ? 1. : .72 + .5 * (.3 - q.y - q.x * .4); gl_FragColor = vec4(c.rgb * light * lit, a * c.a); }' }));
      for (const m of [mote, splash, fx]) { m.frustumCulled = false; this.s.add(m); }
    }
    spray(kind, x, z, dir = 0, n = 30, high = 0, tree) {
      const H = this.hole, y = H.h(x, z), C = { turf: ['#3f6426', '#54391f', '#6c9a3e'], sand: H.jp ? ['#ebe7dc', '#cfc9b9', '#ffffff'] : ['#ecd59d', '#d9bb7a', '#f6e6bd'], water: ['#ffffff', '#d5ecf4', '#b5dae8'], leaves: tree && Nature.KIND[tree][2] }[kind], R = Math.random, s = Math.sin(dir), c = Math.cos(dir), L = this.fxL, tone = i => new T.Color(C[i % C.length]);
      const add = (p, v, o) => { if (L.length >= this.fxN) L.shift(); L.push({ p, v, t: 0, life: 1.4, size: .05, puff: 0, drag: .6, g: 9.8, a: 1, y: kind === 'water' ? Math.max(y, -5.2) - .1 : y, ...o }); }, up = kind === 'water' ? 5.2 : kind === 'sand' ? 3.1 : 2.6, on = kind === 'water' ? 0 : kind === 'sand' ? 3 : 3.6, y0 = (high || y) + .04;
      for (let i = 0; i < (kind === 'leaves' ? 46 : n * 4); i++) { const a = R() * 6.283, q = R(), f = on * (.3 + R()); kind === 'leaves' ? add([x + (R() - .5) * 1.4, y0 + (R() - .5) * 1.2, z + (R() - .5) * 1.4], [(R() - .5) * 2.4 + s * 1.5, R() * 1.4, (R() - .5) * 2.4 + c * 1.5], { c: tone(i), size: .07 + R() * .06, drag: 2.6, g: 3.2, life: 4, sway: 1 + R() }) : add([x + Math.cos(a) * .07, y0, z + Math.sin(a) * .07], [Math.cos(a) * q * 1.5 + s * f, up * (.2 + R() * .95), Math.sin(a) * q * 1.5 + c * f], { c: tone(i), size: kind === 'turf' ? .025 + R() * R() * .1 : .018 + R() * .035, a: kind === 'water' ? .75 : 1 }); }
      if (kind !== 'leaves') for (let i = 0; i < 16; i++) { const a = R() * 6.283, f = on * R() * .6; add([x, y0, z], [Math.cos(a) * .7 + s * f, up * (.1 + R() * .32), Math.sin(a) * .7 + c * f], { c: tone(i), size: .4 + R() * .5, puff: 1, drag: 2.6, g: kind === 'water' ? 3 : .5, life: .7 + R() * 1.1, a: kind === 'turf' ? .05 : .2 }); } // fine dust or spray
    }
    fly(dt) {
      const L = this.fxL = this.fxL.filter(q => { q.t += dt; const k = Math.exp(-q.drag * dt); q.v[1] -= q.g * dt; for (let i = 0; i < 3; i++) { q.v[i] *= k; q.p[i] += q.v[i] * dt; } if (q.sway) { q.p[0] += Math.sin(q.t * 5 + q.sway * 20) * .5 * dt; q.p[2] += Math.cos(q.t * 4 + q.sway * 30) * .5 * dt; } return q.t < q.life && (q.puff || q.p[1] > q.y); }), A = this.fx.geometry.attributes; this.fx.visible = L.length > 0; if (!L.length) return;
      L.forEach((q, i) => { const o = 1 - q.t / q.life; A.position.setXYZ(i, q.p[0], q.p[1], -q.p[2]); A.tone.setXYZW(i, q.c.r, q.c.g, q.c.b, q.a * (q.puff ? o * Math.min(1, q.t * 12) : Math.min(1, o * 5))); A.size.setXY(i, q.size * (q.puff ? 1 + q.t * 2.6 : 1) * this.scale, q.puff); }); this.fx.geometry.setDrawRange(0, L.length); for (const k in A) A[k].needsUpdate = true;
    }

    // ---------- real blades of grass in the rough round the camera ----------
    field() {
      const pos = [], tip = [], idx = [], G = new T.InstancedBufferGeometry(), R = Phys.rng(77), N = 42000; for (let b = 0; b < 4; b++) { const a = b * 1.7 + .3, x = Math.cos(a), z = Math.sin(a), o = [Math.cos(b * 2.4) * .06, Math.sin(b * 2.4) * .06], n = pos.length / 3; for (const [k, w] of [[0, .011], [.55, .008], [1, 0]]) for (const e of w ? [-1, 1] : [0]) { pos.push(o[0] + x * w * e, k, o[1] + z * w * e); tip.push(-z * (b % 2 ? 1 : -1), x * (b % 2 ? 1 : -1)); } idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4); }
      G.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G.setAttribute('lean', new T.Float32BufferAttribute(tip, 2)); G.setIndex(idx); const s = new Float32Array(N * 4); for (let i = 0; i < s.length; i++) s[i] = R(); G.setAttribute('seed', new T.InstancedBufferAttribute(s, 4)); G.instanceCount = N; this.fieldN = N;
      const W = this.wu, u = this.gu = { spot: V(new T.Vector4()), eyeAt: Nature.GREEN.eyeAt, land: W.land, lot: W.lot, bed: W.bed, lane: Nature.CLEAR, blow: V(new T.Vector2()), hdT: U.hdT }, m = new T.MeshLambertMaterial({ side: T.DoubleSide }); m.is('HD_SSS', '.85'); m.defines.HD_THIN = 1; m.roughness = .6;
      m.tweaks.push(q => { Object.assign(q.uniforms, u); q.vertexShader = 'attribute vec2 lean; attribute vec4 seed; uniform vec4 spot, lot, lane; uniform vec3 eyeAt; uniform sampler2D land, bed; uniform vec2 blow; uniform float hdT; varying vec3 vTone; varying float vUp;\n' + q.vertexShader.replace('#include <beginnormal_vertex>', `
  vec2 at = mod(seed.xy * 34. - spot.xy, 34.) - 17. + spot.xy; float far = length(at - spot.xy), turn = seed.z * 6.283, cs = cos(turn), sn = sin(turn); mat2 rot = mat2(cs, sn, -sn, cs); vec2 uvL = (vec2(at.x, -at.y) - lot.xy) / lot.zw; vec4 lay = texture2D(land, uvL);
  float patchy = hd_f(at * .35), tall = lay.g * (.085 + .1 * seed.w) * (.55 + patchy) * smoothstep(17., 11., far); vec2 l = lane.zw - lane.xy, p0 = at - lane.xy; float off = distance(p0, l * clamp(dot(p0, l) / max(dot(l, l), .01), 0., 1.)); tall *= mix(.22, 1., smoothstep(.15, 1.1, off)); if (lay.g < .3) tall = 0.;
  vec2 gust = blow * (.5 + .5 * sin(hdT * 1.7 - dot(at, vec2(.31, .23)) + seed.w * 2.)) + blow * .25 * sin(hdT * 5. + seed.z * 30.), ln = rot * lean; float y = position.y; vec2 out2 = rot * position.xz * (1. + seed.w) + (ln * (.35 + .5 * seed.w) * tall + gust * tall) * y * y;
  vec3 hdP = vec3(at.x + out2.x, lay.r + y * tall - .01, at.y + out2.y); vec3 objectNormal = normalize(vec3(ln.x * .55, 1., ln.y * .55)); vTone = texture2D(bed, uvL).rgb * vec3(1.05, 1., .84) * mix(vec3(.85, .95, .8), vec3(1.5, 1.35, .9), seed.w * .55 + patchy * .4) * (1. + .25 * patchy); vUp = y;`).replace('#include <begin_vertex>', 'vec3 transformed = hdP;'); q.fragmentShader = 'varying vec3 vTone; varying float vUp;\n' + q.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vTone * (.38 + .95 * vUp);').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 geometryNormal = normal; float faceDirection = 1.;'); });
      const f = this.lawn = new T.Mesh(G, m); f.frustumCulled = false; f.receiveShadow = true; this.s.add(f);
    }

    load(H) {
      super.load(H); const W = this.wu, lot = W.lot.value.set(-124, -48, 248, H.len + 144), n = 249, m = Math.round(lot.w) + 1, a = new Uint16Array(n * m * 4), F = T.DataUtils.toHalfFloat; // heights, and how long the grass is
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = lot.x + (i + .5) / n * lot.z, z = lot.y + (j + .5) / m * lot.w, k = H.surf(x, z), o = (j * n + i) * 4; a[o] = F(H.h(x, z)); a[o + 1] = F(H.moon ? 0 : k === 'rough' && !(H.cart && H.cart.some((p, q) => q && Phys.toLine(x, z, ...H.cart[q - 1], ...p) < 2.1)) && !H.roads.some(w => Phys.toLine(x, z, ...w) < w[4] / 2 + .8) ? 1 : k === 'deep' ? 1.9 : 0); a[o + 3] = F(1); }
      this.landT?.dispose(); const L = this.landT = W.land.value = new T.DataTexture(a, n, m, T.RGBAFormat, T.HalfFloatType); L.minFilter = L.magFilter = T.LinearFilter; L.needsUpdate = true; const base = this.world.children.find(o => o.userData.ground); W.bed.value = base.material.map;
      const S = HD.Surface, thin = new Set(); this.grass?.traverse(o => thin.add(o)); this.hillG?.traverse(o => { if (o.material instanceof S) { o.material.is(); o.material.roughness = .95; } });
      this.world.traverse(o => { const q = o.material; if (!o.isMesh || !(q instanceof S) || o.userData.ground || o.userData.keep) return; if (thin.has(o)) { q.is('HD_SSS', '.55'); q.roughness = .75; return; } if (this.hillG && o.parent === this.hillG) return; o.castShadow = o.receiveShadow = true; if (q === this.glow) q.is(); });
      this.dome.U.ground.value.set(H.moon ? '#4a4948' : H.trop ? '#6d7a4a' : H.links ? '#6e6f3c' : '#4a5c2c').multiplyScalar(.9); this.fxL.length = 0; this.pools = H.ponds.map(p => ({ x: p.e[0], z: p.e[1], r: Math.max(p.e[2], p.e[3]) * 1.3, y: p.y })); this.lit = null; this.post.first = true;
    }

    aimSun() {
      super.aimSun(); const l = this.sunL.shadow, c = l.camera, w = c.right - c.left, h = c.top - c.bottom, D = c.far - c.near, N = Math.min(4096, this.r.capabilities.maxTextureSize), a = w > h ? [N, Math.max(512, Math.round(N * h / w / 64) * 64)] : [Math.max(512, Math.round(N * w / h / 64) * 64), N];
      if (l.mapSize.x !== a[0] || l.mapSize.y !== a[1]) { l.mapSize.set(...a); l.map?.dispose(); l.map = null; } l.bias = -.22 / D; U.hdSh.value.set(.8 / w, D * .055 / w, .22 / 18, 89 * .032 / 18);
    }

    sky3(dt, wind) {
      super.sky3(dt, wind); const E = this.env; if (!E) return; const L = E[26], sun = E[31], low = 1 - Phys.clamp((E[34] - .35) / .5, 0, 1), W = this.wu, P = this.post, A = P.air.uniforms, K = P.look.uniforms, H = this.hole, wx = wind?.x || 0, wz = wind?.z || 0;
      this.hemi.intensity = (this.moon ? .06 : .1) + this.flash * .9; this.sunL.intensity *= this.moon ? 1.05 : 2.35; this.nearL.color.set('#000000'); const d = this.toSun.clone().normalize(); W.sunD.value.copy(d); W.sunC.value.copy(this.sunL.color).multiplyScalar(this.sunL.intensity * sun); W.rain.value = E[28]; U.hdT.value = this.t % 900; U.hdWet.value = E[30] * (1 - E[29]);
      // the sky lights the course: drawn into an environment picture again whenever it has changed
      const now = E.slice(0, 35), diff = this.lit ? now.reduce((m, q, i) => i === 24 || i === 25 ? m : Math.max(m, Math.abs(q - this.lit[i])), 0) : 9; this.litAt = (this.litAt || 0) - dt; if (diff > .012 && this.litAt <= 0 || diff > 5) { this.lit = now; this.litAt = 1.2; const t = this.pm.fromScene(this.probe, 0, 1, 5000); this.envT?.dispose(); this.envT = t; this.s.environment = t.texture; }
      // haze: thin on a clear day, thicker early, late and in bad weather
      const b = this.fogY ?? 0; A.fog.value.set(.00035 + .0009 * low + .0018 * E[28] + .012 * (1 - E[33]) * (1 - E[28]), b, .055, 0); if (this.moon) A.fog.value.x = 0; A.glow.value.copy(this.sunL.color).multiplyScalar(this.sunL.intensity * (.12 + .88 * sun) * (.6 + .7 * low)); A.haze.value.copy(this.s.fog.color).multiplyScalar(.4 * L); A.sun.value.copy(d); A.t.value = this.t % 900; A.wind.value.set(wx * .25, -wz * .25);
      const M = this.mu; M.t.value = this.t % 900; M.eye.value.copy(this.eye); M.wind.value.set(wx, -wz); M.amt.value = sun * (1 - E[28]) * (1 - .6 * E[27]); this.motes.visible = M.amt.value > .05 && !this.moon; this.splash.material.uniforms.amt.value = E[28] * .9; this.splash.visible = E[28] > .05; this.gu.blow.value.set(wx * .1, -wz * .1); this.fxU.light.value.copy(this.sunL.color).multiplyScalar(this.sunL.intensity * .5 * sun + .25).addScalar(.25 * L);
      // the look of each course, and warmer towards evening
      const G = [[1.0, 1.06, .22, [1, 1, 1.02], [-.004, .002, .014], [.012, .006, -.006]], [1.0, 1.05, .2, [1, 1.01, 1], [-.002, .004, .008], [.012, .008, -.004]], [1.02, 1.02, .16, [1.02, .995, 1.01], [.006, -.002, .012], [.012, .002, .004]], [1.02, 1.08, .24, [1.02, 1, .98], [-.006, .002, .014], [.016, .008, -.008]], [.98, .96, .22, [1, 1, 1], [-.002, .002, .01], [.012, .008, -.004]], [.98, .97, .22, [1.01, 1, .98], [-.002, .002, .01], [.014, .008, -.006]], [1.04, 1.13, .2, [1.01, 1, 1], [-.008, .004, .014], [.014, .008, -.006]], [1.0, 1.1, .24, [1, 1, 1.02], [-.006, .002, .014], [.014, .008, -.006]], [.74, 1.02, .3, [1, 1, 1], [-.002, 0, .004], [.004, .002, 0]]][H.look];
      K.expo.value = G[0] * .86 * (1 + 1.15 * (1 - L)); K.sat.value = G[1] * (.86 + .14 * sun); K.contrast.value = G[2]; K.tint.value.set(G[3][0] * (1 + .035 * low * sun), G[3][1], G[3][2] * (1 - .05 * low * sun)); K.low.value.set(...G[4]); K.high.value.set(...G[5]);
      if (this.lagoon.uniforms.t) this.lagoon.uniforms.t.value = this.water.uniforms.t.value;
    }

    // On a slow machine: a smaller picture, simpler light, and last no mirror or shafts of light
    lighten(k = this.light ?? +(store.get('hdauto', sessionStorage) ?? (touch ? 2 : 0))) { const set = store.get('hd') ?? 'auto'; if (set !== 'auto') k = +set; else if (k !== undefined) store.set('hdauto', k, sessionStorage); super.lighten(k); this.sunL.castShadow = true; this.post?.level(k); if (this.lawn) { this.lawn.visible = k < 3; this.lawn.geometry.instanceCount = this.fieldN * [1, .7, .4, .2][k]; } }

    // The course upside down, as seen in the water nearest to the camera
    reflect() {
      const W = this.wu, eye = this.cam.position, look = this.cam.getWorldDirection(new T.Vector3()); let y = -5, near = 1e9; for (const p of this.pools) { const dx = p.x - eye.x, dz = -p.z - eye.z, d = Math.hypot(dx, dz) - p.r; if (d < 110 && d < near && (d < 6 || dx * look.x + dz * look.z > 0)) { near = d; y = p.y; } }
      const H = this.hole; W.plane.value.w = 0; if ((this.light || 0) > 1 || eye.y <= y + .2 || near === 1e9 && H.land && !H.lake && !H.end && !H.trop) return; const r = this.r, w = Math.max(2, this.post.w >> 1), h = Math.max(2, this.post.h >> 1); if (!this.mirT || this.mirT.width !== w || this.mirT.height !== h) { this.mirT?.dispose(); this.mirT = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType }); }
      const c = this.mirC ??= new T.PerspectiveCamera(), up = new T.Vector3(0, 1, 0).applyQuaternion(this.cam.quaternion), to = look.clone(); to.y *= -1; up.y *= -1; c.position.set(eye.x, 2 * y - eye.y, eye.z); c.up.copy(up); c.lookAt(c.position.clone().add(to)); c.near = this.cam.near; c.far = this.cam.far; c.updateMatrixWorld(); c.projectionMatrix.copy(this.cam.projectionMatrix); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
      W.mirrorM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
      // cut away everything below the surface
      const n = new T.Plane(new T.Vector3(0, 1, 0), -y - .02).applyMatrix4(c.matrixWorldInverse), q = new T.Vector4(n.normal.x, n.normal.y, n.normal.z, n.constant), P = c.projectionMatrix.elements, s = new T.Vector4((Math.sign(q.x) + P[8]) / P[0], (Math.sign(q.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); q.multiplyScalar(2 / q.dot(s)); P[2] = q.x; P[6] = q.y; P[10] = q.z + 1; P[14] = q.w;
      const hide = [this.lawn, this.grass, this.sea, this.tracer, this.motes, this.splash, this.fx, this.rain, this.snow, this.petals].filter(o => o?.visible), sky = this.sky.position.y; hide.forEach(o => { o.visible = false; }); W.mirror.value = this.none; r.setRenderTarget(this.mirT); r.render(this.s, c); r.setRenderTarget(null); hide.forEach(o => { o.visible = true; }); this.sky.position.y = sky; W.mirror.value = this.mirT.texture; W.plane.value.set(0, y, 0, 1);
    }

    // How far the club, the hands and the ball have moved since the last picture
    moving(cut, ride) {
      const L = this.mov ??= (() => { const l = [], add = g => g.traverse(m => { if (m.isMesh && !m.isSkinnedMesh && m.geometry.attributes.normal && !m.material.transparent) l.push(m); }); add(this.man.club); this.man.hands.forEach(add); add(this.ball); add(this.disc); const n = l.length; add(this.cart.g); this.movN = n; this.movS = new T.Scene(); this.movS.matrixWorldAutoUpdate = false; return l.map(m => { const u = { now: V(new T.Matrix4()), then: V(new T.Matrix4()), way: V(new T.Vector3()), depth: this.post.cam.depth, px: V(new T.Vector2()) }, q = new T.Mesh(m.geometry, new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, side: T.DoubleSide, vertexShader: 'uniform mat4 now, then; uniform vec3 way; varying vec4 a, b; void main() { a = now * vec4(position, 1.); b = then * vec4(position, 1.); gl_Position = dot(normal, way) >= 0. ? a : b; }', fragmentShader: 'uniform sampler2D depth; uniform vec2 px; varying vec4 a, b; void main() { if (gl_FragCoord.z > texture2D(depth, gl_FragCoord.xy * px).r + .0004) discard; gl_FragColor = vec4((a.xy / a.w - b.xy / b.w) * .5, 1., 1.); }' })); q.frustumCulled = false; this.movS.add(q); return { m, q, u, was: null }; }); })();
      const vp = new T.Matrix4().multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse), old = this.vpOld ?? vp; let any = false;
      for (let i = 0; i < L.length; i++) { const e = L[i]; let on = i < this.movN || ride; for (let o = e.m; o; o = o.parent) on &&= o.visible; const w = e.m.matrixWorld; e.q.visible = false; if (on && e.was && !cut) { const p = new T.Vector3().setFromMatrixPosition(w), d = p.clone().sub(new T.Vector3().setFromMatrixPosition(e.was)), l = d.length() + new T.Vector3(0, -.5, 0).applyMatrix4(w).distanceTo(new T.Vector3(0, -.5, 0).applyMatrix4(e.was)); if (l > .004 && l < 9) { e.q.visible = any = true; e.u.now.value.multiplyMatrices(vp, w); e.u.then.value.multiplyMatrices(old, e.was); e.u.way.value.copy(d).transformDirection(w.clone().invert()); e.u.px.value.set(1 / this.post.w, 1 / this.post.h); } } e.was = on ? (e.was || new T.Matrix4()).copy(w) : null; }
      this.vpOld = vp; if (any) { const r = this.r, c = this.mc ??= new T.Camera(); r.setRenderTarget(this.post.t.move); r.setClearColor('#000000', 0); r.clear(); r.render(this.movS, c); r.setRenderTarget(null); } return any;
    }

    draw(dt, v) {
      const r = this.r, P = this.post, z = r.getDrawingBufferSize(new T.Vector2()), b = v.ball, H = this.hole; P.fit(z.x, z.y); this.scale = z.y / 2 * this.cam.projectionMatrix.elements[5]; this.mu.px.value = this.fxU.px.value = z.y / 900; this.fxU.px.value = 1; this.shaded = false;
      this.man.cast.visible = this.man.shade.visible = false; this.cart.shade.visible = false; if (b && b.mode !== 'air') this.shade.visible = false; if (v.mode === 'aim') this.shade.visible = false; for (const m of this.marks.children) m.layers.set(1); for (const m of this.others.children) m.castShadow = true;
      // the close-up shadow follows whatever is played
      const f = v.mode === 'ride' ? this.cart.g.position : b ? this.tmpV ??= new T.Vector3() : this.flag.position; if (b && v.mode !== 'ride') f.set(b.x, H.h(b.x, b.z), -b.z); const d = this.wu.sunD.value, step = 18 / 1536, n = this.nearL; n.target.position.copy(f); n.position.copy(f).addScaledVector(d, 45); this.fogY = f.y;
      this.gu.spot.value.set(this.cam.position.x, this.cam.position.z, 0, 0); { const a = this.cam.getWorldDirection(new T.Vector3()), l = Math.hypot(a.x, a.z) || 1; this.gu.spot.value.x += a.x / l * 13; this.gu.spot.value.y += a.z / l * 13; } this.lawn.visible = (this.light || 0) < 3 && this.cam.position.y - H.h(this.cam.position.x, -this.cam.position.z) < 12;
      this.fly(dt); this.s.updateMatrixWorld(); this.cam.updateMatrixWorld(); this.reflect();
      const S = this.sunL.shadow; r.setRenderTarget(P.t.main); r.setClearColor('#000000', 1); r.clear(); r.render(this.s, this.cam); r.setRenderTarget(null);
      const A = P.air.uniforms; A.shadow.value = S.map?.texture || this.none; A.toSun.value.copy(S.matrix); const own = this.moving(v.cut, v.mode === 'ride'); P.finish(this.cam, { dt, cut: v.cut, own, still: this.calm });
      r.autoClear = false; this.cam.layers.set(1); r.setRenderTarget(null); r.render(this.s, this.cam); this.cam.layers.set(0); r.autoClear = true;
    }
  };
}
