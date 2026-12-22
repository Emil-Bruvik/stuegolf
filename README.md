# Stuegolf

Golf in the living room. A TV or laptop shows the course, and everyone's phone is their club.

**Play:** https://emil-bruvik.github.io/stuegolf/

1. Open the page on a TV or laptop. It shows a QR code.
2. Each player scans it, types a name and allows motion. Up to eight players.
3. Make a practice swing so the game learns your speed, then tee off.

With no big screen, open the page on one phone, tap **Tee off** and pass it around.

Clear two metres around you and hold the phone hard. A wrist strap is a good idea.

## The courses

- **Stuegolf fjord:** nine invented holes on a headland.
- **Voss GK:** nine holes based on Voss Golfklubb by Lønavatnet, played from the 58 tees (2910 m, par 36). Par and length follow the club's scorecard for every hole. Holes 4, 5, 8 and 9 follow the club's written hole guide: doglegs, creeks, bunkers, rock knolls and height differences, with exact positions estimated. For 1, 2, 3, 6 and 7 no description was found, so their shapes and hazards are invented. This is a fan-made version, not an official one.

## How it works

| File | What it does |
|---|---|
| `physics.js` | Ball flight, bounce and roll, terrain, both courses, the clubs |
| `swing.js` | Turns phone movement into swing speed and wrist turn at impact |
| `scene.js` | Draws the course (three.js) |
| `net.js` | Connects phones and screen |
| `game.js` | The big screen: turns, scores, who may swing |
| `phone.js` | A player's phone |
| `util.js`, `main.js` | Shared helpers; picks screen or phone from the link |

There is no build step and no server of our own. Phones talk to the screen directly over WebRTC. The free public PeerJS service introduces them to each other, and relays the traffic if a direct connection is not possible. Names and swing speeds are kept only in the players' own browsers.

To adjust the feel: club speeds are in `CLUBS` and holes in `FJORD` and `VOSS` (`physics.js`), and the forgiveness is in `swung()` (`game.js`).

## Run it locally

```
python3 -m http.server 8000
```

On `localhost` the game looks for a PeerJS server on port 9000 (`npx peer --port 9000`). Phones only give motion data to pages on https, so test swings on the published page.

## Libraries in `lib/`

three.js 0.147, PeerJS 1.5.5 and qrcode-generator 2.0.4 (all MIT), and the Familjen Grotesk typeface (OFL 1.1).
