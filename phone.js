// A player's own phone. It shows whose turn it is and sends swings; the big screen decides everything else.
{
  const code = location.hash.slice(1).toUpperCase(), me = store.get('me') || {}; me.pid ??= Math.random().toString(36).slice(2) + Date.now().toString(36);
  let link = null, V = null, up = false, why = '', was = false, pulled = null;
  const keep = () => store.set('me', me), send = d => link?.send(d);
  document.body.dataset.role = 'phone'; show('join', true);

  // Typing and swinging never happen on the same page load: iPhones answer a shake with "Undo typing".
  const named = !!me.name; show('askname', !named); show('askjoin', named); text($('jcode'), code);
  if (named) text($('joinas'), `Join as ${me.name}`);
  const setName = () => { me.name = $('myname').value.trim().slice(0, 12); if (!me.name) return $('myname').focus(); keep(); $('myname').blur(); location.reload(); };
  $('savename').onclick = setName; $('myname').onkeydown = e => { if (e.key === 'Enter') setName(); };
  $('rename').onclick = () => { delete me.name; keep(); location.reload(); };
  $('joinas').onclick = async () => {
    wake(); stayAwake(); const m = motion.start(); $('joinas').disabled = true; link = Net.join(code, () => ({ pid: me.pid, name: me.name, full: me.full || null }), { // iOS needs the motion request inside this tap
      up() { up = true; draw(); },
      down(w) { up = false; why = w; sensor.disarm(); draw(); },
      data(d) {
        if (d.t === 'bye') { link.stop(); link = null; V = null; why = d.why === 'full' ? 'full' : 'removed'; up = false; return draw(); }
        if (d.t !== 's') return; V = d; if (Number.isFinite(d.full) && d.full !== me.full) { me.full = d.full; keep(); }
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
    if ($('club').hidden) return; const b = $('cswing'), v = V, put = (h, s, on, idle) => { b.replaceChildren(h, small(s)); b.disabled = !on; b.classList.toggle('idle', !!idle); };
    const live = up && v, lobby = live && v.ph === 'lobby', aim = live && v.ph === 'aim', go = aim && v.mine, flicks = !motion.on;
    $('cwho').children[0].style.background = live ? COLORS[v.c] || '#fff' : 'transparent'; text($('cwho').children[1], live ? (lobby || !v.who ? me.name : v.own ? me.name : v.who) : me.name || ''); text($('cdist'), live && Number.isFinite(v.dist) ? m1(v.dist) + ' m' : '');
    for (const id of ['cmeter', 'cpicks']) show(id, !!go); show('clearn', !!(go && v.own && !v.putt && motion.on && !v.learn)); show('cgo', !!(lobby && v.can)); show('cscore', !!(live && v.score)); text($('cscore'), live && v.score ? v.score : '');
    if (!up) { const d = DOWN[why] || ['Connecting', 'One moment.']; return put(...d, false); }
    if (!v) return put('Connecting', 'One moment.', false);
    if (lobby) return flicks ? put('You are in', 'Watch the big screen. When it is your turn, drag down here and flick up.', false) : put(me.full ? 'You are in' : 'Practice swing', me.full ? 'Your swing speed is saved. Tap here to teach it again.' : 'Tap, then make a full, comfortable swing. The game learns your speed.', true);
    if (go) {
      if (flicks) { put(v.putt ? 'Putt' : 'Hit', 'Drag down here, then flick up through the ball.', true); meter('cmeter', clamp(v.need, 0, 1.1), pulled || 0, pulled ? Math.round(pulled * 100) + '%' : `About ${Math.round(v.need * 100)}%`); }
      else { put(v.learn ? 'Practice swing' : v.putt ? 'Putt' : 'Swing', (v.own ? '' : `Swinging for ${v.who}. `) + (v.learn ? 'Tap, then make a full, comfortable swing. The game learns your speed.' : 'Tap, stand still, wait for the beep.'), true); meter('cmeter', clamp(v.need, 0, 1.1), 0, `Swing about ${Math.round(v.need * 100)}%`); }
      text($('cclubn'), v.club); return;
    }
    if (aim) return put(`${v.who} is up`, v.late ? 'You are in from the next game.' : 'Give them some room.', false);
    if (v.ph === 'result') return put('Next', [v.own ? '' : v.who + ':', v.say && v.say.replace(/[.!]?$/, m => m || '.'), v.line].filter(Boolean).join(' '), true, !v.own);
    if (v.ph === 'card') return put('Next hole', 'The scorecard is on the big screen.', true);
    if (v.ph === 'end') return put('Play again', v.say || '', true);
    put('In play', 'Watch the big screen.', false);
  }

  $('cswing').onclick = () => { if (!up || !V) return; wake(); if (V.ph === 'lobby' || V.ph === 'aim' && V.mine) { if (motion.on) sensor.arm(V.ph === 'aim' && !!V.putt); } else if (V.ph !== 'aim') send({ t: 'ctl', k: 'next', ph: V.ph }); };
  motion.onSwing = r => send({ t: 'swing', speed: Math.round(r.speed), face: +r.face.toFixed(1) });
  flick($('cswing'), { ok: () => !motion.on && up && V?.ph === 'aim' && V.mine, pull: p => { pulled = p; draw(); }, hit: ({ p, face }) => send({ t: 'swing', p: +p.toFixed(3), face: +face.toFixed(1) }) });
  hold('caiml', () => send({ t: 'ctl', k: 'aim', v: -1 })); hold('caimr', () => send({ t: 'ctl', k: 'aim', v: 1 }));
  $('cclubm').onclick = () => send({ t: 'ctl', k: 'club', v: -1 }); $('cclubp').onclick = () => send({ t: 'ctl', k: 'club', v: 1 });
  $('clearn').onclick = () => send({ t: 'ctl', k: 'learn' }); $('cgo').onclick = () => send({ t: 'ctl', k: 'start' });
  $('cback').onclick = () => { send({ t: 'ctl', k: 'leave' }); setTimeout(() => { link?.stop(); location.href = location.pathname; }, 250); };
}
