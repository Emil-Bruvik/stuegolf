// The big screen: course, turns, scores, and who may swing. Also works alone on one phone that is passed around.
{
  const P = Phys, NAMES = ['Player 1', 'Player 2', 'Player 3', 'Player 4', 'Player 5', 'Player 6', 'Player 7', 'Player 8'], MAX = 8;
  document.body.dataset.role = 'screen'; show('home', true);

  // ---------- players, settings, saved round ----------
  // A player: { name, full: learned swing speed or null, c: colour number, pid: their phone or null }
  let set = { players: [], mode: '3', help: '2', course: 0 }, G = null, typed = false, saved = store.get('round');
  { const d = store.get('set'); if (d) set = { ...set, ...d }; }
  const freeC = () => COLORS.findIndex((_, i) => !set.players.some(p => p.c === i));
  const add = (name, pid = null, full = null) => { const p = { name, pid, full, c: freeC() }; set.players.push(p); return p; };
  if (touch && !set.players.length) add(NAMES[0]);
  if (!P.COURSES[set.course]) set.course = 0; if (saved && !P.COURSES[saved.course ??= 0]) saved = null;
  const save = () => { store.set('set', { ...set, players: set.players.filter(p => !p.pid) }); store.set('round', G && G.phase !== 'end' ? G : null); };

  // ---------- scene ----------
  let view = null, H = null, ball = null, cut = true;
  try { view = new Scene3D($('view')); } catch (e) { console.error(e); }
  const course = () => P.COURSES[G ? G.course : set.course];
  const loadHole = i => { H = P.build(i, G ? G.course : set.course); view?.load(H); cut = true; };

  // ---------- one shot: where to aim, which club, how hard ----------
  const S = { dir: 0, club: 0, target: null, dist: 0, need: 1, kind: 'tee', off: 0, plays: 0 };
  const me = () => G.balls[G.cur], who = () => G.players[G.cur], cupD = b => Math.hypot(H.cup.x - b.x, H.cup.z - b.z);
  function plan() {
    const b = me(), d = cupD(b); S.kind = H.surf(b.x, b.z); if (S.kind === 'water' || S.kind === 'out') S.kind = 'rough'; S.off = 0;
    const lie = P.SURF[S.kind].lie, first = S.kind === 'tee' ? 0 : S.kind === 'sand' ? 2 : 1, far = P.full(first, lie, 'fairway');
    S.target = H.cup;
    if (d > far) { // cannot get there: play along the fairway
      let best = 1e9; for (const p of H.line) { const e = Math.hypot(p[0] - b.x, p[1] - b.z); if (p[1] > b.z && Math.abs(e - far * .97) < best) { best = Math.abs(e - far * .97); S.target = { x: p[0], z: p[1] }; } }
    }
    S.dist = Math.hypot(S.target.x - b.x, S.target.z - b.z); S.dir = Math.atan2(S.target.x - b.x, S.target.z - b.z);
    S.plays = S.kind === 'green' ? S.dist : Math.max(3, S.dist + H.h(S.target.x, S.target.z) - H.h(b.x, b.z)); // uphill plays longer, downhill shorter
    if (S.kind === 'green') S.club = P.PUTTER; else { S.club = first; for (let c = first; c < P.PUTTER; c++) if (P.full(c, lie, S.target === H.cup ? 'green' : 'fairway') >= S.plays * 1.02) S.club = c; }
    calc();
  }
  function calc() { const t = S.club === P.PUTTER ? 'green' : H.surf(S.target.x, S.target.z); S.need = P.need(S.club, S.club === P.PUTTER ? S.dist : S.plays, P.SURF[S.kind].lie, t === 'green' ? 'green' : 'fairway'); }
  function setClub(v) { if (G?.phase !== 'aim') return; S.club = clamp(S.club - v, 0, P.PUTTER); calc(); draw(); }
  function setAim(v) { if (G?.phase !== 'aim') return; const u = S.club === P.PUTTER ? .5 : 1.5; S.off += v * u; S.dir += v * u * Math.PI / 180; draw(); }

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
        const name = String(d.name || '').replace(/\s+/g, ' ').trim().slice(0, 12) || 'Guest', full = Number.isFinite(d.full) ? clamp(d.full, 350, 2000) : null;
        let p = set.players.find(q => q.pid === f.pid);
        if (!p) { if (set.players.length >= MAX) { f.send({ t: 'bye', why: 'full' }); setTimeout(() => f.close(), 500); return; } p = add(name, f.pid, full); SFX.join(); }
        p.name = name; p.full ??= full; const q = G?.players.find(q => q.pid === f.pid); if (q) { q.name = name; q.full ??= full; }
        home(); draw();
      },
      data(f, d) {
        if (d.t === 'swing') {
          const face = Number.isFinite(d.face) ? clamp(d.face, -45, 45) : 0;
          if (Number.isFinite(d.p)) { if (G?.phase === 'aim' && may(f.pid)) swung({ p: clamp(d.p, 0, 1.1), face }); }
          else if (Number.isFinite(d.speed)) { const speed = clamp(d.speed, 0, 2500); if (!G) { const p = set.players.find(q => q.pid === f.pid); if (p) { p.full = clamp(speed, 350, 2000); SFX.join(); home(); push(); } } else if (G.phase === 'aim' && may(f.pid)) swung({ speed, face }); }
        } else if (d.t === 'ctl') {
          const v = d.v > 0 ? 1 : -1;
          if (d.k === 'leave') { set.players = set.players.filter(p => p.pid !== f.pid); f.close(); f.end(); }
          else if (d.k === 'start') { if (!G && ready().length) start(); }
          else if (d.k === 'next') { if (G && d.ph === G.phase) G.phase === 'result' ? nextTurn() : (G.phase === 'card' || G.phase === 'end') && cardGo(true); }
          else if (G?.phase === 'aim' && may(f.pid)) { if (d.k === 'aim') setAim(v); if (d.k === 'club') setClub(v); if (d.k === 'learn') relearn(); }
        }
      },
      gone() { home(); draw(); },
    });
    home();
  }
  function push() { // every phone gets its own view of the game
    if (!net) return; const L = G?.last;
    for (const f of net.phones) {
      if (!f.pid) continue; const p = (G?.players || set.players).find(q => q.pid === f.pid), mine = p || set.players.find(q => q.pid === f.pid), i = G ? G.players.indexOf(p) : -1;
      if (!mine) { f.send({ t: 'bye' }); continue; }
      f.send(!G ? { t: 's', ph: 'lobby', c: mine.c, full: mine.full, can: ready().length > 0 } : {
        t: 's', ph: G.phase === 'wait' ? 'fly' : G.phase, c: who().c, full: mine.full, late: i < 0, who: who().name, own: who().pid === f.pid, mine: may(f.pid), club: P.CLUBS[S.club].name, putt: S.club === P.PUTTER, need: +S.need.toFixed(3), learn: learning(),
        dist: G.phase === 'aim' || G.phase === 'result' && !me().done ? +cupD(me()).toFixed(1) : null, say: G.phase === 'end' ? $('card').querySelector('h2').textContent : L?.say || '', line: L && G.phase === 'result' ? (L.putt ? `Strength ${Math.round(L.raw * 100)}%.` : `Carry ${m1(L.carry)} m.`) + ` Face ${faceOf(L.face).toLowerCase()}.` : '', score: i >= 0 ? `You: ${vs(i)}` : '',
      });
    }
  }

  // ---------- the round ----------
  let auto = 0;
  function start() {
    const list = ready(); if (!list.length) return; if (G) set.course = G.course; const pin = set.mode === 'pin'; list.forEach((p, i) => p.name = p.name.trim() || NAMES[i]);
    G = { pin, course: set.course, players: list.map(p => ({ ...p })), holes: pin ? P.COURSES[set.course].pin : [...Array(+set.mode).keys()], hi: 0, cur: 0, phase: 'aim', scores: list.map(() => []), balls: [], wind: null, last: null };
    stayAwake(); enter(); tee();
  }
  function enter() { show('home', false); show('card', false); show('play', true); }
  function tee() {
    loadHole(G.holes[G.hi]); const a = Math.random() * 6.28, v = Math.random() * 4.2;
    G.wind = { x: Math.sin(a) * v, z: Math.cos(a) * v }; G.balls = G.players.map(() => ({ x: 0, z: 0, n: 0, done: false })); G.cur = G.hi % G.players.length; aim();
  }
  function aim() {
    clearTimeout(auto); G.phase = 'aim'; const b = me(); ball = { x: b.x, z: b.z, y: H.h(b.x, b.z), mode: 'stop' }; plan(); show('card', false); show('tell', false); cut = true; save(); draw();
  }
  function nextTurn() {
    clearTimeout(auto); if (G?.phase !== 'result') return;
    const n = G.players.length, order = G.players.map((_, i) => (G.hi + i) % n), open = order.filter(i => !G.balls[i].done);
    if (!open.length) return card();
    G.cur = open.find(i => !G.balls[i].n) ?? open.reduce((a, i) => cupD(G.balls[i]) > cupD(G.balls[a]) ? i : a); aim();
  }

  // speed in degrees per second from a phone, or p straight from a flick
  function learnt(full) { const p = who(), q = p.pid && set.players.find(q => q.pid === p.pid); p.full = full; if (q) q.full = full; save(); draw(); }
  function swung({ speed, face, p }) {
    if (!G || G.phase !== 'aim') return;
    const pl = who(), putt = S.club === P.PUTTER, help = +set.help;
    if (p === undefined) {
      if (learning()) { learnt(clamp(speed, 350, 2000)); SFX.join(); text($('tell').firstElementChild, 'Speed learned. Next one counts.'); show('tell', true); setTimeout(() => { if (G?.phase === 'aim') show('tell', false); }, 2600); return; }
      p = speed / ((pl.full || 1000) * (putt ? .45 : 1));
    }
    p = clamp(p, .04, 1.1); const raw = p;
    if (Math.abs(p - S.need) < .28) p += (S.need - p) * [0, .3, .6][help];
    const f = face * (putt ? [.35, .18, .08][help] : [1, .5, .25][help]), b = me(), lie = P.SURF[S.kind].lie;
    b.n++; G.phase = 'fly'; ball = P.strike(H, b, S.dir, p, f, S.club, lie); ball.start = { x: b.x, z: b.z, kind: S.kind }; show('tell', false);
    G.last = { raw, face, speed: P.CLUBS[S.club].v * p * lie * 3.6, putt }; view?.swing(); (putt ? SFX.putt : SFX.hit)(p); draw();
  }

  function landed() {
    if (G?.phase !== 'wait') return;
    const b = me(), par = H.par, L = G.last, m = ball.mode, s = ball.start; let say = '';
    L.carry = ball.carry || 0; L.total = Math.hypot(ball.x - s.x, ball.z - s.z); L.apex = ball.apex;
    if (m === 'holed') { b.done = true; b.x = H.cup.x; b.z = H.cup.z; b.left = 0; }
    else if (m === 'water' || m === 'out') { say = m === 'out' ? 'Out of bounds' : 'Splash!'; if (!G.pin) b.n++; }
    else { b.x = ball.x; b.z = ball.z; }
    if (G.pin) { b.done = true; b.left = m === 'water' || m === 'out' ? 50 : Math.min(50, b.left ?? cupD(b)); G.scores[G.cur][G.hi] = b.left; say = m === 'holed' ? 'Hole in one!' : say || `${m1(b.left)} m from the pin`; }
    else {
      if (m === 'stop') {
        const d = cupD(b), k = H.surf(b.x, b.z);
        if (d < .6) { b.n++; b.done = true; } else say = k === 'green' ? (L.putt ? `${m1(d)} m left` : 'On the green') : P.SURF[k].name;
      }
      if (!b.done && b.n >= par + 5) { b.n = par + 5; b.done = true; say = 'Picked up'; }
      if (b.done) { G.scores[G.cur][G.hi] = b.n; if (say !== 'Picked up') { const r = b.n - par; say = b.n === 1 ? 'Hole in one!' : r <= -3 ? 'Albatross!' : ['Eagle!', 'Birdie!', 'Par', 'Bogey', 'Double bogey'][r + 2] || `${b.n} shots`; } }
    }
    L.say = say; G.phase = 'result'; text($('tell').firstElementChild, say); show('tell', true); save(); draw();
    if (phones()) auto = setTimeout(nextTurn, 7000); // nobody has to walk to the screen
  }

  const vs = i => { const s = G.scores[i], pts = s.reduce((a, v) => a + (v || 0), 0); return G.pin ? m1(pts) + ' m' : (d => d > 0 ? '+' + d : d === 0 ? 'Even' : '−' + -d)(pts - s.reduce((a, v, k) => a + (v ? course().holes[G.holes[k]].par : 0), 0)); };
  function card(peek) {
    const last = G.hi === G.holes.length - 1, box = $('card'), over = !peek && last || G.phase === 'end'; if (!peek) G.phase = last ? 'end' : 'card';
    const sum = G.players.map((p, i) => G.scores[i].reduce((a, v) => a + (v || 0), 0)), lo = Math.min(...sum), win = G.players.filter((p, i) => sum[i] === lo).map(p => p.name);
    text(box.querySelector('h2'), over ? (G.players.length > 1 ? (win.length > 1 ? `${win.join(' and ')} tie` : `${win[0]} wins`) : G.pin ? `${m1(sum[0])} m in total` : `Round done: ${sum[0]}`) : 'Scorecard');
    const t = document.createElement('table'), row = (sec, cells, tag = 'td') => { const r = sec.insertRow(); cells.forEach(c => { const e = document.createElement(tag), o = c?.v !== undefined ? c : { v: c }; e.textContent = o.v; if (o.c) e.className = o.c; r.append(e); }); };
    row(t.createTHead(), [G.pin ? 'Shot' : 'Hole', ...(G.pin ? [] : ['Par']), ...G.players.map(p => p.name)], 'th');
    const body = t.createTBody(); G.holes.forEach((h, k) => row(body, [k + 1, ...(G.pin ? [] : [course().holes[h].par]), ...G.players.map((p, i) => { const v = G.scores[i][k]; return { v: v == null ? '' : G.pin ? m1(v) : v, c: !G.pin && v && v < course().holes[h].par ? 'under' : '' }; })]));
    row(t.createTFoot(), [G.pin ? 'Metres' : 'To par', ...(G.pin ? [] : ['']), ...G.players.map((p, i) => vs(i))]);
    $('tbl').replaceChildren(t); $('cardgo').dataset.peek = peek ? 1 : ''; text($('cardgo'), peek ? 'Back to the game' : last ? 'Play again' : G.pin ? 'Next shot' : 'Next hole'); show('quit', peek || last); show('card', true); save(); draw();
  }
  function cardGo(remote) { if ($('cardgo').dataset.peek && remote !== true) return show('card', false); if (G.phase === 'end') return start(); if (G.phase === 'card') { G.hi++; tee(); } }
  function goHome() { clearTimeout(auto); G = null; ball = null; saved = null; save(); show('card', false); show('play', false); show('tell', false); show('home', true); loadHole(course().tour); home(); push(); }

  // ---------- drawing the panels ----------
  let pull = null;
  const slope = () => { const s = Math.sin(S.dir), c = Math.cos(S.dir), k = -(H.tilt[0] * c - H.tilt[1] * s); return Math.abs(k) < .003 ? 'runs straight' : `breaks ${Math.abs(k) > .012 ? '' : 'a little '}${k > 0 ? 'right' : 'left'}`; };
  const learning = () => !who().full && S.club !== P.PUTTER, faceOf = f => (f = Math.round(f), f ? `${Math.abs(f)}° ${f < 0 ? 'left' : 'right'}` : 'Square');
  function draw() {
    if (!G) return push(); const p = who(), b = me(), c = P.CLUBS[S.club], aimP = G.phase === 'aim', own = phoneOf(p.pid), n = phones(), d = cupD(b);
    text($('hole').children[0], G.pin ? `Shot ${G.hi + 1} of ${G.holes.length}` : `Hole ${G.hi + 1}, par ${H.par}`); text($('hole').children[1], `${H.name}, ${H.play} m`);
    text($('wind').children[1], Math.hypot(G.wind.x, G.wind.z).toFixed(0) + ' m/s'); $('wind').children[0].style.transform = `rotate(${(Math.atan2(G.wind.x, G.wind.z) - S.dir) * 57.3}deg)`;
    show('codechip', !!(net && code)); text($('codechip').children[0], code);
    $('who').children[0].style.background = COLORS[p.c]; text($('who').children[1], G.pin ? p.name : `${p.name}, shot ${b.n + (aimP ? 1 : 0)}`); text($('dist'), G.phase === 'result' && b.done ? '' : m1(d) + ' m');
    show('aimui', aimP); show('after', G.phase === 'result'); $('bar').hidden = !aimP && G.phase !== 'result';
    if (aimP) {
      const lie = P.SURF[S.kind].lie, put = S.club === P.PUTTER;
      $('clubn').replaceChildren(c.name, small(put ? slope() : `up to ${Math.round(P.full(S.club, lie, 'fairway'))} m`));
      $('aimn').replaceChildren(S.off ? `${Math.abs(S.off)}° ${S.off < 0 ? 'left' : 'right'}` : S.target === H.cup ? 'At the pin' : 'Fairway', small(P.SURF[S.kind].name + (Math.abs(S.plays - S.dist) > 1.5 && !put ? `, plays ${Math.round(S.plays)} m` : '')));
      meter('meter', S.need, pull || 0, pull ? Math.round(pull * 100) + '%' : `Swing about ${Math.round(S.need * 100)}%`);
      show('swing', motion.can && !n); text($('swing'), learning() ? 'Take a full practice swing' : put ? 'Putt with this phone' : 'Swing with this phone');
      text($('hint'), own ? `${p.name}, swing with your phone.` : n ? `Any phone can swing for ${p.name}.` : motion.can ? 'Or drag down on the course and flick up.' : 'Drag down on the course, then flick up through the ball.');
      show('learn', (motion.on || n > 0) && !put); text($('learn'), learning() ? 'Skip the practice swing' : 'Relearn swing speed');
    }
    if (G.phase === 'result') {
      const L = G.last, tiles = [L.putt ? ['Strength', Math.round(L.raw * 100) + '%'] : ['Carry', m1(L.carry) + ' m'], [L.putt ? 'Rolled' : 'Total', m1(L.total) + ' m'], ['Face', faceOf(L.face)], ['Ball km/h', Math.round(L.speed)]];
      $('tiles').replaceChildren(...tiles.map(([k, v]) => { const e = document.createElement('div'), q = document.createElement('b'); q.textContent = v; e.append(q, k); return e; }));
      text($('next'), G.balls.every(x => x.done) ? 'Scorecard' : 'Next shot');
    }
    push();
  }
  let drawn = '';
  function home() {
    $('players').replaceChildren(...set.players.map((p, i) => {
      const r = document.createElement('div'), d = document.createElement('i'), x = document.createElement('button'), on = phoneOf(p.pid); let n; r.className = 'row'; d.style.background = COLORS[p.c];
      if (p.pid) { n = document.createElement('div'); n.className = 'fill nm'; n.append(p.name, small(!on ? 'Phone dropped out' : p.full ? 'Ready' : 'Joined')); if (!on) r.style.opacity = .55; }
      else { n = document.createElement('input'); n.id = 'name' + i; n.value = p.name; n.maxLength = 12; n.setAttribute('aria-label', `Name of player ${i + 1}`); n.oninput = () => { p.name = n.value; typed = true; save(); }; n.onfocus = () => n.select(); }
      x.textContent = 'Remove'; x.onclick = () => { set.players.splice(set.players.indexOf(p), 1); const f = phoneOf(p.pid); if (f) { f.send({ t: 'bye' }); setTimeout(() => { f.close(); f.end(); }, 400); } save(); home(); push(); };
      r.append(d, n); if (p.pid || !touch || set.players.length > 1) r.append(x); return r;
    }));
    show('add', set.players.length < MAX); $('course').value = set.course; $('mode').value = set.mode; $('help').value = set.help; show('resume', !!saved); show('invite', !net); show('lobby', !!net); $('home').classList.toggle('open', !!net);
    $('tee').disabled = !ready().length; text($('tee'), ready().length ? 'Tee off' : 'Waiting for players');
    if (net) {
      text($('lcode'), code || '·····'); text($('lurl'), (location.host + location.pathname).replace(/\/(index\.html)?$/, '')); text($('lstate'), trouble || (code ? '' : 'Getting a code'));
      if (code && drawn !== code) { drawn = code; const q = qrcode(0, 'M'); q.addData(location.origin + location.pathname + '#' + code); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
    }
  }

  // ---------- this phone as the club, when there is no other phone ----------
  motion.onSwing = r => swung(r); let safe = false;
  async function arm() {
    wake(); const r = await motion.start();
    if (r !== 'ok') { draw(); return note(r === 'denied' ? 'Motion was not allowed. Close this tab, open the page again and choose Allow. You can still drag and flick to hit.' : 'This browser does not pass on movement. If you opened the link inside another app, use Safari or Chrome. You can still drag and flick to hit.'); }
    if (!safe) { safe = true; draw(); return note('Clear two metres around you and grip the phone hard, with a wrist strap if you have one. Tap again when ready.'); }
    if (G?.phase === 'aim') sensor.arm(S.club === P.PUTTER);
  }
  function relearn() { if (G?.phase === 'aim') learnt(who().full ? null : 1000); }

  // ---------- controls ----------
  const cv = $('view');
  cv.addEventListener('pointerdown', () => { wake(); if (G?.phase === 'result') nextTurn(); });
  flick(cv, { ok: () => G?.phase === 'aim', pull: p => { pull = p; draw(); }, hit: swung });
  hold('aiml', () => setAim(-1)); hold('aimr', () => setAim(1)); $('clubm').onclick = () => setClub(-1); $('clubp').onclick = () => setClub(1);
  $('swing').onclick = arm; $('learn').onclick = relearn; $('next').onclick = nextTurn; $('cardgo').onclick = cardGo; $('quit').onclick = goHome;
  $('menu').onclick = () => { if (G.phase === 'aim' || G.phase === 'result') { clearTimeout(auto); card(1); } };
  $('add').onclick = () => { add(NAMES[set.players.length]); save(); home(); push(); }; $('invite').onclick = () => { wake(); openLobby(); };
  $('course').replaceChildren(...P.COURSES.map((c, i) => new Option(c.name, i))); $('course').onchange = e => { set.course = +e.target.value; save(); loadHole(course().tour); };
  $('mode').onchange = e => { set.mode = e.target.value; save(); }; $('help').onchange = e => { set.help = e.target.value; save(); };
  $('tee').onclick = () => { wake(); if (typed && touch && !net) { save(); store.set('go', 1, sessionStorage); return location.reload(); } start(); }; // a fresh page, or an iPhone would offer to undo the typing when shaken
  $('resume').onclick = () => {
    wake(); G = saved; set.course = G.course; stayAwake(); loadHole(G.holes[G.hi]); enter();
    if (G.phase === 'card') return card(); if (G.phase === 'aim' || G.phase === 'fly' || G.phase === 'wait') return aim();
    ball = { ...me(), y: H.h(me().x, me().z), mode: 'stop' }; G.phase = 'result'; plan(); nextTurn();
  };
  addEventListener('keydown', e => { if (!G || /INPUT|SELECT/.test(e.target.tagName)) return; const f = { ArrowLeft: () => setAim(-1), ArrowRight: () => setAim(1), ArrowUp: () => setClub(1), ArrowDown: () => setClub(-1) }[e.key]; if (f) { e.preventDefault(); f(); } });

  // ---------- main loop ----------
  let t0 = performance.now(), run = true;
  function advance(dt) {
    if (G?.phase !== 'fly') return; const fast = ball.mode === 'air' ? 1.45 : G.last.putt ? 1 : 1.6; let n = Math.max(1, Math.round(dt * fast * 240));
    while (n-- && P.moving(ball)) P.step(H, ball, 1 / 240, G.wind);
    while (ball.ev.length) { const k = ball.ev.shift(); SFX[k]?.(); if (k === 'holed') navigator.vibrate?.([60, 40, 120]); }
    if (!P.moving(ball)) { G.phase = 'wait'; setTimeout(landed, 450); }
  }
  function frame(t) { if (!run) return; requestAnimationFrame(frame); const dt = Math.min(.05, (t - t0) / 1000); t0 = t; advance(dt); paint(dt); }
  function paint(dt) {
    if (!view || !H) return; const panel = G ? $('bar') : $('home').querySelector('.sheet'), wide = innerWidth > 900;
    view.pad = G ? (panel.hidden ? 0 : panel.offsetHeight) : wide ? 0 : Math.min(panel.offsetHeight * .8, innerHeight * .6);
    const m = !G ? 'tour' : G.phase === 'aim' ? 'aim' : G.phase === 'fly' ? 'fly' : 'rest', putt = G && (m === 'aim' ? S.club === P.PUTTER : G.last?.putt);
    view.frame(dt, { mode: m, ball: G && ball, dir: S.dir, dist: S.dist, dist0: G && ball ? cupD(ball) : 5, putt, color: G ? COLORS[who().c] : '', wind: G?.wind, fly: ball?.t || 0, cut, others: G ? G.balls.map((b, i) => ({ ...b, color: COLORS[G.players[i].c], i })).filter(b => b.i !== G.cur && b.n && !b.done) : [] }); cut = false;
  }

  loadHole(course().tour); home(); requestAnimationFrame(frame);
  if (!view) note('This browser cannot draw 3D graphics, so the course will not show.');
  if (!touch || store.get('code', sessionStorage)) openLobby();
  if (store.get('go', sessionStorage)) { store.set('go', null, sessionStorage); start(); }
  if (location.hostname === 'localhost') window.dev = { get G() { return G; }, get S() { return S; }, get H() { return H; }, get net() { return net; }, set, swung, advance, paint, plan, aim, nextTurn, loadHole, stop() { run = false; } };
}
