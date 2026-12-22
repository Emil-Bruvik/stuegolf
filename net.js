// Phones and screen talk directly to each other (WebRTC). A public PeerJS server only introduces them.
const Net = (() => {
  const PRE = 'stuegolf-no-', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', QUIET = 20000;
  const dev = location.hostname === 'localhost' ? { host: 'localhost', port: 9000, path: '/' } : {};
  const newCode = () => [...crypto.getRandomValues(new Uint8Array(5))].map(v => ABC[v % ABC.length]).join('');
  const valid = s => new RegExp(`^[${ABC}]{5}$`).test(s);

  // The big screen. on: { open(code), hello(phone, data), data(phone, data), gone(phone), trouble(text) }
  function host(on) {
    const phones = new Set(); let code = store.get('code', sessionStorage), peer, tries = 0, wait;
    if (!code || !valid(code)) code = newCode();
    const begin = () => {
      peer = new Peer(PRE + code, dev);
      peer.on('open', () => { tries = 0; store.set('code', code, sessionStorage); on.open(code); });
      peer.on('connection', c => {
        const ph = { c, pid: null, seen: Date.now(), send: d => { if (c.open) c.send(d); }, close: () => c.close() };
        c.on('open', () => phones.add(ph));
        c.on('data', d => { ph.seen = Date.now(); if (!d || typeof d !== 'object') return; if (d.t === 'hi') { if (typeof d.pid === 'string' && d.pid.length < 40) { ph.pid = d.pid; on.hello(ph, d); } } else if (ph.pid && d.t !== 'ping') on.data(ph, d); });
        const end = () => { if (phones.delete(ph)) on.gone(ph); }; c.on('close', end); c.on('error', end); ph.end = end;
      });
      peer.on('disconnected', () => { clearTimeout(wait); wait = setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 2500); });
      peer.on('error', e => {
        if (e.type === 'unavailable-id') { peer.destroy(); if (++tries > 4) { code = newCode(); tries = 0; } setTimeout(begin, 2500); } // an old tab may still hold the code just after a reload
        else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) { on.trouble('Cannot reach the join service. Trying again.'); if (!peer.open) { peer.destroy(); setTimeout(begin, 5000); } }
        else if (e.type === 'browser-incompatible') on.trouble('This browser cannot connect to phones. Try Chrome, Edge or Safari.');
      });
    };
    begin();
    setInterval(() => { for (const p of phones) { p.send({ t: 'ping' }); if (Date.now() - p.seen > QUIET) { p.close(); p.end(); } } }, 2500);
    return { phones, get code() { return code; } };
  }

  // A phone. on: { up(), data(d), down(reason) }. Keeps trying until stop().
  function join(code, hello, on) {
    let peer, c, seen = 0, up = false, stopped = false, timer, retry;
    const lost = why => { if (stopped) return; up = false; clearTimeout(timer); clearTimeout(retry); try { peer?.destroy(); } catch { } peer = c = null; on.down(why); retry = setTimeout(begin, why === 'missing' ? 4000 : 1500); };
    function begin() {
      if (stopped || peer) return; const p = peer = new Peer(dev); timer = setTimeout(() => { if (p === peer && !up) lost('blocked'); }, 14000);
      p.on('open', () => {
        if (p !== peer) return; const k = c = p.connect(PRE + code, { reliable: true, serialization: 'json' });
        k.on('open', () => { if (k !== c) return; up = true; seen = Date.now(); clearTimeout(timer); k.send({ t: 'hi', ...hello() }); on.up(); });
        k.on('data', d => { if (k !== c) return; seen = Date.now(); if (d?.t === 'ping') k.send({ t: 'ping' }); else if (d && typeof d === 'object') on.data(d); });
        k.on('close', () => { if (k === c) lost('closed'); });
      });
      p.on('error', e => { if (p !== peer || up && e.type !== 'webrtc') return; lost(e.type === 'peer-unavailable' ? 'missing' : e.type === 'browser-incompatible' ? 'browser' : 'network'); });
    }
    begin();
    setInterval(() => { if (up && Date.now() - seen > QUIET) lost('closed'); }, 2000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && up && Date.now() - seen > 4000) lost('closed'); });
    return { send: d => { if (up && c?.open) c.send(d); }, stop() { stopped = true; clearTimeout(retry); clearTimeout(timer); try { peer?.destroy(); } catch { } } };
  }
  return { host, join, valid };
})();
