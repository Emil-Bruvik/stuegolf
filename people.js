// The players as real people: skinned bodies in eight outfits (people/*.bin, from MakeHuman, CC0), posed every frame by the joints that golfer.js works out.
class Body {
  static BONES = 24; // pelvis, two for the spine, chest, neck, head; then for each side collarbone, upper arm, forearm, its lower half, hand, thigh, shin, foot, toes
  // What there is to wear. trim: collar and buttons, second colour of the pattern; print: 0 plain, 1 pinstripes, 2 broad band over the chest, 3 dark shoulders, 4 fine stripes on the way down
  static FITS = [
    { name: 'Classic', body: 'classic', legs: '#b9a47c', hat: '#e9e6dc', shoes: '#efece4', hair: '#3b291d', eye: 'brown', print: 0 },
    { name: 'Summer', body: 'summer', legs: '#e6e2d6', hat: '#f1efe8', shoes: '#f3f1ea', hair: '#8a5a32', eye: 'blue', print: 1 },
    { name: 'Tour', body: 'tour', legs: '#262b33', hat: '#1d2127', shoes: '#f0eee8', hair: '#17110e', eye: 'darkbrown', print: 2 },
    { name: 'Links', body: 'links', legs: '#39465a', hat: '#f0eee6', shoes: '#e9e6de', hair: '#17120f', eye: 'darkbrown', print: 4 },
    { name: 'Heritage', body: 'heritage', legs: '#6e6350', hat: '#5b5142', shoes: '#6d4630', hair: '#5d5148', eye: 'blue', vest: '#3f4a38', print: 0 },
    { name: 'Winter', body: 'winter', legs: '#4b4f55', hat: null, shoes: '#dcd8ce', hair: '#1b1310', eye: 'darkbrown', print: 3 },
    { name: 'Safari', body: 'bucket', legs: '#8c8468', hat: '#c8b98f', shoes: '#7a5c42', hair: '#15110f', eye: 'darkbrown', print: 0 },
    { name: 'Shorts', body: 'shorts', legs: '#2f3c4d', hat: '#22303f', shoes: '#f3f1ea', hair: '#a07444', eye: 'blue', print: 1 },
  ];
  static ASTRO = { name: 'Astronaut', legs: '#eceae4', shoes: '#d9d7d0', astro: true, print: 5 };
  static got = {}; static pics = {};
  static load(id) {
    return Body.got[id] ??= fetch(`people/${id}.bin?v=${VERSION}`).then(r => { if (!r.ok) throw new Error(id); return r.arrayBuffer(); }).then(b => {
      const T = THREE, n = new DataView(b).getUint32(0, true), at0 = 4 + n, meta = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), V = a => new T.Vector3(...a); meta.geo = {};
      for (const m of meta.meshes) {
        let at = at0 + m.at; const take = (A, k, pad) => { const a = new A(b.slice(at, at + k * A.BYTES_PER_ELEMENT)); at += k * A.BYTES_PER_ELEMENT; if (pad && at % 4) at += 4 - at % 4; return a; }, N = m.n, p = take(Uint16Array, N * 3, 1), nn = take(Int8Array, N * 4), uv = take(Uint16Array, N * 2), si = take(Uint8Array, N * 4), sw = take(Uint8Array, N * 4), band = take(Int16Array, N, 1), idx = take(Uint16Array, m.f * 3), P = new Float32Array(N * 3), g = new T.BufferGeometry();
        for (let i = 0; i < P.length; i++) { const k = i % 3; P[i] = m.lo[k] + p[i] / 65535 * (m.hi[k] - m.lo[k]); }
        g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(nn, 4, true)); g.setAttribute('uv', new T.BufferAttribute(uv, 2, true)); g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4, true)); g.setAttribute('band', new T.BufferAttribute(Float32Array.from(band, x => x / 10000), 1)); g.setIndex(new T.BufferAttribute(idx, 1)); meta.geo[m.name] = g;
      }
      for (const k in meta.joints) meta.joints[k] = V(meta.joints[k]); for (const s of 'LR') for (const k in meta.hands[s]) meta.hands[s][k] = V(meta.hands[s][k]); return meta;
    });
  }
  static pic(name, linear) { return Body.pics[name] ??= (() => { const t = new THREE.TextureLoader().load(`people/${name}.webp?v=${VERSION}`); if (!linear) t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; })(); }
  static ready(fit) { return Body.load(fit === 'astro' ? fit : Body.FITS[fit % Body.FITS.length].body); }

  constructor(meta, fit) {
    const T = THREE, F = this.fit = fit, J = this.j = meta.joints, V = this.V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), g = this.g = new T.Group(); this.meta = meta;
    const suit = meta.look.suit.replace('outfit_', ''), cloth = (o = {}) => this.mat({ map: Body.pic(suit + '_s'), normalMap: Body.pic(suit + '_n', 1), normalScale: new T.Vector2(1, 1), ...o }), plain = o => this.mat(o), male = meta.look.sex === 'male';
    const two = { side: T.DoubleSide }, M = this.m = F.astro ? { shirt: cloth({ color: F.legs, normalScale: new T.Vector2(.6, .6) }), trousers: cloth({ color: F.legs, normalScale: new T.Vector2(.6, .6) }), shoes: this.mat({ color: F.shoes, map: Body.pic('shoes_s'), normalMap: Body.pic('shoes_n', 1) }), glove: plain({ color: '#c9c7c1' }), helmet: plain({ color: '#f4f3ef' }), visor: plain({ color: '#b98a2c', emissive: '#4a3208' }), metal: plain({ color: '#8b9096' }), pack: plain({ color: '#dcdad4' }) } : { shirt: cloth(two), trousers: cloth({ color: F.legs, ...two }), collar: plain({ side: T.DoubleSide }), button: plain({ color: '#efece4' }), hat: plain({ side: T.DoubleSide }), socks: plain({ color: '#f1f0ec' }), shoes: this.mat({ color: F.shoes, map: Body.pic('shoes_s'), normalMap: Body.pic('shoes_n', 1) }), skin: this.mat({ map: Body.pic('skin_' + meta.look.skin) }), hair: this.mat({ color: new T.Color(F.hair).multiplyScalar(1.5), map: Body.pic(meta.look.hair), alphaTest: .35, side: T.DoubleSide }), eyes: this.mat({ map: Body.pic('eye_' + F.eye) }), brows: this.mat({ color: F.hair, map: Body.pic('brow' + (male ? '05' : '01')), alphaTest: .3, side: T.DoubleSide }), glove: this.mat({ color: '#f1f1ee' }) };
    if (F.vest) M.vest = cloth({ color: F.vest, ...two }); this.print(M.shirt); if (F.astro) this.print(M.trousers, 1);
    if (window.HD) { for (const k in M) { M[k].is(k === 'skin' ? 'HD_SKIN' : null); M[k].roughness = { skin: .5, eyes: .12, shoes: .42, hair: .55, button: .4, glove: .6, visor: .1, helmet: .25, metal: .4 }[k] || .9; } if (F.astro) M.visor.metalness = .75; }
    // the bones are matrices that pose() writes straight into the skeleton, seen from the person
    const S = this.skel = new T.Skeleton([...Array(Body.BONES)].map(() => new T.Bone())); S.update = () => { if (S.boneTexture) S.boneTexture.needsUpdate = true; }; this.mesh = {};
    for (const k in meta.geo) { const hand = k.startsWith('hand'), m = this.mesh[k] = new T.SkinnedMesh(meta.geo[k], hand && !F.astro ? M.skin : M[meta.meshes.find(q => q.name === k).mat]); m.bindMode = 'detached'; m.bind(S, new T.Matrix4()); m.frustumCulled = false; if (window.HD) m.castShadow = m.receiveShadow = true; g.add(m); }
    // how the body stands in the file: the frame of every bone, turned inside out
    const mid = (a, b) => a.clone().add(b).multiplyScalar(.5), H = this.H = mid(J.Lhip, J.Rhip).add(V(0, .03, 0)), C = mid(J.Lsh, J.Rsh), up = C.clone().sub(H), I = this.inv = [], F0 = V(0, 0, 1); this.spine = up.length(); up.normalize(); const q0 = new T.Quaternion(), q1 = this.quat(up, F0), bone = (i, o, q) => { I[i] = new T.Matrix4().compose(o, q, V(1, 1, 1)).invert(); };
    bone(0, H, q0); this.ts = [.2, .56]; this.ts.forEach((t, i) => bone(1 + i, H.clone().lerp(C, t), q0.clone().slerp(q1, (i + 1) / 3))); bone(3, C, q1); bone(4, J.neck, this.quat(J.skull.clone().sub(J.neck), F0)); bone(5, J.skull, q0);
    this.side = ['L', 'R'].map((s, i) => {
      const b = 6 + i * 9, j = k => J[s + k], d = (a, b) => j(b).clone().sub(j(a)), G = meta.hands[s], line = d('sh', 'wr').normalize(), e = d('sh', 'el'), pole = e.clone().addScaledVector(line, -e.dot(line)).normalize(), ball = V(j('toe').x, 0, j('toe').z);
      bone(b, j('cl'), this.quat(d('cl', 'sh'), F0)); bone(b + 1, j('sh'), this.quat(d('sh', 'el'), pole)); bone(b + 2, j('el'), this.quat(d('el', 'wr'), pole)); bone(b + 3, j('el'), this.quat(d('el', 'wr'), pole)); bone(b + 4, j('wr'), q0); bone(b + 5, j('hip'), this.quat(d('hip', 'kn'), F0)); bone(b + 6, j('kn'), this.quat(d('kn', 'an'), F0));
      const yaw = Math.atan2(j('toe').x - j('an').x, j('toe').z - j('an').z), foot = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw); bone(b + 7, ball, foot); bone(b + 8, V(ball.x, .02, ball.z), foot);
      return { b, G, pole, ua: e.length(), fa: d('el', 'wr').length(), th: d('hip', 'kn').length(), shin: d('kn', 'an').length(), ankle: j('an').clone().sub(ball).applyQuaternion(foot.clone().invert()), wq: this.quat(G.axis, G.palm).invert(), off: G.grip.clone().sub(j('wr')), fq: this.quat(d('el', 'wr'), pole).invert(), cl: j('cl'), sh: j('sh'), hip: j('hip') };
    }); this.neckL = J.skull.distanceTo(J.neck);
  }
  mat(o) { return new THREE.MeshLambertMaterial(o); }
  // Stripes that run round the body and the sleeves, from the height that every point of the shirt has in the file
  print(m, legs) {
    const U = legs ? { ...this.U, kind: { value: 6 } } : this.U = { two: { value: new THREE.Color() }, kind: { value: this.fit.print }, top: { value: this.j.Lsh.y } }, w = m.onBeforeCompile = s => { Object.assign(s.uniforms, { bTwo: U.two, bKind: U.kind, bTop: U.top }); s.vertexShader = 'attribute float band; varying float vBand; varying float vAcross;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBand = band; vAcross = position.x;'); s.fragmentShader = 'uniform vec3 bTwo; uniform float bKind, bTop; varying float vBand, vAcross;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
{ float d = bTop - vBand, k = 0., w = fwidth(d) + .0008, v = fwidth(vAcross) + .0005; if (bKind == 1.) { float p = abs(fract(d / .034) - .5) * .034; k = (1. - smoothstep(.0035 - w * .5, .0035 + w * .5, p)) * clamp(.012 / w, 0., 1.); } else if (bKind == 2.) k = smoothstep(.115 - w, .115 + w, d) * (1. - smoothstep(.2 - w, .2 + w, d)) + smoothstep(.215 - w, .215 + w, d) * (1. - smoothstep(.232 - w, .232 + w, d)); else if (bKind == 3.) k = 1. - smoothstep(.1 - w, .1 + w, d); else if (bKind == 4.) { float p = abs(fract(vAcross / .024) - .5) * .024; k = (1. - smoothstep(.0016 - v * .5, .0016 + v * .5, p)) * clamp(.009 / v, 0., 1.) * .8; } else if (bKind == 5.) k = (1. - smoothstep(.035 - w, .035 + w, abs(d - .2))) * step(.17, abs(vAcross)); else if (bKind == 6.) k = 1. - smoothstep(.035 - w, .035 + w, abs(d - .72));
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb / max(diffuse, vec3(.02)) * bTwo, k); }`); }; if (!window.HD) m.customProgramCacheKey = () => 'print'; return w;
  }
  // The player's own colour is the shirt; the rest follows from the outfit
  colour(col) {
    const T = THREE, c = new T.Color(col); if (this.fit.astro) return this.U.two.value.copy(c); const l = (c.r + c.g + c.b) / 3; c.lerp(new T.Color(l, l, l), .16); const dark = c.clone().multiplyScalar(.32), light = c.clone().lerp(new T.Color(1, 1, 1), .82), k = this.fit.print; this.m.shirt.color.copy(c); this.U.two.value.copy(k === 3 || k === 2 && l > .3 ? dark : light); this.m.collar.color.copy(k === 3 ? dark : k === 1 ? light : c).multiplyScalar(k === 1 ? .9 : .92); this.m.hat.color.copy(this.fit.hat ? new T.Color(this.fit.hat) : c.clone().multiplyScalar(.7)); 
  }
  // a turn with y along a and z as near to b as it gets
  quat(a, b) { const y = a.clone().normalize(), z = b.clone().addScaledVector(y, -b.dot(y)); if (z.lengthSq() < 1e-8) z.set(y.y, -y.x, 0); z.normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)); }
  set(i, o, q, k = 1) { (this.tmp ??= new THREE.Matrix4()).compose(o, q, this.V(1, k, 1)).multiply(this.inv[i]).toArray(this.skel.boneMatrices, i * 16); return this.tmp; }
  // J: the joints from Person.frame; hands [left, right] {at, pole, q?, hold?}; face: the turn of the head; shoes: [{position, quaternion, tip}]
  pose(J, hands, face, shoes, bare) {
    const T = THREE, V = this.V, { p, u, hf, cf } = J, S = p.spine, L = .455, qp = this.quat(u, hf), qc = this.quat(S, cf), rad = Math.PI / 180, ks = L / this.spine; this.gloved = !bare && !!this.mesh.glove;
    const pel = this.set(0, p.at, qp).clone(), top = p.at.clone().addScaledVector(S, L); this.ts.forEach((t, i) => this.set(1 + i, p.at.clone().addScaledVector(S, L * t), qp.clone().slerp(qc, (i + 1) / 3), ks)); const ch = this.set(3, top, qc).clone();
    // the neck shares the turn of the head with the chest; nobody looks over their own back
    let turn = qc.clone().invert().multiply(face), a = 2 * Math.acos(Math.min(1, Math.abs(turn.w))); if (a > 1.35) face = qc.clone().slerp(face, 1.35 / a); const n0 = this.j.neck.clone().applyMatrix4(ch), up0 = this.j.skull.clone().sub(this.j.neck).normalize(), qm = qc.clone().slerp(face, .5), nd = up0.clone().applyQuaternion(qm).lerp(up0.clone().applyQuaternion(qc), .35).normalize();
    this.set(4, n0, this.quat(nd, V(0, 0, 1).applyQuaternion(qm))); const skull = n0.clone().addScaledVector(nd, this.neckL); this.set(5, skull, face); if (this.off) { this.skel.boneMatrices.fill(0, 80, 96); this.skel.boneMatrices.set([n0.x, n0.y - .06, n0.z, 1], 92); }
    this.side.forEach((s, i) => {
      // leg and foot: the toes stay on the ground while the heel comes up
      const f = shoes[i], b = s.b, hip = s.hip.clone().applyMatrix4(pel), fq = f.quaternion.clone().multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 2)), an = s.ankle.clone().applyQuaternion(fq).add(f.position), k = Math.max(1, hip.distanceTo(an) / (s.th + s.shin - .002)), kn = Person.joint(hip, an, s.th * k, s.shin * k, f.pole), d1 = kn.clone().sub(hip), d2 = an.clone().sub(kn);
      this.set(b + 5, hip, this.quat(d1, f.pole), d1.length() / s.th); this.set(b + 6, kn, this.quat(d2, f.pole), d2.length() / s.shin); this.set(b + 7, f.position, fq); const flat = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), f.yaw), tq = flat.slerp(fq, .25); this.set(b + 8, V(0, .02, 0).applyQuaternion(fq).add(f.position), tq);
      // hand: closed round what it holds, or hanging from the forearm
      const h = hands[i], G = s.G, sh = s.sh.clone().applyMatrix4(ch), cl = s.cl.clone().applyMatrix4(ch), side = i ? -1 : 1; let hq = null, wr = h.at.clone();
      if (h.q || h.axis) {
        const A0 = h.axis ? h.axis.clone() : V(0, -1, 0).applyQuaternion(h.q), N0 = h.palm ? h.palm.clone() : V(0, 0, side).applyQuaternion(h.q); let q = this.quat(A0, N0).multiply(s.wq); const tilt = h.tilt ?? .5, roll = h.roll ?? .3; if (tilt) { const F = G.fingers.clone().applyQuaternion(q), A = A0.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(F, -Math.sin(tilt)); const N = N0.applyAxisAngle(A0, roll * side); q = this.quat(A, N).multiply(s.wq); } hq = q; wr.sub(s.off.clone().applyQuaternion(hq));
      }
      // the shoulder follows a hand that reaches up or across
      const r = wr.clone().sub(sh), far = r.length(), dir = r.clone().divideScalar(far), lift = Math.max(0, dir.dot(S) + .25), over = Math.max(0, dir.dot(J.cl) * -side + .1); sh.addScaledVector(S, .05 * lift).addScaledVector(J.cl, -side * .035 * over).addScaledVector(cf, .05 * over);
      const kk = Math.max(1, sh.distanceTo(wr) / (s.ua + s.fa - .003)), k2 = Math.min(kk, 1.1), el = Person.joint(sh, wr, s.ua * k2, s.fa * k2, h.pole), e1 = el.clone().sub(sh), e2 = wr.clone().sub(el), c = sh.clone().sub(cl);
      this.set(b, cl, this.quat(c, cf), c.length() / s.sh.distanceTo(s.cl)); this.set(b + 1, sh, this.quat(e1, h.pole), e1.length() / s.ua); const q2 = this.quat(e2, h.pole), kf = e2.length() / s.fa; this.set(b + 2, el, q2, kf); const rel = q2.clone().multiply(s.fq); hq ??= rel; 
      // the lower half of the forearm turns with the hand
      const x = e2.clone().normalize(), m = G.palm.clone(), v1 = m.clone().applyQuaternion(rel), v2 = m.applyQuaternion(hq); v1.addScaledVector(x, -v1.dot(x)).normalize(); v2.addScaledVector(x, -v2.dot(x)).normalize(); const roll = Math.atan2(v1.clone().cross(v2).dot(x), v1.dot(v2)); this.roll = roll; this.set(b + 3, el, new T.Quaternion().setFromAxisAngle(x, roll * .6).multiply(q2), kf); this.set(b + 1, sh, new T.Quaternion().setFromAxisAngle(e1.clone().normalize(), roll * .12).multiply(this.quat(e1, h.pole)), e1.length() / s.ua); this.set(b + 4, wr, hq);
      const n = 'LR'[i], grip = !!(h.q || h.axis); this.mesh[`hand${n}grip`].visible = grip && !(this.gloved && !i); if (!i && this.mesh.glove) this.mesh.glove.visible = grip && this.gloved; this.mesh[`hand${n}rest`].visible = !grip;
    });
  }
}
