// A player's own phone. It shows whose turn it is and sends swings; the big screen decides everything else.
{
  const code = location.hash.slice(1).toUpperCase(), me = store.get('me') || {}; me.pid ??= Math.random().toString(36).slice(2) + Date.now().toString(36);
  let link = null, V = null, up = false, why = '', was = false, warned = false, label = '', since = -999, pulled = null, mine = null, swungAt = 0;
  const keep = () => store.set('me', me), send = d => link?.send(d);
  document.body.dataset.role = 'phone'; show('join', true);

  // Typing and swinging never happen on the same page load: iPhones answer a shake with "Undo typing".
  const named = !!me.name; show('askname', !named); show('askjoin', named); text($('jcode'), code);
  if (named) text($('joinas'), `Join as ${me.name}`);
  const setName = () => { me.name = $('myname').value.trim().slice(0, 12); if (!me.name) return $('myname').focus(); keep(); $('myname').blur(); location.reload(); };
  $('savename').onclick = setName; $('myname').onkeydown = e => { if (e.key === 'Enter') setName(); };
  $('rename').onclick = () => { delete me.name; keep(); location.reload(); };
  $('joinas').onclick = async () => {
    wake(); stayAwake(); const m = motion.start(); $('joinas').disabled = true; link = Net.join(code, () => ({ pid: me.pid, name: me.name, sk: me.sk || { full: me.full }, fit: me.fit }), { // iOS needs the motion request inside this tap
      up() { up = true; draw(); },
      down(w) { up = false; why = w; sensor.disarm(); draw(); },
      data(d) {
        if (d.t === 'bye') { link.stop(); link = null; V = null; why = d.why === 'full' ? 'full' : 'removed'; up = false; return draw(); }
        if (d.t !== 's') return; V = d; if (d.sk && typeof d.sk === 'object') { me.sk = d.sk; delete me.full; keep(); }
        const turn = d.ph === 'aim' && d.own; if (turn && !was) { SFX.turn(); navigator.vibrate?.([80, 60, 80]); } was = turn;
        if (sensor.state !== 'off' && !(d.mine && d.ph === 'aim') && d.ph !== 'lobby') sensor.disarm(); draw();
      },
    });
    const r = await m; show('join', false); show('club', true);
    if (r === 'denied') note('Motion was not allowed, so you will drag and flick to hit. To swing instead, close this tab, scan the code again and choose Allow.');
    else if (r === 'none') note('This browser does not pass on movement, so you will drag and flick to hit. If you opened the link inside another app, open it in Safari or Chrome instead.');
    draw();
  };

  const DOWN = {
    missing: ['No game found', 'Check that the big screen is open and shows this code: ' + code], blocked: ['Cannot get through', 'Put the phone on the same Wi-Fi as the screen. Guest and office networks may block this; a phone hotspot usually works.'],
    network: ['No connection', 'Trying again.'], closed: ['Reconnecting', 'Your place in the game is kept.'], browser: ['Not supported', 'Open the link in Safari or Chrome.'], full: ['The game is full', 'Eight players is the most.'], removed: ['You have left the game', 'Scan the code to join again.'],
  };
  function draw() {
    if ($('club').hidden) return; const b = $('cswing'), v = V, put = (h, s, on, idle) => { if (h !== label) { if (label.startsWith('Next')) since = performance.now(); label = h; } b.replaceChildren(h, small(s)); b.disabled = !on; b.classList.toggle('idle', !!idle); };
    const live = up && v, lobby = live && v.ph === 'lobby', aim = live && v.ph === 'aim', go = aim && v.mine, flicks = !motion.on;
    $('cwho').children[0].style.background = live ? COLORS[v.c] || '#fff' : 'transparent'; text($('cwho').children[1], live ? (lobby || !v.who ? me.name : v.own ? me.name : v.who) : me.name || ''); text($('cdist'), live && Number.isFinite(v.dist) ? m1(v.dist) + ' m' : '');
    const dg = live && v.sport === 'disc', sk = me.sk || {}, taught = dg ? sk.bh || sk.fh : sk.full, move = dg ? 'throw' : 'swing';
    show('cmeter', !!(go && (v.vp !== false || flicks))); show('cpicks', !!go); show('cdisc', !!(go && (dg || v.shot))); show('cviews', !!go); if (go) { text($('cline'), v.vl ? 'Hide aim line' : 'Show aim line'); show('cgrid', typeof v.vg === 'boolean'); text($('cgrid'), v.vg ? 'Hide grid' : 'Show grid'); show('cpower', typeof v.vp === 'boolean'); text($('cpower'), v.vp ? 'Hide strength' : 'Show strength'); } show('cstyle', !!dg); $('cangm').setAttribute('aria-label', dg ? 'Less hyzer' : 'Lower shot'); $('cangp').setAttribute('aria-label', dg ? 'More hyzer' : 'Higher shot'); show('chand', !!(dg && (lobby || go && v.own))); text($('chand'), sk.hand < 0 ? 'Left hand' : 'Right hand'); show('clearn', !!(go && v.own && !v.putt && motion.on && !v.learn)); show('cgo', !!(lobby && v.can)); show('cscore', !!(live && v.score)); text($('cscore'), live && v.score ? v.score : '');
    { const b = live && v.ph === 'pick' && v.mine && Array.isArray(v.balls) ? v.balls.slice(1) : []; show('cballs', b.length > 0); $('cballs').replaceChildren(...b.map(q => { const e = document.createElement('button'), s = document.createElement('small'); s.textContent = String(q.at); e.append(`${q.name}’s ball`, s); e.onclick = () => { if (performance.now() - since > 350) send({ t: 'ctl', k: 'ball', v: q.i }); }; return e; })); }
    if (mine && (!live || !['fly', 'wait', 'result', 'aim'].includes(v.ph) || aim && performance.now() - swungAt > 3000)) mine = null; if (!mine) show('cplane', false);
    show('cfits', !!lobby); if (lobby && $('cfits').dataset.now !== String(v.fit)) { $('cfits').dataset.now = v.fit; $('cfits').replaceChildren(...fitPics(v.fit, i => { me.fit = i; keep(); send({ t: 'ctl', k: 'fit', v: i }); })); }
    show('cagain', !!(live && v.ph === 'result' && v.redo));
    if (!up) { const d = DOWN[why] || ['Connecting', 'One moment.']; return put(...d, false); }
    if (!v) return put('Connecting', 'One moment.', false);
    if (lobby) return flicks ? put('You are in', 'Watch the big screen. When it is your turn, drag down here and flick up.', false) : put(taught ? 'You are in' : `Practice ${move}`, taught ? `Your ${move === 'throw' ? 'throwing' : 'swing'} speed is saved. Tap here to teach it again.` : `Tap, then make a full, comfortable ${move}. The game learns your speed.`, true);
    if (go) {
      const m = pulled && v.putt ? m1(25 * Math.pow(pulled, 1.7)) + ' m' : pulled ? Math.round(pulled * 100) + '%' : v.ask;
      if (flicks) put(v.putt ? 'Putt' : dg ? 'Throw' : 'Hit', dg ? 'Drag down here, then flick up.' : 'Drag down here, then flick up through the ball.', true);
      else put(v.learn ? `Practice ${move}` : v.putt ? 'Putt' : dg ? 'Throw' : 'Swing', (v.own ? '' : `Playing for ${v.who}. `) + (v.learn ? `Tap, then make a full, comfortable ${move}. The game learns your speed.` : (v.lay ? `${v.lay}. ` : '') + 'Tap, stand still, wait for the beep.'), true);
      meter('cmeter', v.vp === false ? null : clamp(+v.need || 0, 0, 1.1), pulled || 0, m || '', +v.top || 1.1); text($('cangn'), v.hy || ''); text($('cstyle'), v.style || '');
      text($('cclubn'), v.club); fill('cclubs', Array.isArray(v.bag) ? v.bag.map(String) : [], v.ci); return;
    }
    if (aim) return put(`${v.who} is up`, v.late ? 'You are in from the next game.' : 'Give them some room.', false);
    if (v.ph === 'result') return put('Next', [v.own ? '' : v.who + ':', v.say && v.say.replace(/[.!]?$/, m => m || '.'), v.line].filter(Boolean).join(' '), true, !v.own);
    if (v.ph === 'pick') { const b = Array.isArray(v.balls) ? v.balls : []; if (!v.mine || !b.length) return put(`${v.side} is choosing`, 'They pick which ball to play on from.', false); return put(`Play ${b[0].name}’s ball`, `Suggested. ${b[0].at}.`, true); }
    if (v.ph === 'ride') return put('Skip the ride', `On the way to ${v.next || 'the next hole'}.`, true);
    if (v.ph === 'card') return put('Next hole', 'The scorecard is on the big screen.', true);
    if (v.ph === 'end') return put('Play again', v.say || '', true);
    put('In play', 'Watch the big screen.', false);
  }

  $('cswing').onclick = () => { if (!up || !V || performance.now() - since < 350) return; // the button had just changed under the finger
    wake(); if (V.ph === 'lobby' || V.ph === 'aim' && V.mine) { if (!motion.on) return; const dg = V.sport === 'disc', aim = V.ph === 'aim'; if (dg && !warned) { warned = true; return note('Hold the phone flat like a disc and throw, but never let go of it. Use a wrist strap. Tap again when ready.'); } sensor.arm(dg ? aim && V.putt ? 'toss' : 'throw' : aim && V.putt ? 'putt' : 'swing', V.spin || (me.sk?.hand ?? 1)); } else if (V.ph !== 'aim') send({ t: 'ctl', k: 'next', ph: V.ph }); };
  motion.onArm = (on, s) => { send({ t: 'ctl', k: 'hush', v: on ? 1 : -1 }); if (s !== 'done') send({ t: 'ctl', k: 'pose', v: s === 'back' ? 2 : on ? 1 : 0 }); }; // the music steps back while someone concentrates
  motion.onSwing = r => { const w = !r.spin && V?.ph === 'aim' && !V.putt && !V.learn && SwingPath.clean(r); mine = w ? { ...w, face: r.face } : null; swungAt = performance.now(); if (mine) SwingPath.show($('cplane'), mine); send({ t: 'swing', speed: +r.speed.toFixed(1), face: +r.face.toFixed(1), ...(w ? { arc: w.arc, path: w.path, match: w.match, hand: w.hand, low: w.low } : {}), ...(r.spin ? { spin: r.spin, bank: +r.bank.toFixed(1), nose: +r.nose.toFixed(1) } : {}) }); };
  flick($('cswing'), { top: () => +V?.top || 1.1, ok: () => !motion.on && up && V?.ph === 'aim' && V.mine, pull: p => { pulled = p; draw(); }, hit: ({ p, face }) => send({ t: 'swing', p: +p.toFixed(3), face: +face.toFixed(1) }) });
  hold('caiml', () => send({ t: 'ctl', k: 'aim', v: -1 })); hold('caimr', () => send({ t: 'ctl', k: 'aim', v: 1 }));
  $('cagain').onclick = () => { if (performance.now() - since > 350) send({ t: 'ctl', k: 'again' }); };
  $('cline').onclick = () => send({ t: 'ctl', k: 'line' }); $('cgrid').onclick = () => send({ t: 'ctl', k: 'grid' }); $('cpower').onclick = () => send({ t: 'ctl', k: 'power' });
  $('cclubs').onchange = e => send({ t: 'ctl', k: 'pick', v: +e.target.value }); $('cclubm').onclick = () => send({ t: 'ctl', k: 'club', v: -1 }); $('cclubp').onclick = () => send({ t: 'ctl', k: 'club', v: 1 });
  $('cangm').onclick = () => send({ t: 'ctl', k: 'angle', v: -1 }); $('cangp').onclick = () => send({ t: 'ctl', k: 'angle', v: 1 }); $('cstyle').onclick = () => send({ t: 'ctl', k: 'style' }); $('chand').onclick = () => send({ t: 'ctl', k: 'hand' });
  $('clearn').onclick = () => send({ t: 'ctl', k: 'learn' }); $('cgo').onclick = () => send({ t: 'ctl', k: 'start' });
  $('cback').onclick = () => { send({ t: 'ctl', k: 'leave' }); setTimeout(() => { link?.stop(); location.href = location.pathname; }, 250); };
}
