// HD version: what happens to the picture after the course is drawn. In order: ambient occlusion and light shafts (half size), haze and shade put together, bloom, motion blur, colour grade.
class Post {
  constructor(r) {
    const T = THREE, P = HD.pass, V = v => ({ value: v }); this.r = r; this.t = {}; this.size = new T.Vector2(); this.last = new T.Matrix4(); this.first = true;
    const cam = this.cam = { inv: V(new T.Matrix4()), eye: V(new T.Vector3()), depth: V(null), px: V(new T.Vector2()), far: V(5000), near: V(.1), seed: V(0) }, HEAD = `
uniform sampler2D depth; uniform mat4 inv; uniform vec3 eye; uniform vec2 px; uniform float near, far, seed;
vec3 world(vec2 u, float z) { vec4 p = inv * vec4(vec3(u, z) * 2. - 1., 1.); return p.xyz / p.w; }
float lin(float z) { return near * far / (far - z * (far - near)); }\n`;
    // red, green, blue = light in the air; alpha = how open a corner is
    this.air = P(HEAD + `uniform sampler2D shadow; uniform mat4 toSun; uniform vec3 sun, glow, haze; uniform vec4 fog; uniform float scale, t; uniform vec2 wind;
float unpack(vec4 v) { return dot(v, vec4(255. / 256.) / vec4(256. * 256. * 256., 65536., 256., 1.)); }
float ao(vec2 u, float z, vec3 p, float d) {
  if (d > 260.) return 1.; vec3 a = world(u + vec2(px.x, 0.), texture2D(depth, u + vec2(px.x, 0.)).r) - p, a2 = p - world(u - vec2(px.x, 0.), texture2D(depth, u - vec2(px.x, 0.)).r), b = world(u + vec2(0., px.y), texture2D(depth, u + vec2(0., px.y)).r) - p, b2 = p - world(u - vec2(0., px.y), texture2D(depth, u - vec2(0., px.y)).r);
  if (dot(a2, a2) < dot(a, a)) a = a2; if (dot(b2, b2) < dot(b, b)) b = b2; vec3 n = normalize(cross(a, b));
  float R = clamp(.32 + d * .022, .32, 2.4), s = clamp(R * scale / d, 3. * px.y, .14), turn = hd_ign(gl_FragCoord.xy) * 6.28318, o = 0.;
  for (int i = 0; i < AO; i++) { float k = (float(i) + .5) / float(AO), q = float(i) * 2.39996 + turn; vec2 v = u + vec2(cos(q) * px.x / px.y, sin(q)) * s * k; vec3 w = world(v, texture2D(depth, v).r) - p; float l = dot(w, w); o += max(0., dot(n, w) - .012 * R - d * .0006) / (l + .01) * max(0., 1. - l / (R * R)); }
  return pow(clamp(1. - o * 1.5 * R / float(AO), 0., 1.), 1.15);
}
void main() {
  float z = texture2D(depth, uv0).r; vec3 p = world(uv0, z), ray = p - eye; float d = length(ray), open = z < 1. ? ao(uv0, z, p, d) : 1.; ray /= d; vec3 sum = vec3(0.);
#if STEPS > 0
  float end = min(d, 210.), g = .74, m = dot(ray, sun), hg = (1. - g * g) / pow(1. + g * g - 2. * g * m, 1.5) * .0796, back = .0796, jit = fract(hd_ign(gl_FragCoord.xy + 17.) + seed), thin = 1., was = 0.;
  for (int i = 0; i < STEPS; i++) { float k = (float(i) + jit) / float(STEPS), x = end * k * k; float dx = x - was; was = x; vec3 q = eye + ray * x;
    float n = hd_n3(vec3(q.x + wind.x * t, q.y * 1.7 - t * .12, q.z + wind.y * t) * .085), den = fog.x * exp(-max(q.y - fog.y, 0.) * fog.z) * (.45 + 1.1 * n);
    vec4 c = toSun * vec4(q, 1.); float lit = 1.; if (c.x > 0. && c.x < 1. && c.y > 0. && c.y < 1.) lit = step(c.z - .0015, unpack(texture2D(shadow, c.xy)));
    float f = den * dx; sum += thin * f * (glow * lit * (hg + back * .35) * 12.566 + haze * .55); thin *= exp(-f); }
#endif
  gl_FragColor = vec4(min(sum, vec3(40.)), open);
}`, { ...cam, shadow: V(null), toSun: V(new T.Matrix4()), sun: V(new T.Vector3()), glow: V(new T.Color()), haze: V(new T.Color()), fog: V(new T.Vector4(.004, 0, .06, 0)), scale: V(1), t: V(0), wind: V(new T.Vector2()) }, { defines: { AO: 12, STEPS: 22 } });
    // smooth it without crossing an edge
    this.soft = P(HEAD + `uniform sampler2D map; uniform vec2 dir;
void main() { float z0 = lin(texture2D(depth, uv0).r), w = 0.; vec4 s = vec4(0.); for (int i = -4; i <= 4; i++) { vec2 u = uv0 + dir * float(i); float z = lin(texture2D(depth, u).r), k = exp(-float(i * i) * .09) * max(0., 1. - abs(z - z0) / (z0 * .035 + .05)) + 1e-5; s += texture2D(map, u) * k; w += k; } gl_FragColor = s / w; }`, { ...cam, map: V(null), dir: V(new T.Vector2()) });
    this.join = P(HEAD + `uniform sampler2D map, air; uniform float open;
void main() { vec4 a = texture2D(air, uv0); vec3 c = min(texture2D(map, uv0).rgb, vec3(60.)); c *= mix(1., a.a, open); gl_FragColor = vec4(c + a.rgb, 1.); }`, { ...cam, map: V(null), air: V(null), open: V(.85) });
    // bloom: smaller and smaller, then back up
    this.down = P(`uniform sampler2D map; uniform vec2 px; uniform float cut; vec3 s(float x, float y) { return texture2D(map, uv0 + vec2(x, y) * px).rgb; }
void main() { vec3 c = s(0., 0.) * .125 + (s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.)) * .125 + (s(-2., 0.) + s(2., 0.) + s(0., -2.) + s(0., 2.)) * .0625 + (s(-2., -2.) + s(2., -2.) + s(-2., 2.) + s(2., 2.)) * .03125; if (cut > 0.) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(cut * .6, cut * 1.8, l) * min(1., 8. / max(l, 1e-3)); } gl_FragColor = vec4(c, 1.); }`, { map: V(null), px: V(new T.Vector2()), cut: V(0) });
    this.up = P(`uniform sampler2D map; uniform vec2 px; uniform float k; vec3 s(float x, float y) { return texture2D(map, uv0 + vec2(x, y) * px).rgb; }
void main() { gl_FragColor = vec4((s(0., 0.) * 4. + (s(-1., 0.) + s(1., 0.) + s(0., -1.) + s(0., 1.)) * 2. + s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.)) / 16. * k, 1.); }`, { map: V(null), px: V(new T.Vector2()), k: V(1) }, { blending: T.AdditiveBlending, transparent: true });
    // motion blur (the camera from depth, the club and ball from their own movement), then the look: exposure, white balance, film curve, split tones, vignette, grain
    this.look = P(HEAD + `uniform sampler2D map, bloom, move; uniform mat4 before; uniform float shutter, own, expo, sat, contrast, grain, vig; uniform vec3 tint, low, high; uniform vec2 full;
vec3 film(vec3 c) { c = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777) * c; vec3 a = c * (c + .0245786) - .000090537, b = c * (.983729 * c + .432951) + .238081; return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * (a / b), 0., 1.); }
void main() {
  float z = texture2D(depth, uv0).r; vec2 v = vec2(0.);
  if (shutter > 0.) { vec4 q = before * vec4(world(uv0, z), 1.); v = (uv0 - (q.xy / q.w * .5 + .5)) * shutter; if (own > .5) { vec4 m = texture2D(move, uv0); if (m.b > .5) v = m.rg * shutter * 1.4; } float l = length(v); v *= min(1., .055 / max(l, 1e-5)); }
  vec3 c = vec3(0.); if (dot(v * full, v * full) > 1.) { float j = hd_ign(gl_FragCoord.xy) - .5; for (int i = 0; i < 9; i++) c += texture2D(map, uv0 + v * ((float(i) + j) / 8. - .5)).rgb; c /= 9.; } else c = texture2D(map, uv0).rgb;
  c += texture2D(bloom, uv0).rgb * .055; c *= expo * tint; vec2 e = uv0 - .5; c *= 1. - vig * smoothstep(.12, .62, dot(e, e) * 1.5);
  c = film(c); c = pow(c, vec3(1. / 2.2)); float g = dot(c, vec3(.299, .587, .114)); c = mix(vec3(g), c, sat); c = mix(c, c * c * (3. - 2. * c), contrast); c += low * (1. - smoothstep(0., .55, g)) + high * smoothstep(.35, 1., g);
  c += (hd_h(gl_FragCoord.xy + seed * 913.) - .5) * (grain * (1. - g * .6) + 1. / 255.); gl_FragColor = vec4(c, 1.);
}`, { ...cam, map: V(null), bloom: V(null), move: V(null), before: V(new T.Matrix4()), shutter: V(0), own: V(0), expo: V(1), sat: V(1), contrast: V(.2), grain: V(.02), vig: V(.3), tint: V(new T.Vector3(1, 1, 1)), low: V(new T.Vector3()), high: V(new T.Vector3()), full: V(new T.Vector2()) });
    this.black = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true; this.level(0);
  }
  level(k) { // how much the machine can take: 0 = everything
    const A = this.air; if (this.k !== k) { this.k = k; A.defines.STEPS = [22, 14, 9, 0][k]; A.defines.AO = [12, 9, 7, 5][k]; A.needsUpdate = true; this.w = 0; }
  }
  fit(w, h) {
    if (this.w === w && this.h === h) return; const T = THREE, t = this.t, H = { type: T.HalfFloatType, depthBuffer: false }; for (const k in t) t[k].dispose?.(); this.w = w; this.h = h; this.first = true;
    t.main = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: this.k < 3 ? 4 : 2 }); t.main.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType);
    const a = w >> 1, b = h >> 1; t.a = new T.WebGLRenderTarget(a, b, H); t.b = new T.WebGLRenderTarget(a, b, H); t.c = new T.WebGLRenderTarget(w, h, H); t.move = new T.WebGLRenderTarget(w, h, { ...H, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); for (let i = 0; i < 5; i++) t['m' + i] = new T.WebGLRenderTarget(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1), H);
    HD.U.hdMS.value = t.main.samples ? 1 : 0;
  }
  // o: camera, dt, cut, sun light, look, moving things
  finish(cam, o) {
    const r = this.r, t = this.t, C = this.cam, q = HD.quad, L = this.look.uniforms, vp = this.vp ??= new THREE.Matrix4(); vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); C.inv.value.copy(vp).invert(); C.eye.value.copy(cam.position); C.depth.value = t.main.depthTexture; C.near.value = cam.near; C.far.value = cam.far; C.seed.value = (C.seed.value + .618034) % 1;
    C.px.value.set(1 / t.a.width, 1 / t.a.height); const A = this.air.uniforms; A.scale.value = cam.projectionMatrix.elements[5] / 2; q(r, this.air, t.a);
    const S = this.soft.uniforms; S.map.value = t.a.texture; S.dir.value.set(1 / t.a.width, 0); q(r, this.soft, t.b); S.map.value = t.b.texture; S.dir.value.set(0, 1 / t.a.height); q(r, this.soft, t.a);
    const J = this.join.uniforms; J.map.value = t.main.texture; J.air.value = t.a.texture; q(r, this.join, t.c);
    const D = this.down.uniforms, Y = this.up.uniforms; for (let i = 0; i < 5; i++) { const a = i ? t['m' + (i - 1)] : t.c; D.map.value = a.texture; D.px.value.set(1 / a.width, 1 / a.height); D.cut.value = i ? 0 : 1.15; q(r, this.down, t['m' + i]); }
    for (let i = 4; i > 0; i--) { const a = t['m' + i]; Y.map.value = a.texture; Y.px.value.set(1 / a.width, 1 / a.height); Y.k.value = .85; q(r, this.up, t['m' + (i - 1)], true); } Y.k.value = 1;
    L.map.value = t.c.texture; L.bloom.value = t.m0.texture; L.move.value = o.own ? t.move.texture : this.black; L.own.value = o.own ? 1 : 0; L.full.value.set(t.main.width, t.main.height); L.before.value.copy(this.first || o.cut ? vp : this.last); L.shutter.value = o.still || this.first || o.cut || !(o.dt > .001) ? 0 : Math.min(1.2, .5 / 60 / o.dt);
    q(r, this.look, null); this.last.copy(vp); this.first = false;
  }
}
