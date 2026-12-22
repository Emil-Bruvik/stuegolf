# Stuegolf

Golf in the living room. A TV or laptop shows the course, and everyone's phone is their club.

**Play:** https://emil-bruvik.github.io/stuegolf/

1. Open the page on a TV or laptop. It shows a QR code.
2. Each player scans it, types a name and allows motion. Up to eight players.
3. Make a practice swing so the game learns your speed, then tee off.

With no big screen, open the page on one phone, tap **Tee off** and pass it around.

Clear two metres around you and hold the phone hard. A wrist strap is a good idea.

## How it works

| File | What it does |
|---|---|
| `physics.js` | Ball flight, bounce and roll, terrain, the nine holes, the clubs |
| `swing.js` | Turns phone movement into swing speed and wrist turn at impact |
| `scene.js` | Draws the course (three.js) |
| `net.js` | Connects phones and screen |
| `game.js` | The big screen: turns, scores, who may swing |
| `phone.js` | A player's phone |
| `util.js`, `main.js` | Shared helpers; picks screen or phone from the link |

There is no build step and no server of our own. Phones talk to the screen directly over WebRTC. The free public PeerJS service introduces them to each other, and relays the traffic if a direct connection is not possible. Names and swing speeds are kept only in the players' own browsers.

To adjust the feel: club speeds are in `CLUBS` and holes in `HOLES` (`physics.js`), and the forgiveness is in `swung()` (`game.js`).

## Run it locally

```
python3 -m http.server 8000
```

On `localhost` the game looks for a PeerJS server on port 9000 (`npx peer --port 9000`). Phones only give motion data to pages on https, so test swings on the published page.

## Libraries in `lib/`

three.js 0.147, PeerJS 1.5.5 and qrcode-generator 2.0.4 (all MIT), and the Familjen Grotesk typeface (OFL 1.1).
