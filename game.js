// The big screen: course, turns, scores, and who may swing. Also works alone on one phone that is passed around.
{
  const P = Phys, NAMES = ['Player 1', 'Player 2', 'Player 3', 'Player 4', 'Player 5', 'Player 6', 'Player 7', 'Player 8'], MAX = 8;
  document.body.dataset.role = 'screen'; show('home', true);

  // ---------- players, settings, saved round ----------
  // A player: { name, c: colour number, pid: their phone or null, style: 'bh' | 'fh', sk: what the game has learned }
  // sk: full = golf swing speed, bh / fh = backhand and forehand speed, touch / dt = putting touch in golf and disc, hand = 1 right, -1 left
  let set = { players: [], mode: '3', help: '2', course: 0, sport: 'golf', wx: 'change', music: '2', sound: '2', cart: '1', grid: '1', power: '1', line: null, team: 'own' }, G = null, typed = false, saved = store.get('round');
  { const d = store.get('set'); if (d) set = { ...set, ...d }; set.line ??= set.help === '0' ? '0' : '1'; }
  const freeC = () => COLORS.findIndex((_, i) => !set.players.some(p => p.c === i));
  const LIM = { full: [350, 2000], bh: [250, 2200], fh: [250, 2200], touch: [.35, 3], dt: [.35, 3] };
  const skills = (o, base = {}) => { const s = { hand: 1, touch: 1, dt: 1, ...base }; if (o && typeof o === 'object') { for (const k in LIM) if (Number.isFinite(o[k])) s[k] = clamp(o[k], ...LIM[k]); if (o.hand === -1 || o.hand === 1) s.hand = o.hand; } return s; };
  const fitOf = p => p.fit ?? p.c % FITS.length, okFit = v => Number.isInteger(v) && v >= 0 && v < FITS.length;
  const add = (name, pid = null, sk = null) => { const p = { name, pid, sk: skills(sk), style: 'bh', c: freeC() }; set.players.push(p); return p; };
  for (const p of set.players) { p.sk = skills(p.sk || { full: p.full }); p.style ||= 'bh'; }
  if (saved && (!saved.sport || !saved.players?.every(p => p.sk))) saved = null; // from an older version
  if (touch && !set.players.length) add(NAMES[0]);
  if (!P.COURSES[set.course]) set.course = 0; if (saved && !P.COURSES[saved.course ??= 0]) saved = null;
  const save = () => { store.set('set', { ...set, players: set.players.filter(p => !p.pid) }); store.set('round', G && G.phase !== 'end' ? G : null); };

  // ---------- scene ----------
  let view = null, H = null, ball = null, cut = true;
  try { view = new (window.HD ? SceneHD : Scene3D)($('view')); } catch (e) { console.error(e); }
  const course = () => P.COURSES[G ? G.course : set.course][G ? G.sport : set.sport], disc = () => (G ? G.sport : set.sport) === 'disc';
  const loadHole = i => { H = P.build(i, G ? G.course : set.course, G ? G.sport : set.sport); H.basket = disc(); H.basketY = H.h(H.cup.x, H.cup.z); view?.load(H); if (!G) sky(true); cut = true; };

  // ---------- weather and time of day ----------
  const clock = () => G ? .1 + .9 * (G.holes.length > 1 ? G.hi / (G.holes.length - 1) : .3) : .45; // a round lasts from morning to sunset
  function sky(now) { const w = G ? G.wx : { kind: 'clear' }, K = Weather.KINDS[w.kind]; H.soft = K.soft; H.air = K.air * (H.thin ?? 1); view?.setWeather(w.kind, clock(), w.from, now); hear(); }
  // Tell the sound where we are: the course, the weather, and how close the player stands to running and open water
  function hear() {
    const K = Weather.KINDS[G ? G.wx.kind : 'clear'], b = G?.balls[G.cur] || { x: H.gx, z: H.len }, sea = H.trop ? H.inland(b.x, b.z) : Math.min(...[1, -1].map(k => H.shore(k, b.z) - k * b.x)), river = H.rivers.length ? Math.max(0, H.river(b.x, b.z)) : 999;
    Sound.mood({ course: [0, 1, 2, 3, 4, 4, 5, 6, 7][H.look], K, wind: G?.wind ? Math.hypot(G.wind.x, G.wind.z) : 0, time: clock(), playing: !!G, near: { river: Math.exp(-river / 26), sea: H.land && !H.lake ? 0 : Math.exp(-Math.max(0, sea - 10) / 34) } });
  }
  const loud = () => { Sound.volume([0, .45, 1][+set.music], [0, .8, 1.7][+set.sound]); $('music').value = set.music; $('sound').value = set.sound; text($('mute'), +set.music ? 'Turn music off' : 'Turn music on'); };
  const windy = () => +set.help ? G.wind : null; // with Help on, the planned shot allows for the wind
  if (view) view.onThunder = () => { if (G) setTimeout(SFX.thunder, 700 + Math.random() * 1800); };

  // ---------- one shot: where to aim, what to use, how hard ----------
  // hy = planned release angle, + is hyzer. path = the planned disc flight. sol = aim and strength that suit it
  const S = { dir: 0, club: 0, shot: 0, target: null, dist: 0, need: 1, kind: 'tee', off: 0, plays: 0, putt: false, hy: 0, path: null };
  // wedges can be hit low or high: the club number the physics uses
  const held = (c = stick()) => P.hold(S.kind, c >= 20 ? c % 20 : c); // how much of the swing gets through the grass to the ball
  const stick = () => S.club + (P.CLUBS[S.club]?.wedge && !disc() ? S.shot * 20 : 0), shots = () => !disc() && !S.putt && !!P.CLUBS[S.club].wedge;
  const me = () => G.balls[G.cur], who = () => G.players[G.cur], cupD = b => Math.hypot(H.cup.x - b.x, H.cup.z - b.z);
  const spinOf = p => p.sk.hand * (p.style === 'fh' ? -1 : 1), rise = () => H.basketY - H.h(me().x, me().z);
  function lineTo(b, far) { let best = 1e9, t = H.cup; for (const most of [far * 1.05, 1e9]) if (best > 1e8) for (const p of H.line) { const e = Math.hypot(p[0] - b.x, p[1] - b.z); if (p[1] > b.z && e < most && Math.abs(e - far) < best && !H.cut(p[0], p[1]) && ![-13, -7, 0, 7, 13].some(k => ['water', 'sand', 'beach'].includes(H.surf(p[0], p[1] + k)))) { best = Math.abs(e - far); t = { x: p[0], z: p[1] }; } } return t; }
  function plan() {
    const b = me(), d = cupD(b); S.kind = H.surf(b.x, b.z); if (S.kind === 'water' || S.kind === 'out') S.kind = 'rough'; S.off = 0; S.shot = 0; S.path = null;
    const reach = P.longest(S.kind), far = disc() ? Disc.full(Disc.DRIVER) * .97 : P.full(reach, held(reach), 'fairway');
    S.target = d > far ? lineTo(b, far * (disc() ? .93 : .97)) : H.cup; // out of reach: play along the fairway
    S.dist = Math.hypot(S.target.x - b.x, S.target.z - b.z); S.dir = Math.atan2(S.target.x - b.x, S.target.z - b.z);
    S.plays = S.kind === 'green' && !disc() ? S.dist : Math.max(3, S.dist + (H.h(S.target.x, S.target.z) - H.h(b.x, b.z)) * (disc() ? 1.4 : 1)); // uphill plays longer, downhill shorter
    if (disc()) { // the understable driver is suggested only when nothing else reaches the basket; otherwise it is the player's gamble
      S.putt = d <= 11.5; S.club = S.putt ? Disc.PUTTER : [4, 3, 2, 1].find(i => Disc.full(i) >= S.plays * 1.04) ?? Disc.DRIVER;
      if (S.target !== H.cup && Disc.full(Disc.UNDER) * .97 >= d + (H.basketY - H.h(b.x, b.z)) * 1.4) { S.club = Disc.UNDER; retarget(); } return line(null);
    }
    S.putt = S.kind === 'green'; S.club = S.putt ? P.PUTTER : P.choose(H, b, S.dir, S.plays, S.kind, S.target === H.cup);
    calc(true); S.side = false;
    if (S.kind === 'sand') { const e = !P.leaves(H, b, S.dir, S.need, stick(), held()) && P.escape(H, b, S.dir); if (e) { S.side = true; S.club = e.club; S.target = { x: e.x, z: e.z }; S.dist = Math.hypot(e.x - b.x, e.z - b.z); S.dir = e.dir; S.need = e.p; S.wet = false; S.plays = P.reach(stick(), e.p, held(), 'fairway'); S.path = P.flight(H, b, S.dir, S.need, stick(), held(), windy()); return; } } // the wall is too steep: play out to the side
    // the planned shot would end in water or sand: lay up shorter instead, if that helps
    if (S.wet && !S.putt) { const was = [S.target, S.dist, S.dir, S.club]; for (const k of [.86, .68, .5]) { S.target = lineTo(b, Math.min(far, d) * k); S.dist = Math.hypot(S.target.x - b.x, S.target.z - b.z); if (S.target === H.cup || S.dist < 30) break; S.dir = Math.atan2(S.target.x - b.x, S.target.z - b.z); S.club = P.choose(H, b, S.dir, Math.max(3, S.dist + H.h(S.target.x, S.target.z) - H.h(b.x, b.z)), S.kind); calc(true); if (!S.wet) return; } [S.target, S.dist, S.dir, S.club] = was; calc(true); }
  }
  // Disc: aim at the basket if the chosen disc can reach it, otherwise as far along the fairway as it goes
  function retarget() { const b = me(), d = cupD(b), far = Disc.full(S.club); S.target = d > far * .97 ? lineTo(b, far * .92) : H.cup; S.dist = Math.hypot(S.target.x - b.x, S.target.z - b.z); S.plays = Math.max(3, S.dist + (H.h(S.target.x, S.target.z) - H.h(b.x, b.z)) * 1.4); }
  // Disc: find a release angle that misses the trees (hy = null), or work out the aim for the angle asked for
  function line(hy) {
    const b = me(), spin = spinOf(who());
    if (S.putt) { S.hy = 0; S.need = P.puttP(S.dist); S.dir = Math.atan2(S.target.x - b.x, S.target.z - b.z) + S.off * Math.PI / 180; S.path = Disc.run({ ...H, basket: false }, Disc.putt(H, b, S.dir, S.dist, 0, spin, rise()), true, windy()); return; }
    const own = Disc.DISCS[S.club].hy || 0; // start from the angle the disc is made for
    let best = null; for (const h of hy === null ? [0, 10, -10, 20, -20, 30, -30].map(k => own + k).filter(k => k <= 40) : [hy]) { const s = Disc.solve(H, b, S.target, S.club, -h * spin, spin, windy()); s.hy = h; if (!best || (s.clear ? 0 : 99) + s.miss < (best.clear ? 0 : 99) + best.miss) best = s; if (s.clear && s.miss < 5) break; }
    S.hy = best.hy; S.need = best.p; S.dir = best.dir + S.off * Math.PI / 180; S.path = S.off ? Disc.run({ ...H, basket: false }, Disc.toss(H, b, S.dir, S.need, -S.hy * spin, spin, S.club), true, windy()) : best.path;
  }
  function calc(up) {
    if (disc()) return line(S.hy); const b = me(); S.putt = S.club === P.PUTTER;
    if (S.putt) { S.need = P.puttP(P.puttNeed(H, b, S.dir, S.dist + .35)); return; } // meant to roll just past the hole
    const head = Math.atan2(S.target.x - b.x, S.target.z - b.z), full = +set.help === 2; // Lots also turns the aim into the wind; Some leaves that to the player
    let s = P.solve(H, b, S.target, stick(), held(), windy(), full ? undefined : head); const o = S.club - 1; if (up && s.p > 1.02 && S.club > P.first(S.kind) && S.kind !== 'sand' && P.full(o, held(o), 'fairway') > P.full(stick(), held(), 'fairway')) { S.club--; s = P.solve(H, b, S.target, stick(), held(), windy(), full ? undefined : head); }
    S.wet = s.wet || s.thin && S.kind !== 'tee'; S.need = s.p; S.dir = s.dir + S.off * Math.PI / 180; S.plays = P.reach(stick(), s.p, held(), 'fairway'); S.path = P.flight(H, b, S.dir, S.need, stick(), held(), windy());
  }
  // The aim line and the slope grid can be switched on and off at any time
  const slopes = () => !!G && !disc() && G.phase === 'aim' && (S.putt || S.dist < 26);
  function flip(k) { set[k] = +set[k] ? '0' : '1'; save(); G ? draw() : home(); }
  const setClub = v => pickClub(S.club - v);
  function pickClub(i) { if (G?.phase !== 'aim' || disc() && S.putt) return; S.club = clamp(i, 0, disc() ? Disc.PUTTER : P.PUTTER); if (disc()) { retarget(); line(null); } else calc(); draw(); }
  function setAim(v) { if (G?.phase !== 'aim') return; const u = S.putt ? .5 : 1.5; S.off += v * u; S.dir += v * u * Math.PI / 180; if (disc()) line(S.hy); else if (!S.putt) S.path = P.flight(H, me(), S.dir, S.need, stick(), held(), windy()); draw(); }
  function setAngle(v) { if (G?.phase === 'aim' && shots()) { S.shot = [1, 0, 2][clamp([1, 0, 2].indexOf(S.shot) + v, 0, 2)]; calc(); return draw(); } if (G?.phase !== 'aim' || !disc() || S.putt) return; line(clamp(S.hy + v * 10, -40, 40)); draw(); }
  function setStyle() { if (G?.phase !== 'aim' || !disc()) return; who().style = who().style === 'fh' ? 'bh' : 'fh'; line(null); draw(); }
  const angle = h => (h = Math.round(h), Math.abs(h) < 3 ? 'Flat' : `${Math.abs(h)}° ${h > 0 ? 'hyzer' : 'anhyzer'}`), styleName = p => p.style === 'fh' ? 'Forehand' : 'Backhand';

  // ---------- phones ----------
  let net = null, code = '', trouble = '';
  const phoneOf = pid => pid && net && [...net.phones].find(f => f.pid === pid) || null;
  const phones = () => net ? [...net.phones].filter(f => f.pid).length : 0;
  // Only the owner's phone may play a shot. If that player has no phone, or it dropped out, any phone may.
  const may = pid => { const o = who().pid; return o === pid || !phoneOf(o); };
  const ready = () => set.players.filter(p => !p.pid || phoneOf(p.pid));
  function openLobby() {
    if (net) return; stayAwake();
    net = Net.host({
      open(c) { code = c; trouble = ''; home(); draw(); }, trouble(s) { trouble = s; home(); },
      hello(f, d) {
        for (const o of net.phones) if (o !== f && o.pid === f.pid) { net.phones.delete(o); o.close(); } // the same phone, back again
        const name = String(d.name || '').replace(/\s+/g, ' ').trim().slice(0, 12) || 'Guest';
        let p = set.players.find(q => q.pid === f.pid);
        if (!p) { if (set.players.length >= MAX) { f.send({ t: 'bye', why: 'full' }); setTimeout(() => f.close(), 500); return; } p = add(name, f.pid, d.sk); if (okFit(d.fit)) p.fit = d.fit; SFX.join(); }
        p.name = name; p.sk = skills(d.sk, p.sk); const q = G?.players.find(q => q.pid === f.pid); if (q) { q.name = name; q.sk = skills(d.sk, q.sk); }
        home(); draw();
      },
      data(f, d) {
        if (d.t === 'swing') {
          const num = (k, a, b) => Number.isFinite(d[k]) ? clamp(d[k], a, b) : 0, t = { face: num('face', -45, 45), bank: num('bank', -80, 80), nose: num('nose', -60, 60), spin: d.spin === -1 ? -1 : 1, arc: d.arc, path: d.path, match: d.match, hand: d.hand, low: d.low };
          if (Number.isFinite(d.p)) { if (G?.phase === 'aim' && may(f.pid)) swung({ p: clamp(d.p, 0, P.MAX), face: t.face }); }
          else if (Number.isFinite(d.speed)) {
            t.speed = clamp(d.speed, 0, 2500); if (G) { if (G.phase === 'aim' && may(f.pid)) swung(t); return; }
            const p = set.players.find(q => q.pid === f.pid); if (!p) return; const k = disc() ? t.spin * p.sk.hand > 0 ? 'bh' : 'fh' : 'full'; p.sk[k] = clamp(t.speed, ...LIM[k]); SFX.join(); home(); push();
          }
        } else if (d.t === 'ctl') {
          const v = d.v > 0 ? 1 : -1;
          if (d.k === 'leave') { set.players = set.players.filter(p => p.pid !== f.pid); f.close(); f.end(); }
          else if (d.k === 'hand') { for (const l of [set.players, G?.players || []]) for (const p of l) if (p.pid === f.pid) p.sk.hand *= -1; if (G?.phase === 'aim' && disc() && who().pid === f.pid) line(null); draw(); }
          else if (d.k === 'fit') { if (okFit(d.v)) { for (const l of [set.players, G?.players || []]) for (const p of l) if (p.pid === f.pid) p.fit = d.v; home(); draw(); } }
          else if (d.k === 'hush') { if (!G || may(f.pid)) Sound.hush(d.v > 0); }
          else if (d.k === 'start') { if (!G && ready().length) start(); }
          else if (d.k === 'again') { if (may(f.pid)) again(); }
          else if (d.k === 'next') { if (G && d.ph === G.phase) G.phase === 'ride' ? skipRide() : G.phase === 'result' ? nextTurn() : G.phase === 'pick' ? choosing(f.pid) && take(choices(team())[0]) : (G.phase === 'card' || G.phase === 'end') && cardGo(true); }
          else if (d.k === 'ball') { if (G?.phase === 'pick' && choosing(f.pid) && choices(team()).includes(d.v)) take(d.v); }
          else if (G?.phase === 'aim' && may(f.pid)) { if (d.k === 'aim') setAim(v); if (d.k === 'club') setClub(v); if (d.k === 'pick' && Number.isInteger(d.v)) pickClub(d.v); if (d.k === 'angle') setAngle(v); if (d.k === 'style') setStyle(); if (d.k === 'learn') relearn(); if (d.k === 'line' || d.k === 'power' || d.k === 'grid' && slopes()) flip(d.k); if (d.k === 'pose') view?.wind(d.v === 2 ? 2 : d.v === 1 ? 1 : 0); }
        }
      },
      gone() { home(); draw(); },
    });
    home();
  }
  const choosing = pid => team().m.some(i => G.players[i].pid === pid) || !team().m.some(i => phoneOf(G.players[i].pid)); // who may choose the ball
  function push() { // every phone gets its own view of the game
    if (!net) return; const L = G?.last;
    for (const f of net.phones) {
      if (!f.pid) continue; const p = (G?.players || set.players).find(q => q.pid === f.pid), mine = p || set.players.find(q => q.pid === f.pid), i = G ? G.players.indexOf(p) : -1;
      if (!mine) { f.send({ t: 'bye' }); continue; }
      const base = { t: 's', sport: disc() ? 'disc' : 'golf', sk: mine.sk, ...(G?.phase === 'ride' ? { next: `hole ${G.hi + 1}` } : {}) };
      f.send(!G ? { ...base, ph: 'lobby', c: mine.c, fit: fitOf(mine), can: ready().length > 0 } : {
        ...base, ph: G.phase === 'wait' ? 'fly' : G.phase, c: who().c, late: i < 0, who: who().name, own: who().pid === f.pid, mine: may(f.pid), club: tool().name, ...(G.phase === 'aim' && may(f.pid) ? { bag: bag(), ci: S.club, top: most(), vl: +set.line > 0, vp: tells(), vg: slopes() ? +set.grid > 0 : null } : {}), putt: S.putt, need: tells() ? +S.need.toFixed(3) : null, ask: tells() ? asks() : '', lay: G.phase === 'aim' ? heavy() : '', learn: learning(),
        shot: shots(), hy: shots() ? P.SHOTS[S.shot].name + ' shot' : angle(S.hy), style: styleName(who()), spin: spinOf(who()), dist: G.phase === 'aim' || G.phase === 'result' && !me().done && !(G.team && team().done) ? +cupD(me()).toFixed(1) : null, say: G.phase === 'end' ? $('card').querySelector('h2').textContent : L?.say || '', line: L && G.phase === 'result' ? L.line : '', redo: G.phase === 'result' && !!L?.again && may(f.pid), score: i >= 0 ? `${G.team ? G.team.length > 1 ? `Team ${sideOf(i) + 1}` : 'Team' : 'You'}: ${vs(sideOf(i))}` : '',
        ...(G.phase === 'pick' ? { balls: choices(team()).map(ballInfo), mine: choosing(f.pid), side: G.team.length > 1 ? `Team ${sideOf(G.cur) + 1}` : 'The team' } : {}),
      });
    }
  }

  // ---------- scramble ----------
  // Everyone in a team plays from the same spot, then one ball is chosen and all play from there. A side is what gets a score: a player, or a team.
  // G.team = null, or for each team: m = its players, x z n = the spot and the shots so far, left = who has yet to play from it, done
  // While a team plays, G.balls holds what each has made of it: hit = has played, pen = lost the ball, give = close enough to tap in
  const kind = n => n < 2 || set.mode === 'pin' ? 'own' : set.team === 'two' && n < 4 ? 'one' : set.team;
  function evenly(list) { // new players go to the smaller team; nobody is left alone against all the others
    for (const p of list) if (p.t !== 0 && p.t !== 1) { const n = [0, 1].map(k => list.filter(q => q.t === k).length); p.t = n[1] < n[0] ? 1 : 0; }
    for (const k of [0, 1]) while (list.length > 3 && list.filter(q => q.t === k).length < 1) list.filter(q => q.t !== k).pop().t = k;
  }
  const sideOf = i => G.team ? G.team.findIndex(t => t.m.includes(i)) : i, team = () => G.team?.[sideOf(G.cur)], sides = () => G.team ? G.team.map((t, i) => G.team.length > 1 ? `Team ${i + 1}` : 'Team') : G.players.map(p => p.name);
  const over = () => G.team ? G.team.every(t => t.done) : G.balls.every(b => b.done);
  const lastUp = () => !G.team || team().left.length < 2;
  // Shots likely still to come from a ball: how the best one is found
  const lieCost = b => (disc() ? { sand: .1, deep: .25 } : { rough: .12, deep: .45, sand: .45, beach: .4, rock: .5 })[H.surf(b.x, b.z)] || 0;
  function toCome(b) { const d = cupD(b), k = H.surf(b.x, b.z); if (disc()) return b.n + (d < 10 ? 1 + d * .05 : 1.5 + d / 75) + lieCost(b); return b.n + (k === 'green' ? d < .4 ? 1 : 1.3 + Math.min(.9, d * .045) : 2.15 + d / 170 + lieCost(b)); }
  const choices = t => { const all = t.m.filter(i => G.balls[i].hit), dry = all.filter(i => !G.balls[i].pen); all.sort((a, b) => toCome(G.balls[a]) - toCome(G.balls[b])); return dry.length ? all.filter(i => dry.includes(i)) : all.slice(0, 1); }; // best first
  // A team steps up to its spot. The one to play first changes from shot to shot
  function stepUp(t) { const n = t.m.length, a = (G.hi + t.n) % n; t.left = t.m.map((_, i) => t.m[(a + i) % n]); for (const i of t.m) G.balls[i] = { x: t.x, z: t.z, n: t.n, done: false }; }
  // One ball is chosen
  function take(i) {
    const t = team(), b = G.balls[i]; clearTimeout(auto); t.x = b.x; t.z = b.z; t.n = b.n; if (!b.pen) G.used[i]++; if (t.m.length > 1) G.took = b.pen ? '' : `Playing ${G.players[i].name}’s ball`;
    if (t.n >= H.par + 5) { t.n = H.par + 5; t.done = true; G.scores[sideOf(i)][G.hi] = t.n; } else stepUp(t); teams();
  }
  // Which team plays next: one that has not teed off, or else the one furthest away
  function teams() { const n = G.team.length, open = G.team.map((_, i) => G.team[(G.hi + i) % n]).filter(t => !t.done); if (!open.length) return card(); const t = open.find(t => !t.n) || open.reduce((a, t) => cupD(t) > cupD(a) ? t : a); G.cur = t.left[0]; aim(); }
  function pick() { // a real choice: the team decides
    const t = team(), c = choices(t), b = G.balls[c[0]]; G.cur = c[0]; G.phase = 'pick'; ball = { x: b.x, z: b.z, y: H.h(b.x, b.z), mode: 'stop' }; plan(); cut = true; show('tell', false); show('card', false); save(); draw(); clearTimeout(auto); if (phones()) auto = setTimeout(() => G?.phase === 'pick' && take(c[0]), 14000);
  }
  // After each shot of a team
  function teamTurn() {
    const t = team(); if (t.done) return teams(); if (t.left.length) { G.cur = t.left[0]; return aim(); }
    const c = choices(t), b = G.balls[c[0]], doubt = c.some(i => { const o = G.balls[i], near = cupD(b) - cupD(o), lie = lieCost(b) - lieCost(o); return toCome(o) - toCome(b) < .5 && (near > .5 || lie > 0) && H.surf(b.x, b.z) !== 'green'; }); doubt ? pick() : take(c[0]); // only ask when another ball is closer or lies better
  }
  // How a shot counts for the team. Answers the team's score if that ends the hole
  function counted(b) {
    const t = team(), i = G.cur; b.hit = true; t.left = t.left.filter(j => j !== i);
    const end = (j, n) => { t.done = true; t.left = []; t.n = Math.min(n, H.par + 5); G.used[j]++; t.by = j; return t.n; };
    if (b.done && !b.tapped) return end(i, b.n); if (t.left.length) return 0; // holed: nobody can do better
    const near = t.m.filter(j => G.balls[j].give || G.balls[j].tapped); return near.length ? end(near.includes(i) ? i : near[0], G.balls[near[0]].n + (G.balls[near[0]].give ? 1 : 0)) : 0;
  }

  // ---------- the round ----------
  let auto = 0;
  function start() {
    const list = ready(); if (!list.length) return; if (G) { set.course = G.course; set.sport = G.sport; } const pin = set.mode === 'pin'; list.forEach((p, i) => p.name = p.name.trim() || NAMES[i]);
    const f = kind(list.length); if (f === 'two') evenly(list);
    const tm = f === 'one' ? [list.map((_, i) => i)] : f === 'two' ? [0, 1].map(k => list.flatMap((p, i) => p.t === k ? [i] : [])) : null;
    for (const p of list) Body.ready(fitOf(p)).catch(() => {}); G = { pin, sport: set.sport, course: set.course, team: tm && tm.map(m => ({ m })), used: list.map(() => 0), players: list.map(p => ({ ...p, sk: { ...p.sk } })), holes: pin ? P.COURSES[set.course][set.sport].pin : [...Array(+set.mode).keys()], hi: 0, cur: 0, phase: 'aim', scores: (tm || list).map(() => []), balls: [], wind: null, last: null, wx: { ...Weather.begin(set.wx !== 'sun' && P.COURSES[set.course].look !== 8, list.length), mild: P.COURSES[set.course].look === 3, warm: P.COURSES[set.course].look === 6 } };
    stayAwake(); enter(); tee(); show('soundon', (!ac || ac.state !== 'running') && (+set.music || +set.sound) > 0);
  }
  function enter() { show('home', false); show('card', false); show('play', true); }
  function setup() { const now = !G.wind; loadHole(G.holes[G.hi]); G.wind = H.moon ? { x: 0, z: 0 } : Weather.wind(G.wx, disc()); sky(now); G.balls = G.players.map(() => ({ x: 0, z: 0, n: 0, done: false })); G.cur = G.hi % G.players.length; if (G.team) { for (const t of G.team) { Object.assign(t, { x: 0, z: 0, n: 0, done: false }); stepUp(t); } G.cur = G.team[G.hi % G.team.length].left[0]; } }
  // The ride: off the green, a short fade, and in to the next tee
  const wear = () => P.COURSES[G.course].look === 8 ? 'astro' : null; let R = null; const carts = () => view && !disc() && +set.cart > 0;
  function tee() {
    R = null; if (!carts() || G.pin) { setup(); return aim(); } clearTimeout(auto); show('card', false); show('tell', false);
    const p = G.hi && H.away, first = G.hi % G.players.length, crew = [0, 1].slice(0, G.players.length).map(i => G.players[(first + i) % G.players.length]).map(q => [fitOf(q), COLORS[q.c]]); R = { part: 0, t: 0, crew };
    G.phase = 'ride'; ball = null; view.cart.board(crew, wear()); if (!p) return arrive(); view.cart.route(H, p, R.T = 4, false); show('skip', true); draw();
  }
  function arrive() {
    setup(); if (!H.cart || H.cart.length < 3) return endRide(); G.phase = 'ride'; ball = null; const n = `Hole ${G.hi + 1}, par ${H.par}`; view.cart.board(R.crew, wear()); view.cart.chart(H, view, n); const l = H.cart.reduce((a, p, i) => i ? a + Math.hypot(p[0] - H.cart[i - 1][0], p[1] - H.cart[i - 1][1]) : 0, 0);
    view.cart.route(H, H.cart, R.T = 2.4 + l / 6.5, true); R.part = 1; R.t = 0; $('fade').style.opacity = 1; show('skip', true); draw();
  }
  function endRide() { R = null; $('fade').style.opacity = 0; show('skip', false); Sound.drive(0); view.cart.riders.forEach(r => r.headless(false)); aim(); }
  function skipRide() { if (G?.phase !== 'ride' || !R) return; if (!R.part) { R = { ...R, part: 0 }; setup(); } endRide(); }
  function riding(dt) { if (!R || G?.phase !== 'ride') return; R.t += dt; const left = R.T - R.t; $('fade').style.opacity = R.part ? Math.max(0, 1 - R.t / .55) : Math.max(0, 1 - left / .55); Sound.drive(clamp((view.speed || 0) / 8, 0, 1)); if (left <= (R.part ? -.7 : 0)) R.part ? endRide() : arrive(); }
  function aim() {
    clearTimeout(auto); fall = null; G.phase = 'aim'; const b = me(); ball = { x: b.x, z: b.z, y: H.h(b.x, b.z), mode: 'stop' };
    plan(); show('card', false); show('tell', false); cut = true; save(); hear(); Sound.hush(false); draw(); const took = G.took; G.took = ''; if (took) flash(took);
  }
  function nextTurn() {
    clearTimeout(auto); if (G?.phase !== 'result') return; if (Weather.tick(G.wx, G.players.length)) { G.wind = H.moon ? { x: 0, z: 0 } : Weather.wind(G.wx, disc()); sky(false); }
    if (G.team) return teamTurn();
    const n = G.players.length, order = G.players.map((_, i) => (G.hi + i) % n), open = order.filter(i => !G.balls[i].done);
    if (!open.length) return card();
    G.cur = open.find(i => !G.balls[i].n) ?? open.reduce((a, i) => cupD(G.balls[i]) > cupD(G.balls[a]) ? i : a); aim();
  }

  function learnt(k, v) { const p = who(), q = p.pid && set.players.find(q => q.pid === p.pid); p.sk[k] = v; if (q) q.sk[k] = v; save(); }
  function flash(s) { text($('tell').firstElementChild, s); show('tell', true); setTimeout(() => { if (G?.phase === 'aim') show('tell', false); }, 2600); }
  // Strength in metres of a putt. Slow and fast strokes are evened out, the player's own touch is learned from putt to putt,
  // and Help pulls it part of the way to what was needed.
  function puttStrength(speed, p, needM, key, at, per, pow) {
    const help = +set.help, touch = who().sk[key]; let m = p !== undefined ? P.puttM(p) : per * Math.pow(speed / at, pow) * touch; const k = m / needM;
    if (p === undefined && k > .15 && k < 7) learnt(key, clamp(touch * Math.pow(k, -.22), ...LIM[key]));
    if (k > .25 && k < 4) m = needM * Math.pow(k, 1 - [0, .35, .6][help]); return clamp(m, .15, 28);
  }
  const most = () => S.putt ? 1.1 : disc() ? P.MAX_DISC : P.MAX; // the right-hand end of the strength bar
  // Help pulls the strength towards what was planned, less and less the further off it is. Going all out from far away is left alone
  const helped = (p, help) => { const d = S.need - p, all = d < 0 && S.target !== H.cup; return all ? p : p + d * [0, .3, .6][help] * (1 - P.smooth(.14, .34, Math.abs(d))); };
  // From a phone: speed in degrees per second, with face (golf) or bank, nose and spin (disc). From a flick: p, 0..1.4, and face
  function swung({ speed, face = 0, p, bank = 0, nose = 0, spin, ...rest }) {
    if (!G || G.phase !== 'aim') return;
    const pl = who(), help = +set.help, b = me(), lie = held(), moved = p === undefined, needM = S.putt ? P.puttM(S.need) : 0; let L;
    if (disc()) {
      if (S.putt) {
        const m = puttStrength(speed, p, needM, 'dt', 250, 5, 1.1), sp = spinOf(pl); ball = Disc.putt(H, b, S.dir, m, moved ? clamp(bank, -30, 30) : 0, sp, rise()); ball.catch = [.24, .3, .37][help];
        L = { putt: true, m, needM, hy: moved ? -bank * sp : 0, style: pl.style };
      } else {
        const st = moved ? spin * pl.sk.hand > 0 ? 'bh' : 'fh' : pl.style;
        if (moved && !pl.sk[st]) { learnt(st, clamp(speed, ...LIM[st])); pl.style = st; line(null); SFX.join(); flash(`${styleName(pl)} speed learned. Next one counts.`); draw(); return; }
        if (st !== pl.style) { pl.style = st; line(Math.round(-bank * spin / 10) * 10); } // thrown the other way: aim for that instead
        if (moved) p = speed / pl.sk[st]; p = clamp(p, .12, P.MAX_DISC); const raw = p, sp = spinOf(pl), hy = moved ? clamp(-bank * sp, -65, 65) : S.hy + face * .8;
        p = helped(p, help);
        const real = S.hy + (hy - S.hy) * [1, .75, .5][help]; ball = Disc.toss(H, b, S.dir, p, -real * sp, sp, S.club, moved ? nose * [1, .6, .3][help] : 0); L = { raw, hy, style: st };
      }
      L.speed = Math.hypot(ball.vx, ball.vy, ball.vz) * 3.6;
    } else {
      let raw, way = 0;
      if (S.putt) { const m = puttStrength(speed, p, needM, 'touch', 90, 3, 1.3); p = P.puttP(m); L = { putt: true, m, needM, face }; raw = p; }
      else {
        if (moved) { if (learning()) { learnt('full', clamp(speed, ...LIM.full)); SFX.join(); flash('Speed learned. Next one counts.'); draw(); return; } p = speed / pl.sk.full; }
        p = clamp(p, .04, P.MAX); raw = p; p = helped(p, help); const w = moved && SwingPath.clean(rest); L = { raw, face, way: w && { ...w, face } }; face *= 1 + 1.6 * Math.max(0, raw - 1); // an all-out swing is harder to keep straight
        if (w) { way = w.path * w.hand; p *= 1 - [.14, .07, .03][help] * (1 - P.smooth(30, 85, w.match)); } // off the plane the ball is met less cleanly
      }
      const less = S.putt ? [.3, .15, .06][help] : [1, .5, .25][help] * P.twist(S.kind, S.club); ball = P.strike(H, b, S.dir, p, face * less, stick(), lie, way * less); L.speed = Math.hypot(ball.vx, ball.vy, ball.vz) * 3.6;
    }
    if (!disc()) { const q = { ...ball, ev: [] }; let near = 9; while (P.moving(q) && q.t < 40) { P.step(H, q, 1 / 240, G.wind); if (q.mode === 'roll') near = Math.min(near, cupD(q)); } ball.close = q.mode === 'holed' || near < .4; } // then the camera goes to the hole with it
    b.n++; G.phase = 'fly'; ball.start = { x: b.x, z: b.z, kind: S.kind }; show('tell', false); G.last = L; if (view) view.man.path = L.way ? L.way.path : 0; if (L.way) SwingPath.show($('plane'), L.way); ball.wait = view?.swing(clamp(p ?? S.need, .1, 1)) || 0; const club = S.club, kind = S.kind, dir = S.dir; // the ball leaves when the club gets there
    ball.go = () => { (disc() ? SFX.toss : S.putt ? SFX.putt : SFX.hit)(p ?? .5, club, kind); if (view && !disc() && !L.putt) { if (kind === 'sand') view.spray('sand', b.x, b.z, dir, 45); else if (club > 1 && kind !== 'tee') view.spray('turf', b.x, b.z, dir, 9 + 12 * (p ?? .5)); } }; Sound.hush(false); Sound.dip(1.5); draw();
  }

  // The player can also take the penalty and play the same shot again
  function again() { const p = G?.phase === 'result' && G.last?.again; if (!p) return; const b = me(); b.x = p.x; b.z = p.z; nextTurn(); }
  let fall = null; // a ball on its way down to where it is dropped
  function dropping(dt) {
    const q = fall, was = q.t; q.t += dt; if (q.t < 0) return; const g = H.h(q.x, q.z); if (was < 0) { ball = { ...ball, x: q.x, z: q.z, y: g + 1.05, mode: 'stop', vx: 0, vz: 0, n: [0, 1, 0], ev: [] }; q.v = 0; cut = true; }
    q.v -= 9.8 * dt; ball.y += q.v * dt; if (ball.y <= g) { ball.y = g; if (q.v < -1) { SFX[disc() ? 'land' : 'bounce']?.(H.surf(q.x, q.z)); q.v *= -.28; } else fall = null; }
  }
  const GIMME = () => [.3, .6, .9][+set.help];
  function landed() {
    if (G?.phase !== 'wait') return;
    const b = me(), par = H.par, L = G.last, m = ball.mode, s = ball.start; b.pen = false; const T = !!G.team, k0 = H.surf(ball.x, ball.z); let say = '', fin = 0;
    L.carry = ball.carry || 0; L.total = Math.hypot(ball.x - s.x, ball.z - s.z); L.apex = ball.apex;
    if (m === 'holed') { b.done = true; b.x = H.cup.x; b.z = H.cup.z; b.left = 0; if (ball.tap) { b.n = Math.min(b.n + 1, par + 5); b.tapped = true; } }
    else if (m === 'water' || m === 'out') { say = m === 'out' ? 'Out of bounds.' : 'Splash!'; b.pen = true; if (!G.pin) { // one penalty stroke, and a drop where it went over the edge
      b.n++; const q = ball.safe && P.drop(H, ball.safe), far = q && Math.hypot(q.x - s.x, q.z - s.z) > 3; say += far ? ' Drop, +1' : ' Again, +1'; L.again = far && !T ? { x: s.x, z: s.z } : null; if (far) { b.x = q.x; b.z = q.z; } fall = { t: -1.3, x: b.x, z: b.z }; } }
    else { b.x = ball.x; b.z = ball.z; }
    if (G.pin) { b.done = true; b.left = m === 'water' || m === 'out' ? 50 : Math.min(50, b.left ?? cupD(b)); G.scores[G.cur][G.hi] = b.left; say = m === 'holed' ? disc() ? 'Ace!' : 'Hole in one!' : say || `${m1(b.left)} m from the ${disc() ? 'basket' : 'pin'}`; }
    else {
      if (m === 'stop') {
        const d = cupD(b), k = H.surf(b.x, b.z);
        if (T && !lastUp() && d < (disc() ? [.5, .9, 1.3][+set.help] : GIMME())) { b.give = true; say = 'Left for a tap-in'; }
        else if (disc() && d < [.5, .9, 1.3][+set.help]) { b.tapped = true; b.n = Math.min(b.n + 1, par + 5); b.done = true; } else say = ball.rim ? 'Lipped out!' : k === 'green' ? (L.putt ? `${m1(d)} m left` : disc() ? 'In the circle' : 'On the green') : ball.hit ? 'Hit a tree' : P.called(H, k);
      }
      if (!T && !b.done && b.n >= par + 5) { b.n = par + 5; b.done = true; say = 'Picked up'; }
      fin = T ? counted(b) : b.done ? b.n : 0; const by = T && fin && team().by !== G.cur ? G.players[team().by].name : ''; if (T && fin && !by && ball.tap) G.balls[G.cur].tapped = true;
      if (fin) { G.scores[sideOf(G.cur)][G.hi] = fin; if (say !== 'Picked up') { const r = fin - par; say = fin === 1 ? disc() ? 'Ace!' : 'Hole in one!' : r <= -3 ? 'Albatross!' : ['Eagle!', 'Birdie!', 'Par', 'Bogey', 'Double bogey'][r + 2] || `${fin} shots`; if (ball.tap || by) say = `${by ? by + ' taps in' : 'Tapped in'}, ${say.toLowerCase().replace('!', '')}`; } }
    }
    const where = `${m1(L.total)} m`; L.line = L.putt ? (m === 'holed' && !ball.tap ? `Strength for ${m1(L.m)} m.` : `Strength for ${m1(L.m)} m, needed ${m1(L.needM)} m.`) : disc() ? `${where}. ${L.style === 'fh' ? 'Forehand' : 'Backhand'}, ${angle(L.hy).toLowerCase()}, ${Math.round(L.raw * 100)}% speed.` : `Carry ${m1(L.carry)} m. Face ${faceOf(L.face).toLowerCase()}${L.way ? `, path ${SwingPath.pathOf(L.way)}, ${L.way.match}% on plane` : ''}.`;
    if (m === 'holed' && disc() && view) view.rattle = 1.4;
    // a little tune for how it went, in the style of the course
    if (fin) { const r = fin - par; if (fin === 1) Sound.tune('ace'); else if (r < 0) Sound.tune('great'); else if (r === 0) Sound.tune('ok'); else if (r > 1) Sound.tune('sad'); } else if (G.pin && b.left < 5) Sound.tune(b.left ? 'great' : 'ace'); else if (m === 'water' || m === 'out') Sound.tune('sad'); else if (k0 === 'green' && s.kind !== 'green') Sound.tune('ok');
    L.say = say; G.phase = 'result'; text($('tell').firstElementChild, say); show('tell', true); save(); draw();
    if (phones()) auto = setTimeout(nextTurn, 7000); // nobody has to walk to the screen
  }

  const vs = i => { const s = G.scores[i], pts = s.reduce((a, v) => a + (v || 0), 0); return G.pin ? m1(pts) + ' m' : (d => d > 0 ? '+' + d : d === 0 ? 'Even' : '−' + -d)(pts - s.reduce((a, v, k) => a + (v ? course().holes[G.holes[k]].par : 0), 0)); };
  function card(peek) {
    const names = sides(), last = G.hi === G.holes.length - 1, box = $('card'), ends = !peek && last || G.phase === 'end'; if (!peek) G.phase = last ? 'end' : 'card';
    const sum = names.map((p, i) => G.scores[i].reduce((a, v) => a + (v || 0), 0)), lo = Math.min(...sum), win = names.filter((p, i) => sum[i] === lo);
    text(box.querySelector('h2'), ends ? (names.length > 1 ? (win.length > 1 ? `${win.join(' and ')} tie` : `${win[0]} wins`) : G.pin ? `${m1(sum[0])} m in total` : `Round done: ${sum[0]}`) : 'Scorecard');
    const t = document.createElement('table'), row = (sec, cells, tag = 'td') => { const r = sec.insertRow(); cells.forEach(c => { const e = document.createElement(tag), o = c?.v !== undefined ? c : { v: c }; e.textContent = o.v; if (o.c) e.className = o.c; r.append(e); }); };
    row(t.createTHead(), [G.pin ? 'Shot' : 'Hole', ...(G.pin ? [] : ['Par']), ...names], 'th');
    const body = t.createTBody(); G.holes.forEach((h, k) => row(body, [k + 1, ...(G.pin ? [] : [course().holes[h].par]), ...names.map((p, i) => { const v = G.scores[i][k]; return { v: v == null ? '' : G.pin ? m1(v) : v, c: !G.pin && v && v < course().holes[h].par ? 'under' : '' }; })]));
    row(t.createTFoot(), [G.pin ? 'Metres' : 'To par', ...(G.pin ? [] : ['']), ...names.map((p, i) => vs(i))]);
    show('crewlist', !!G.team); if (G.team) $('crewlist').replaceChildren(...G.team.map((t, k) => { const e = document.createElement('p'); e.textContent = `${G.team.length > 1 ? names[k] + ': ' : 'Balls used: '}${t.m.map(i => `${G.players[i].name} (${G.used[i]})`).join(', ')}`; return e; }), ...(G.team.length > 1 ? [small('The number is how many of that player’s balls were used.')] : []));
    $('tbl').replaceChildren(t); $('cardgo').dataset.peek = peek ? 1 : ''; text($('cardgo'), peek ? 'Back to the game' : last ? 'Play again' : G.pin ? 'Next shot' : 'Next hole'); show('quit', peek || last); show('card', true); save(); draw();
  }
  function cardGo(remote) { if ($('cardgo').dataset.peek && remote !== true) return show('card', false); if (G.phase === 'end') return start(); if (G.phase === 'card') { G.hi++; tee(); } }
  function goHome() { clearTimeout(auto); R = null; show('skip', false); $('fade').style.opacity = 0; Sound.drive(0); G = null; ball = null; saved = null; save(); show('card', false); show('play', false); show('tell', false); show('home', true); loadHole(course().tour); home(); push(); }

  // ---------- drawing the panels ----------
  let pull = null;
  // how the green lies between the ball and the hole
  const slope = () => { const s = Math.sin(S.dir), c = Math.cos(S.dir), b = me(), n = 8; let k = 0; for (let i = 1; i < n; i++) k -= P.lean(H, { x: b.x + s * S.dist * i / n, z: b.z + c * S.dist * i / n }, S.dir)[1] / (n - 1); const up = H.h(H.cup.x, H.cup.z) - H.h(b.x, b.z), u = Math.abs(up) > .12 ? up > 0 ? 'uphill, ' : 'downhill, ' : ''; return u + (Math.abs(k) < .003 ? u ? 'straight' : 'runs straight' : `breaks ${Math.abs(k) > .012 ? '' : 'a little '}${k > 0 ? 'right' : 'left'}`); };
  const lift = () => { const c = Math.round((H.h(H.cup.x, H.cup.z) - H.h(me().x, me().z)) * 100); return c ? `${Math.abs(c)} cm ${c > 0 ? 'up' : 'down'}` : 'level'; }; // how much higher the hole lies
  // how the ball lies on the slope, when it matters for the shot
  const stance = () => { if (disc() || S.putt || ['sand', 'tee'].includes(S.kind)) return ''; const [u, a] = P.lean(H, me(), S.dir); return Math.abs(u) < .07 && Math.abs(a) < .07 ? '' : Math.abs(u) >= Math.abs(a) ? u > 0 ? 'uphill lie' : 'downhill lie' : a > 0 ? 'curves left' : 'curves right'; };
  // how much harder the swing must be than from the fairway
  const tells = () => +set.power > 0; // may the player be told how hard to hit?
  const heavy = () => { const k = !disc() && !S.putt && ['rough', 'deep'].includes(S.kind) ? Math.round((1 / held() - 1) * 100) : 0; return !k ? '' : tells() ? `${P.called(H, S.kind)}: ${k}% harder` : P.called(H, S.kind); };
  const climb = () => { const b = me(), d = Math.round((disc() ? H.basketY : H.h(H.cup.x, H.cup.z)) - H.h(b.x, b.z)); return Math.abs(d) > 1 && cupD(b) > 25 ? `${Math.abs(d)} m ${d > 0 ? 'up' : 'down'}` : ''; };
  const tool = () => disc() ? Disc.DISCS[S.club] : P.CLUBS[stick()], learning = () => !S.putt && !(disc() ? who().sk[who().style] : who().sk.full);
  // the whole bag, longest first, with how far each goes from this lie
  const bag = () => disc() ? S.putt ? [] : Disc.DISCS.map((c, i) => `${c.name}, ${Math.round(Disc.full(i))} m`) : P.CLUBS.slice(0, P.PUTTER + 1).map((c, i) => i === P.PUTTER ? c.name : `${c.name}, ${Math.round(P.full(i, tells() ? held(i) : 1, 'fairway'))} m`);
  const verb = () => S.putt ? 'Putt' : disc() ? 'Throw' : 'Swing', asks = () => S.putt ? `Putt ${m1(P.puttM(S.need))} m` : `${verb()} about ${Math.round(S.need * 100)}%` + (disc() ? `, ${angle(S.hy).toLowerCase()}` : '');
  const faceOf = f => (f = Math.round(f), f ? `${Math.abs(f)}° ${f < 0 ? 'left' : 'right'}` : 'Square');
  function draw() {
    if (!G) return push(); const p = who(), b = me(), c = tool(), aimP = G.phase === 'aim', pickP = G.phase === 'pick', own = phoneOf(p.pid), n = phones(), d = cupD(b);
    text($('hole').children[0], G.pin ? `Shot ${G.hi + 1} of ${G.holes.length}` : `Hole ${G.hi + (G.phase === 'ride' && !R?.part ? 0 : 1)}, par ${H.par}`); text($('hole').children[1], `${H.name}, ${H.play} m`);
    $('wind').children[1].replaceChildren(Math.hypot(G.wind.x, G.wind.z).toFixed(0) + ' m/s', small(H.moon ? 'No air, no wind' : Weather.KINDS[G.wx.kind].name)); $('wind').children[0].style.transform = `rotate(${(Math.atan2(G.wind.x, G.wind.z) - S.dir) * 57.3}deg)`;
    show('codechip', !!(net && code)); text($('codechip').children[0], code);
    $('who').children[0].style.background = COLORS[p.c]; text($('who').children[1], G.pin ? p.name : pickP ? 'Which ball do you play?' : `${p.name}, ${G.team ? G.team.length > 1 ? `Team ${sideOf(G.cur) + 1} ` : 'team ' : ''}shot ${aimP ? b.n + 1 : G.team ? Math.max(1, team().done ? team().n : b.n) : b.n}`); $('dist').replaceChildren(...(pickP || G.phase === 'result' && (b.done || G.team && team().done) ? [] : [...(S.putt && aimP && !disc() ? [small(lift())] : climb() ? [small(climb())] : []), m1(d) + ' m']));
    show('views', aimP); show('vgrid', slopes()); for (const k of ['line', 'grid', 'power']) $('v' + k).setAttribute('aria-pressed', +set[k] > 0);
    show('aimui', aimP); show('after', G.phase === 'result'); show('again', !!G.last?.again); if (!['fly', 'wait', 'result'].includes(G.phase) || !G.last?.way) show('plane', false); $('bar').hidden = !aimP && !pickP && G.phase !== 'result'; show('picks', pickP);
    if (pickP) $('picks').replaceChildren(...choices(team()).map((i, k) => { const e = document.createElement('button'), dot = document.createElement('i'), s = document.createElement('span'), q = ballInfo(i); dot.style.background = COLORS[G.players[i].c]; s.append(q.name, small(q.at)); if (!k) { e.className = 'best'; s.append(small('Suggested')); } e.append(dot, s); e.onclick = () => G?.phase === 'pick' && take(i); return e; }));
    if (aimP) {
      const lie = held(), put = S.putt;
      $('clubn').replaceChildren(c.name, small(disc() ? c.hy ? `${Math.round(Disc.full(S.club))} m on hyzer` : `up to ${Math.round(Disc.full(S.club))} m` : put ? slope() : tells() ? `up to ${Math.round(P.full(stick(), lie, 'fairway'))} m` : `normally ${Math.round(P.full(stick(), 1, 'fairway'))} m`));
      fill('clubs', bag(), S.club);
      $('aimn').replaceChildren(S.off ? `${Math.abs(S.off)}° ${S.off < 0 ? 'left' : 'right'}` : S.side ? 'Out sideways' : S.target === H.cup ? disc() ? 'Basket' : 'At the pin' : 'Fairway', small([tells() && Math.abs(S.plays - S.dist) > 1.5 && !put ? `Plays ${Math.round(S.plays)} m` : disc() && S.kind === 'green' ? 'Circle' : heavy() || P.called(H, S.kind), stance()].filter(Boolean).join(', ')));
      show('meter', tells() || !n); meter('meter', tells() ? S.need : null, pull || 0, !tells() && !pull ? 'Your own judgement' : pull ? S.putt ? m1(P.puttM(pull)) + ' m' : Math.round(pull * 100) + '%' : asks(), most());
      show('discrow', disc() || shots()); show('style', disc()); $('angm').setAttribute('aria-label', disc() ? 'Less hyzer' : 'Lower shot'); $('angp').setAttribute('aria-label', disc() ? 'More hyzer' : 'Higher shot'); if (shots()) $('angn').replaceChildren(P.SHOTS[S.shot].name + ' shot', small(P.SHOTS[S.shot].say)); if (disc()) { text($('angn'), angle(S.hy)); $('angn').append(small(S.putt ? 'Keep it flat' : c.hy && S.hy < 10 ? 'Needs hyzer' : 'Angle')); $('style').replaceChildren(styleName(p), small(p.sk.hand > 0 ? 'Right-handed' : 'Left-handed')); }
      show('swing', motion.can && !n); text($('swing'), learning() ? `Take a full practice ${disc() ? 'throw' : 'swing'}` : `${verb()} with this phone`);
      text($('hint'), own ? `${p.name}, ${verb().toLowerCase()} with your phone.` : n ? `Any phone can ${verb().toLowerCase()} for ${p.name}.` : motion.can ? 'Or drag down on the course and flick up.' : `Drag down on the course, then flick up${disc() ? '' : ' through the ball'}.`);
      show('learn', (motion.on || n > 0) && !put); text($('learn'), learning() ? `Skip the practice ${disc() ? 'throw' : 'swing'}` : `Relearn ${disc() ? 'throwing' : 'swing'} speed`); show('hand', disc() && !own);
    }
    if (G.phase === 'result') {
      const L = G.last, tiles = L.putt ? [['Your strength', m1(L.m) + ' m'], ['Needed', m1(L.needM) + ' m'], [disc() ? 'Angle' : 'Face', disc() ? angle(L.hy) : faceOf(L.face)], ['km/h', Math.round(L.speed)]]
        : disc() ? [['Distance', m1(L.total) + ' m'], [L.style === 'fh' ? 'Forehand' : 'Backhand', angle(L.hy)], ['Height', m1(L.apex) + ' m'], ['Disc km/h', Math.round(L.speed)]] : [['Carry', m1(L.carry) + ' m'], ['Total', m1(L.total) + ' m'], ['Face', faceOf(L.face)], ['Ball km/h', Math.round(L.speed)]];
      $('tiles').replaceChildren(...tiles.map(([k, v]) => { const e = document.createElement('div'), q = document.createElement('b'); q.textContent = v; e.append(q, k); return e; }));
      text($('next'), over() ? 'Scorecard' : G.team && !team().done && !team().left.length ? 'Go to the ball' : G.team && !team().done ? `Next: ${G.players[team().left[0]].name}` : 'Next shot');
    }
    push();
  }
  const ballInfo = i => { const b = G.balls[i]; return { i, name: G.players[i].name, c: G.players[i].c, at: `${m1(cupD(b))} m left, ${P.called(H, H.surf(b.x, b.z)).toLowerCase()}` }; };
  // The other balls lying on the course: in a scramble what the team has hit from here, and where the other team is
  const others = () => G.balls.map((b, i) => ({ ...b, color: COLORS[G.players[i].c], i })).filter(b => b.i !== G.cur && b.n && !b.done && (!G.team || (sideOf(b.i) === sideOf(G.cur) ? b.hit && !b.pen : !G.team[sideOf(b.i)].done && G.team[sideOf(b.i)].m[0] === b.i)));
  let drawn = '';
  let dressing = null; // whose outfits are open
  function home() {
    const many = set.players.length, form = kind(many); if (form === 'two') evenly(set.players); show('forms', many > 1 && set.mode !== 'pin'); show('team-two', many > 3); $('formseg').style.gridTemplateColumns = `repeat(${many > 3 ? 3 : 2},1fr)`; for (const k of ['own', 'one', 'two']) $('team-' + k).setAttribute('aria-pressed', form === k);
    text($('formsay'), form === 'own' ? 'Everyone plays their own ball.' : form === 'one' ? 'You are one team. Everyone hits, then you all play on from the best ball.' : 'Team against team. Each team plays on from its best ball.');
    $('players').replaceChildren(...set.players.flatMap((p, i) => {
      const r = document.createElement('div'), d = document.createElement('i'), x = document.createElement('button'), on = phoneOf(p.pid); let n; r.className = 'row'; d.style.background = COLORS[p.c];
      if (p.pid) { n = document.createElement('div'); n.className = 'fill nm'; n.append(p.name, small(!on ? 'Phone dropped out' : (disc() ? p.sk.bh || p.sk.fh : p.sk.full) ? 'Ready' : 'Joined')); if (!on) r.style.opacity = .55; }
      else { n = document.createElement('input'); n.id = 'name' + i; n.value = p.name; n.maxLength = 12; n.setAttribute('aria-label', `Name of player ${i + 1}`); n.oninput = () => { p.name = n.value; typed = true; save(); }; n.onfocus = () => n.select(); }
      x.textContent = 'Remove'; x.onclick = () => { set.players.splice(set.players.indexOf(p), 1); const f = phoneOf(p.pid); if (f) { f.send({ t: 'bye' }); setTimeout(() => { f.close(); f.end(); }, 400); } save(); home(); push(); };
      const o = document.createElement('button'), pic = new Image(), f = fitOf(p); pic.src = `people/pick${f}.webp?v=${VERSION}`; pic.alt = ''; o.className = 'fit'; o.append(pic); o.setAttribute('aria-label', `${p.name} wears ${FITS[f]}. Change outfit`); o.setAttribute('aria-expanded', dressing === p); o.onclick = () => { dressing = dressing === p ? null : p; home(); };
      r.append(d, o, n); if (kind(set.players.length) === 'two') { const q = document.createElement('button'); q.textContent = `Team ${p.t + 1}`; q.setAttribute('aria-label', `${p.name} is in team ${p.t + 1}. Change team`); q.onclick = () => { p.t = 1 - p.t; save(); home(); }; r.append(q); } if (p.pid || !touch || set.players.length > 1) r.append(x); if (dressing !== p) return [r]; const w = document.createElement('div'); w.className = 'fits'; w.append(...fitPics(f, i => { p.fit = i; save(); home(); push(); })); return [r, w];
    }));
    show('add', set.players.length < MAX); $('course').value = set.course; for (const k of ['golf', 'disc']) $('sport-' + k).setAttribute('aria-pressed', set.sport === k); $('mode').value = set.mode; $('help').value = set.help; $('wx').value = set.wx; $('cart').value = set.cart; $('line').value = set.line; $('grid').value = set.grid; $('power').value = set.power; loud(); show('resume', !!saved); show('invite', !net); show('lobby', !!net); $('home').classList.toggle('open', !!net);
    $('tee').disabled = !ready().length; text($('tee'), ready().length ? 'Tee off' : 'Waiting for players');
    if (net) {
      text($('lcode'), code || '·····'); text($('lurl'), (location.host + location.pathname).replace(/\/(index\.html)?$/, '')); text($('lstate'), trouble || (code ? '' : 'Getting a code'));
      if (code && drawn !== code) { drawn = code; const q = qrcode(0, 'M'); q.addData(location.origin + location.pathname + '#' + code); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
    }
  }

  // ---------- this phone as the club, when there is no other phone ----------
  motion.onSwing = r => swung(r); let safe = false, warned = false;
  async function arm() {
    wake(); const r = await motion.start();
    if (r !== 'ok') { draw(); return note(r === 'denied' ? 'Motion was not allowed. Close this tab, open the page again and choose Allow. You can still drag and flick to hit.' : 'This browser does not pass on movement. If you opened the link inside another app, use Safari or Chrome. You can still drag and flick to hit.'); }
    if (!safe) { safe = true; draw(); return note('Clear two metres around you and grip the phone hard, with a wrist strap if you have one. Tap again when ready.'); }
    if (disc() && !warned) { warned = true; return note('Hold the phone flat like a disc and throw, but never let go of it. Use a wrist strap. Tap again when ready.'); }
    if (G?.phase === 'aim') sensor.arm(disc() ? S.putt ? 'toss' : 'throw' : S.putt ? 'putt' : 'swing', spinOf(who()));
  }
  function relearn() { if (G?.phase !== 'aim') return; const k = disc() ? who().style : 'full'; learnt(k, who().sk[k] ? null : disc() ? 900 : 1000); draw(); }

  // ---------- controls ----------
  const cv = $('view');
  cv.addEventListener('pointerdown', () => { wake(); if (G?.phase === 'result') nextTurn(); });
  flick(cv, { top: () => most(), ok: () => G?.phase === 'aim', pull: p => { pull = p; draw(); }, hit: swung });
  hold('aiml', () => setAim(-1)); hold('aimr', () => setAim(1)); $('clubm').onclick = () => setClub(-1); $('clubp').onclick = () => setClub(1); $('clubs').onchange = e => pickClub(+e.target.value);
  $('angm').onclick = () => setAngle(-1); $('angp').onclick = () => setAngle(1); $('style').onclick = setStyle; $('hand').onclick = () => { if (G?.phase === 'aim') { who().sk.hand *= -1; learnt('hand', who().sk.hand); line(null); draw(); } };
  for (const k of ['golf', 'disc']) $('sport-' + k).onclick = () => { set.sport = k; save(); loadHole(course().tour); home(); push(); };
  $('swing').onclick = arm; $('learn').onclick = relearn; $('next').onclick = nextTurn; $('again').onclick = again; $('cardgo').onclick = cardGo; $('quit').onclick = goHome;
  $('menu').onclick = () => { if (G.phase === 'aim' || G.phase === 'result') { clearTimeout(auto); card(1); } };
  $('add').onclick = () => { dressing = null; add(NAMES[set.players.length]); save(); home(); push(); }; $('invite').onclick = () => { wake(); openLobby(); };
  $('course').replaceChildren(...P.COURSES.map((c, i) => new Option(c.name, i))); $('course').onchange = e => { set.course = +e.target.value; save(); loadHole(course().tour); };
  $('cart').onchange = e => { set.cart = e.target.value; save(); }; $('skip').onclick = skipRide; cv.addEventListener('click', skipRide); addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') skipRide(); });
  for (const k of ['music', 'sound']) $(k).onchange = e => { set[k] = e.target.value; save(); wake(); loud(); }; $('mute').onclick = () => { set.music = +set.music ? '0' : '2'; save(); wake(); loud(); };
  // Browsers only play sound after a click or key press on this very page, so ask for one if the phones did everything
  const listen = () => { wake(); setTimeout(() => { Sound.ready(); loud(); hear(); show('soundon', false); }, 120); }; for (const e of ['pointerdown', 'keydown']) addEventListener(e, listen, { capture: true });
  motion.onArm = (on, s) => { Sound.hush(on); if (s !== 'done') view?.wind(s === 'back' ? 2 : on ? 1 : 0); };
  $('wx').onchange = e => { set.wx = e.target.value; save(); };
  for (const k of ['own', 'one', 'two']) $('team-' + k).onclick = () => { set.team = k; save(); home(); };
  $('mode').onchange = e => { set.mode = e.target.value; save(); home(); }; $('help').onchange = e => { set.help = e.target.value; set.line = +set.help ? '1' : '0'; $('line').value = set.line; save(); }; // None starts without the aim line
  for (const k of ['line', 'grid', 'power']) { $(k).onchange = e => { set[k] = e.target.value; save(); }; $('v' + k).onclick = () => flip(k); }
  $('tee').onclick = () => { wake(); if (typed && touch && !net) { save(); store.set('go', 1, sessionStorage); return location.reload(); } start(); }; // a fresh page, or an iPhone would offer to undo the typing when shaken
  $('resume').onclick = () => {
    wake(); G = saved; set.course = G.course; set.sport = G.sport; G.wx ||= Weather.begin(set.wx !== 'sun', G.players.length); if (G.wx.left === null) G.wx.left = Infinity; stayAwake(); loadHole(G.holes[G.hi]); sky(true); enter();
    if (G.phase === 'pick') return pick(); if (G.phase === 'card') return card(); if (G.phase === 'aim' || G.phase === 'fly' || G.phase === 'wait') return aim();
    ball = { ...me(), y: H.h(me().x, me().z), mode: 'stop' }; G.phase = 'result'; plan(); nextTurn();
  };
  addEventListener('keydown', e => { if (!G || /INPUT|SELECT/.test(e.target.tagName)) return; const f = { ArrowLeft: () => setAim(-1), ArrowRight: () => setAim(1), ArrowUp: () => setClub(1), ArrowDown: () => setClub(-1), g: () => slopes() && flip('grid'), l: () => G.phase === 'aim' && flip('line'), p: () => G.phase === 'aim' && flip('power') }[e.key]; if (f) { e.preventDefault(); f(); } });

  // ---------- main loop ----------
  let t0 = performance.now(), run = true;
  function heard() { while (ball.ev.length) { const e = ball.ev.shift(), k = e[1] >= 0 ? e[0] : e, on = H.surf(ball.x, ball.z); if (view && (k === 'water' || k === 'bounce' && (on === 'sand' || on === 'beach'))) view.spray(k === 'water' ? 'water' : 'sand', ball.x, ball.z, S.dir, k === 'water' ? 40 : 22); if (view && k === 'leaves') view.spray('leaves', ball.x, ball.z, S.dir, 14, ball.y, ball.leaf.kind); SFX[k]?.(k === 'tree' ? ball.hit?.kind : k === 'leaves' ? ball.leaf.kind : e[1] >= 0 ? e[1] : on); if (k === 'holed' || k === 'chains') navigator.vibrate?.([60, 40, 120]); } }
  // the last place on its way where the ball was over land and in bounds
  const dry = () => { if (!['water', 'out'].includes(H.surf(ball.x, ball.z))) ball.safe = { x: ball.x, z: ball.z }; };
  function advance(dt) {
    if (G?.phase === 'result' && fall) dropping(dt); if (G?.phase !== 'fly') return; if (ball.go) { ball.wait -= dt; if (ball.wait > 0) return; ball.go(); ball.go = null; }
    const fast = ball.mode === 'air' ? 1.45 : G.last.putt ? 1 : 1.6; let n = Math.max(1, Math.round(dt * fast * 240));
    if (ball.disc) { n = Math.max(1, Math.round(dt * (G.last.putt ? 1 : 1.25) * 120)); while (n-- && Disc.moving(ball)) { Disc.step(H, ball, 1 / 120, G.wind); if (n % 4 === 0) dry(); } }
    else while (n-- && P.moving(ball)) { P.step(H, ball, 1 / 240, G.wind); if (n % 6 === 0) dry(); }
    if (ball.mode === 'holed' && !ball.disc) { // it falls, a little slower than in life
      let on = true; for (let i = Math.max(1, Math.round(dt * .7 * 240)); i-- && on;) on = P.sink(H, ball, 1 / 240); heard(); if (on) return;
      Sound.tune('in'); G.phase = 'wait'; setTimeout(landed, 500); return;
    }
    heard();
    if (ball.mode === 'stop' && !ball.disc && !G.pin && cupD(ball) < GIMME() && lastUp()) { // close enough: it is tapped in, for one more shot
      const q = ball.tap ??= { t: -.65 }, d = cupD(ball); q.t += dt; if (q.t < 0) return; if (!q.on) { q.on = true; ball.close = true; SFX.putt(.1); }
      const v = 1.3, k = Math.min(1, v * dt / d); ball.vx = (H.cup.x - ball.x) / d * v; ball.vz = (H.cup.z - ball.z) / d * v; ball.x += (H.cup.x - ball.x) * k; ball.z += (H.cup.z - ball.z) * k; ball.y = H.h(ball.x, ball.z); if (cupD(ball) < P.CUP * .8) { ball.mode = 'holed'; SFX.holed(); } return;
    }
    if (!P.moving(ball)) { G.phase = 'wait'; setTimeout(landed, 450); }
  }
  // If the picture stutters for several seconds, draw less
  let slow = 0, count = 0, since = 0;
  function pace(ms) { if (document.hidden || ms <= 0 || ms > 3000) return; since += ms; count++; if (ms > 34) slow++; if (since < 4000) return; if (view && count > 3 && slow > count * .6 && (view.light || 0) < 3) view.lighten((view.light || 0) + 1); since = count = slow = 0; }
  function frame(t) { if (!run) return; requestAnimationFrame(frame); const real = t - t0, dt = Math.min(.1, real / 1000); t0 = t; pace(real); advance(dt); paint(dt); }
  // which kind of swing suits the shot
  function style() {
    const tee = !disc() && S.kind === 'tee' && S.club < 2; if (disc()) return { shot: S.putt ? 'toss' : who().style === 'fh' ? 'fh' : 'bh', lefty: who().sk.hand < 0, amp: 1, club: 0, tee, look: fitOf(who()) };
    const c = P.CLUBS[S.club], n = S.need, shot = S.putt ? 'putt' : S.kind === 'sand' ? 'bunker' : c.wedge ? S.shot === 1 ? 'chip' : S.shot === 2 ? 'flop' : n < .45 ? 'chip' : n < .88 ? 'pitch' : 'iron' : n < .42 ? 'chip' : S.club < 2 ? 'driver' : 'iron';
    return { shot, club: S.club, amp: S.putt ? clamp(P.puttM(n) / 12, .15, 1) : shot === 'chip' ? clamp(n / .6, .4, 1.2) : shot === 'pitch' ? clamp(n, .45, 1) : clamp((n - .25) / .65, .35, 1), lefty: false, tee, look: fitOf(who()) };
  }
  // The hole from above, in the corner
  function chart() {
    const on = !!G && ['aim', 'fly', 'wait', 'result', 'pick', 'ride'].includes(G.phase); show('map', on); if (!on) return; const c = G.phase === 'ride' ? view.cart.g.position : null, aim = G.phase === 'aim' && +set.line > 0, d = S.dist;
    document.documentElement.style.setProperty('--bar', ($('bar').hidden ? 0 : $('bar').offsetHeight) + 'px'); const pick = G.phase === 'pick';
    HoleMap.draw($('map').firstElementChild, H, { view, ball: ball && !c && !pick && ball.mode !== 'water' ? ball : null, color: COLORS[who().c], others: c ? [] : (pick ? choices(team()).map(i => ({ ...G.balls[i], color: COLORS[G.players[i].c] })) : others()).map(b => ({ x: b.x, z: b.z, color: b.color })), aim: !aim ? null : S.putt || !S.path?.length ? [[ball.x, ball.z], [ball.x + Math.sin(S.dir) * d, ball.z + Math.cos(S.dir) * d]] : [[ball.x, ball.z], ...S.path.map(q => [q[0], q[2]])], trail: ['fly', 'wait', 'result'].includes(G.phase) ? view.trail : [], cart: c ? [c.x, -c.z] : null });
  }
  function paint(dt) {
    if (!view || !H) return; riding(dt); const panel = G ? $('bar') : $('home').querySelector('.sheet'), wide = innerWidth > 900;
    view.pad = G ? (panel.hidden ? 0 : panel.offsetHeight) : wide ? 0 : Math.min(panel.offsetHeight * .8, innerHeight * .6);
    const hold = !!ball?.go && G?.phase === 'fly', m = !G ? 'tour' : G.phase === 'ride' && R ? 'ride' : hold ? 'aim' : G.phase === 'aim' ? 'aim' : G.phase === 'fly' ? 'fly' : G.phase === 'pick' ? 'pick' : 'rest', putt = G && ((m === 'aim' || m === 'pick') && !hold ? S.putt : G.last?.putt);
    view.frame(dt, { mode: m, ride: R, grid: +set.grid > 0, line: +set.line > 0, cart: G && carts(), kind: S.kind, hold, ...(G ? style() : {}), pull: m === 'aim' && !hold ? pull : 0, need: S.need, ball: G && ball, dir: S.dir, dist: S.dist, dist0: G && ball ? cupD(ball) : 5, putt, color: G ? COLORS[who().c] : '', wind: G?.wind, fly: ball?.t || 0, cut, path: S.path, bank: G ? -S.hy * spinOf(who()) : 0, spin: G ? spinOf(who()) : 1, fore: G ? who().style === 'fh' : false, others: G ? others() : [], picks: m === 'pick' ? choices(team()).map(i => ({ x: G.balls[i].x, z: G.balls[i].z, color: COLORS[G.players[i].c] })) : [] }); cut = false; chart();
  }

  loadHole(course().tour); home(); requestAnimationFrame(frame);
  if (!view) note(window.HD ? 'The HD version does not run on this device. Open the normal version instead.' : 'This browser cannot draw 3D graphics, so the course will not show.');
  if (!touch || store.get('code', sessionStorage)) openLobby();
  if (store.get('go', sessionStorage)) { store.set('go', null, sessionStorage); start(); }
  if (location.hostname === 'localhost') window.dev = { tee, get view() { return view; }, get G() { return G; }, get S() { return S; }, get H() { return H; }, get net() { return net; }, get ball() { return ball; }, sky, set, setAngle, setStyle, line, home, swung, advance, paint, plan, aim, nextTurn, loadHole, stop() { run = false; } };
}
