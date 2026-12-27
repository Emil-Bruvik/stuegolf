// HD version: every surface becomes physically based, with procedural noise, normal and roughness detail, soft shadows and light that shines through leaves.
// Loaded right after three.js, before anything makes a material.
const HD = (() => {
  const T = THREE, K = T.ShaderChunk, swap = (chunk, a, b) => { if (!K[chunk].includes(a)) throw new Error('HD: ' + chunk + ' has changed'); K[chunk] = K[chunk].replace(a, b); };
  // Shared by all surfaces: time, how wet the ground is, size of the soft shadows (far search, far width, near search, near width), colour through leaves, 1 when edges are smoothed by the graphics card
  const U = { hdT: { value: 0 }, hdWet: { value: 0 }, hdSh: { value: new T.Vector4(.002, .02, .02, .05) }, hdMS: { value: 1 }, hdEye: { value: new T.Vector3() } };

  // ---------- procedural noise ----------
  const NOISE = `
float hd_h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float hd_n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hd_h(i), hd_h(i + vec2(1., 0.)), f.x), mix(hd_h(i + vec2(0., 1.)), hd_h(i + 1.), f.x), f.y); }
float hd_f(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * hd_n(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.; a *= .5; } return s; }
float hd_h3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float hd_n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hd_h3(i), hd_h3(i + vec3(1,0,0)), f.x), mix(hd_h3(i + vec3(0,1,0)), hd_h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(hd_h3(i + vec3(0,0,1)), hd_h3(i + vec3(1,0,1)), f.x), mix(hd_h3(i + vec3(0,1,1)), hd_h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float hd_ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
`;
  K.common += NOISE;

  // ---------- soft shadows: sharp where something touches the ground, softer further away ----------
  { const s = K.shadowmap_pars_fragment, a = s.indexOf('float getShadow('), b = s.lastIndexOf('#endif'); if (a < 0) throw new Error('HD: shadows have changed');
    K.shadowmap_pars_fragment = s.slice(0, a) + `
uniform vec4 hdSh;
float hdShadow(sampler2D map, vec2 size, float bias, vec4 co, float search, float wide) {
  vec3 c = co.xyz / co.w; c.z += bias; if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1. || c.z > 1.) return 1.;
  vec2 k = vec2(1., size.x / size.y), px = vec2(1. / size.x); float turn = hd_ign(gl_FragCoord.xy) * 6.28318, near = 0., n = 0., lit = 0.;
#ifndef HD_THIN
  for (int i = 0; i < 9; i++) { float a = float(i) * 2.39996 + turn, r = sqrt((float(i) + .5) / 9.); float d = unpackRGBAToDepth(texture2D(map, c.xy + vec2(cos(a), sin(a)) * r * search * k)); if (d < c.z) { near += d; n += 1.; } }
  if (n < .5) return 1.; float w = clamp((c.z - near / n) * wide, px.x * 1.1, search);
  for (int i = 0; i < 16; i++) { float a = float(i) * 2.39996 + turn, r = sqrt((float(i) + .5) / 16.); lit += step(c.z, unpackRGBAToDepth(texture2D(map, c.xy + vec2(cos(a), sin(a)) * r * w * k))); } return lit / 16.;
#else
  for (int i = 0; i < 5; i++) { float a = float(i) * 2.39996 + turn, r = sqrt((float(i) + .5) / 5.); lit += step(c.z, unpackRGBAToDepth(texture2D(map, c.xy + vec2(cos(a), sin(a)) * r * px.x * 2.6 * k))); } return lit / 5.;
#endif
}
float getShadow(sampler2D map, vec2 size, float bias, float radius, vec4 co) { return hdShadow(map, size, bias, co, hdSh.x, hdSh.y); }
` + s.slice(b); }

  // ---------- one sun with two shadow pictures (the whole hole, and close up round the player), and light through thin things ----------
  { const s = K.lights_fragment_begin, a = s.indexOf('#pragma unroll_loop_start', s.indexOf('NUM_DIR_LIGHTS > 0')), e = '#pragma unroll_loop_end', b = s.indexOf(e, a) + e.length;
    K.lights_fragment_begin = s.slice(0, a) + `
  directionalLight = directionalLights[0]; getDirectionalLightInfo(directionalLight, geometry, directLight); float hdLit = 1.;
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 1
    if (receiveShadow) { hdLit = hdShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowBias, vDirectionalShadowCoord[0], hdSh.x, hdSh.y); if (hdLit > 0.) hdLit = min(hdLit, hdShadow(directionalShadowMap[1], directionalLightShadows[1].shadowMapSize, directionalLightShadows[1].shadowBias, vDirectionalShadowCoord[1], hdSh.z, hdSh.w)); }
  #endif
  vec3 hdSun = directLight.color; directLight.color *= hdLit; RE_Direct(directLight, geometry, material, reflectedLight);
  #ifdef HD_SSS
  { // the sun behind a leaf or a blade of grass
    vec3 h = normalize(directLight.direction + geometry.normal * .35); float back = pow(saturate(dot(geometry.viewDir, -h)), 3.), wrap = saturate(-dot(geometry.normal, directLight.direction) * .5 + .3);
    reflectedLight.directDiffuse += hdSun * (.25 + .75 * hdLit) * (back * 1.5 + wrap * .35) * HD_SSS * pow(max(material.diffuseColor, vec3(0.)), vec3(.82)) * vec3(1.15, 1.2, .5);
  }
  #endif
  #ifdef HD_SKIN
  { float nl = dot(geometry.normal, directLight.direction); vec3 w = saturate((nl + vec3(.42, .2, .12)) / (1. + vec3(.42, .2, .12))) - saturate(nl); reflectedLight.directDiffuse += hdSun * hdLit * w * material.diffuseColor * vec3(.9, .5, .4) * .55; float rim = pow(1. - saturate(dot(geometry.normal, geometry.viewDir)), 3.); reflectedLight.directDiffuse += hdSun * hdLit * rim * (material.diffuseColor * vec3(1., .5, .38)) * .3; }
  #endif
` + s.slice(b); }

  // ---------- small bumps and uneven gloss on everything that stands still ----------
  K.normal_fragment_maps += `
#ifdef HD_SURF
{ vec3 w = cameraPosition + (vec4(-vViewPosition, 0.) * viewMatrix).xyz; float d = length(vViewPosition), fade = exp(-d * .035), h = 0.;
  if (fade > .02) {
  #if HD_SURF == 2 // bark: long cracks up and down
    float a = hd_n3(w * vec3(26., 3.4, 26.)), b = hd_n3(w * vec3(60., 14., 60.)); h = (abs(a - .5) * 1.7 + b * .35) * .02; roughnessFactor = mix(.96, .78, b); diffuseColor.rgb *= .72 + .7 * abs(a - .5) * 2. * .5 + b * .22;
  #elif HD_SURF == 3 // stone
    float a = hd_n3(w * 3.1), b = hd_n3(w * 11.), c = hd_n3(w * 38.); h = a * .05 + b * .02 + c * .006; roughnessFactor = clamp(.62 + .35 * b + .1 * c, 0., 1.); diffuseColor.rgb *= .72 + .38 * a + .2 * c;
  #else // painted wood, plaster, cloth
    float b = hd_n3(w * 9.), c = hd_n3(w * vec3(46., 30., 46.)); h = b * .004 + c * .0022; roughnessFactor = clamp(roughnessFactor * (.8 + .32 * b + .12 * c), .05, 1.); diffuseColor.rgb *= .93 + .1 * b + .04 * c;
  #endif
    vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); normal = normalize(abs(det) * normal - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * fade); }
  roughnessFactor = mix(roughnessFactor, .3, .5 * hdWet); }
#endif
`;
  K.roughnessmap_pars_fragment += '\nuniform float hdWet;\n';

  // no single speck may outshine the rest of the picture
  K.output_fragment = '#ifdef STANDARD\n  if (!(outgoingLight.r + outgoingLight.g + outgoingLight.b < 1e4)) outgoingLight = vec3(0.); outgoingLight = clamp(outgoingLight, vec3(0.), vec3(14.));\n#endif\n' + K.output_fragment;
  // Everything the game makes as a plain matt material comes out as a physically based one
  class Surface extends T.MeshStandardMaterial {
    constructor(p = {}) { super(); this.defines = { STANDARD: '', HD_SURF: p.flatShading ? 3 : 1 }; this.roughness = .82; this.tweaks = []; this.onBeforeCompile = () => {}; this.setValues(p); }
    get onBeforeCompile() { return this.build; }
    set onBeforeCompile(f) { const me = this; this.first = f; this.build = (s, r) => { Object.assign(s.uniforms, U); f(s, r); for (const t of me.tweaks || []) t(s); }; }
    customProgramCacheKey() { return this.first + (this.tweaks || []).join(); }
    copy(m) { super.copy(m); this.defines = { ...m.defines }; return this; }
    is(kind, v = 1) { const D = this.defines; delete D.HD_SURF; if (kind) D[kind] = v; this.needsUpdate = true; return this; } // SSS, SKIN, or nothing
  }
  T.MeshLambertMaterial = Surface;

  // ---------- normal and roughness maps, drawn once by the graphics card. red, green = slope; blue = roughness; alpha = height ----------
  const quad = (() => { const s = new T.Scene(), c = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); const m = new T.Mesh(g); m.frustumCulled = false; s.add(m); return (r, mat, to, keep) => { m.material = mat; const was = r.getRenderTarget(), auto = r.autoClear; r.autoClear = !keep; r.setRenderTarget(to); r.render(s, c); r.setRenderTarget(was); r.autoClear = auto; }; })();
  const pass = (frag, uniforms = {}, o) => new T.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 uv0; void main() { uv0 = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 uv0;\n' + NOISE + frag, ...o });
  // noise that repeats after p steps
  const TILE = `float tn(vec2 x, float p) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(hd_h(mod(i, p)), hd_h(mod(i + vec2(1., 0.), p)), f.x), mix(hd_h(mod(i + vec2(0., 1.), p)), hd_h(mod(i + 1., p)), f.x), f.y); }
float tf(vec2 u, float p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * tn(u * p, p); p *= 2.; a *= .5; } return s; }\n`;
  const MAPS = {
    grass: ['uniform sampler2D src; float H(vec2 u) { return texture2D(src, u).r * .8 + texture2D(src, u * 3. + .37).r * .35; } float R(float h, vec2 u) { return 1.02 - .4 * h; }', 5.2],
    sand: ['float H(vec2 u) { float w = tf(u, 5.); return .5 + .3 * sin((u.y * 9. + (w - .5) * 2.4) * 6.28318) * (.5 + tf(u + .3, 3.)) * .7 + .25 * tn(u * 180., 180.) + .2 * tn(u * 64., 64.); } float R(float h, vec2 u) { return .97 - .5 * step(.985, hd_h(floor(u * 512.))); }', 3.4],
    stone: ['float H(vec2 u) { float m = 9.; vec2 p = u * 34.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 c = floor(p) + vec2(float(i), float(j)), q = mod(c, 34.); m = min(m, length(p - c - vec2(hd_h(q), hd_h(q + 51.))) * (1.1 + .7 * hd_h(q + 9.))); } return 1. - smoothstep(.1, .85, m) * .9 + tf(u, 12.) * .3; } float R(float h, vec2 u) { return .92 - .25 * h; }', 5.],
    water: ['float H(vec2 u) { float s = 0., a = .5, p = 4.; vec2 q = u; for (int i = 0; i < 5; i++) { float n = tn(u * p + float(i) * 3.7 , p); s += a * (1. - abs(n * 2. - 1.)); p *= 2.; a *= .46; } return s; } float R(float h, vec2 u) { return .1; }', 2.6],
  };
  const made = {}; function maps(r) {
    if (made.grass) return made; for (const k in MAPS) { const [f, steep] = MAPS[k], n = 512, rt = new T.WebGLRenderTarget(n, n, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, depthBuffer: false }), m = pass(TILE + f + ` void main() { vec2 e = vec2(1. / 512., 0.), u = uv0; float h = H(u); vec2 d = vec2(H(u + e) - H(u - e), H(u + e.yx) - H(u - e.yx)) * ${steep.toFixed(2)}; gl_FragColor = vec4(clamp(-d * .5 + .5, 0., 1.), clamp(R(h, u), 0., 1.), clamp(h, 0., 1.)); }`, { src: { value: Nature.ART().grass } }); quad(r, m, rt); m.dispose(); rt.texture.anisotropy = 8; made[k] = rt.texture; } return made;
  }
  return { U, NOISE, Surface, quad, pass, maps };
})();
