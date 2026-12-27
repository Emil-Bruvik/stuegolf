// A link with a code (…/#K7QF2) opens the player's phone screen. Without one, this device runs the game.
{
  const code = location.hash.slice(1).toUpperCase(), load = src => new Promise((ok, no) => document.body.append(Object.assign(document.createElement('script'), { src: `${src}?v=${VERSION}`, onload: ok, onerror: no })));
  addEventListener('hashchange', () => location.reload());
  (async () => {
    if (Net.valid(code)) return load('phone.js');
    for (const s of ['lib/three.min.js', ...(window.HD ? ['hd/material.js'] : []), 'lib/qrcode.js', 'physics.js', 'disc.js', 'weather.js', 'nature.js', 'plants.js', 'golfer.js', 'people.js', 'places.js', 'worlds.js', 'map.js', 'cart.js', 'scene.js', ...(window.HD ? ['hd/post.js', 'hd/scene.js'] : []), 'sound.js', 'game.js']) await load(s);
    const go = () => { const c = $('codein').value.trim().toUpperCase(); if (Net.valid(c)) location.hash = c; else note('A code has five letters and numbers, as shown on the big screen.'); };
    show('typecode', touch); $('codego').onclick = go; $('codein').onkeydown = e => { if (e.key === 'Enter') go(); };
  })().catch(() => note('Part of the game did not load. Check the connection and reload the page.'));
}
