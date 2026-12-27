# Stuegolf

Golf and disc golf in the living room. A TV or laptop shows the course, and everyone's phone is their club.

**Play:** https://emil-bruvik.github.io/stuegolf/

1. Open the page on a TV or laptop. It shows a QR code.
2. Each player scans it, types a name and allows motion. Up to eight players.
3. Make a practice swing so the game learns your speed, then tee off.

With no big screen, open the page on one phone, tap **Tee off** and pass it around.

Clear two metres around you and hold the phone hard. A wrist strap is a good idea.

## Golf

Point the top of the phone at the floor like a club. Swing speed sets the distance, and how far your wrists have turned at impact sets the direction.

Putts are measured on their own: only the speed along the stroke counts, so a small, smooth stroke is enough. The meter shows metres. Every putt also teaches the game your touch, so a player who always hits too hard is gradually evened out.

### Reading the green

Every green has its own outline and its own swells and hollows. The **grid** shows them, for putts and for short shots onto the green:

- The squares are one metre, lined up from the ball to the hole.
- **Orange** lines lie higher than the ball, **blue** lines lower.
- **Yellow beads** run downhill. The faster they go, the steeper it is.

The panel also shows how many centimetres higher or lower the hole is.

The ball drops only if it has time to fall before it reaches the far side: at full speed only dead centre, slowly almost anywhere. Too fast near the edge and it lips out. A ball that stops very close is tapped in for one more shot (within 90, 60 or 30 cm with Help on *Lots*, *Some* or *None*).

### Aim line and grid

The white line that shows where the ball or disc is aimed, and the grid, can each be turned off in the menu, with the buttons at the top right of the picture, with the keys **L** and **G**, or on your phone when it is your turn. Choosing Help *None* also turns the aim line off; you can turn it back on.

## Disc golf

Hold the phone flat like a disc, top edge towards the screen, wait for the beep and throw. **Never let go of it.** The game reads:

- **Speed**, compared with your own full throw. Backhand and forehand are learned separately.
- **Backhand or forehand**, from which way you swing round. Set left- or right-handed on the phone.
- **Hyzer or anhyzer**, from the phone's sideways tilt at release.
- **Nose angle**: front edge up flies higher and shorter.

| Disc | Reaches | Flight |
|---|---|---|
| Understable | 123 m | Must be thrown on about 20° hyzer with full speed: it stands up and glides. Flat, it turns over and dives. |
| Driver | 102 m | Drifts a little with the spin, then fades hard |
| Fairway driver | 91 m | Straighter, softer fade |
| Midrange | 78 m | Nearly straight |
| Putter | 55 m | Straight |

The dotted line shows a flight that misses the trees, with the release angle to aim for. Change angle, disc, aim or throwing style to plan another. Inside the 10 m circle you putt.

## The swing

When you swing with a phone, the game follows the whole movement and compares it with a perfect one: a club that swings a little steeper than it lay at address (about 7° above that plane a quarter turn from the ball) and comes back down onto the target line at the ball. A small card in the corner draws both while the ball is in the air, and the same picture shows on your phone. Green is on plane, yellow and red are further off. The little circle is the ball seen from above: which way the club moved, and where the face looked.

- **Path and face together shape the shot.** The ball starts mostly where the face looks and curves away from the path. Out to in with a square face curves right for a right-hander.
- **Off the plane, the ball is met less cleanly** and loses a little distance. *Help* decides how much of all this counts: a quarter on Lots, half on Some, everything on None.
- **Long grass holds the club back.** In the rough you must swing 8 to 32 % harder than from the fairway, in heavy rough 19 to 82 %, least with a wedge and most with a wood. The screen and the phone say how much. It also twists the club, so a crooked swing costs more.

Stand as you would with a club, with the phone's top edge pointing down at the ball. If it hangs straight down there is no telling where the ball is, and the card stays away. Drag and flick has no path. The measuring is in `SwingSensor.measure()`, the picture in `path.js`, and the grass in `hold` and `twist` in `physics.js`.

## Water and out of bounds

One penalty stroke, and the ball is dropped where it last crossed the edge: never nearer the hole, never in sand or on a green, clear of trees and not on a steep slope. If you would rather play the same shot again, press **Hit again from the same spot instead** on the screen or the phone; the stroke count is the same. When there is no fair place to drop, for example after a tee shot that was over water all the way, the ball goes back to where it was hit. The rule is `drop` in `physics.js`.

## Map and strength

The hole from above is in the bottom left corner: flag, every ball, the planned line, and the shot as it flies.

**Strength** in the menu, or the button on the screen or phone (key `p`), decides whether you are told how hard to hit. Hidden: no percentage, no mark on the bar, no "plays like" distance and nothing about how much the rough costs. You still see the distance to the hole, the wind, the height difference, and how far each club normally goes. The panel after a putt still says what was needed.

## Scramble

With two or more players, the menu asks how you play: **Own ball**, **Scramble** or, from four players, **Two teams**. It works in golf and disc golf, but not in Nearest the pin.

- Everyone on the team plays from the same spot, and the team goes on from the best ball. One score per team and hole.
- When one ball is clearly best, the game takes it. When it is a real choice, for example a longer ball in the rough against a shorter one on the fairway, you pick on the big screen or on a phone of that team. After 14 seconds without an answer, the suggested ball is played.
- As soon as somebody holes out, the hole is over for the team. A ball right by the hole is left as a tap-in until the others have had their try.
- A ball in the water or out of bounds only costs the team something if all the balls went the same way: then it is one stroke and one penalty.
- With two teams, press **Team 1** or **Team 2** beside a name to move that player. The scorecard shows how many of each player's balls were used.

## HD version

`/hd/` is the same game with heavier graphics, for a computer with a proper graphics card: https://emil-bruvik.github.io/stuegolf/hd/. Rules, courses, phones and saved rounds are shared; only the drawing differs. `hd/index.html` reads the normal page and adds three files:

- `hd/material.js`: physically based surfaces instead of matt ones, procedural noise, normal and roughness maps made by the graphics card, soft shadows that widen with distance, and light through leaves, grass, cloth and skin.
- `hd/scene.js`: a high-dynamic-range sky that lights the course, water with a mirror picture of what stands round it, blades of grass, dust, spray and splashes, and a look for each course.
- `hd/post.js`: ambient occlusion, shafts of light through haze, bloom, motion blur (camera, club, ball and cart) and the colour grade.

The sky is painted by a program, not a photograph, so that it can follow the weather and the time of day. **Graphics** in the menu picks how much is drawn; *Automatic* steps down when the picture stutters.

## The courses

- **Stuegolf fjord:** nine invented golf holes on a headland.
- **Voss GK:** nine holes based on Voss Golfklubb by Lønavatnet, played from the 58 tees (2910 m, par 36). Par and length follow the club's scorecard for every hole. Holes 4, 5, 8 and 9 follow the club's written hole guide for bunkers, creeks, knolls and height, with exact positions estimated. For 1, 2, 3, 6 and 7 no description was found, so their shapes and hazards are invented. The ponds, the rivers on 2, 6 and 7, the kinds of trees, and most of the humps, slopes and green shapes are added for fun. This is a fan-made version, not an official one.
- **Kawasemi, Japan:** nine invented holes (par 34) by a lake below Mount Fuji: cherry blossom, a bamboo grove, raked gravel bunkers, red maples, koi ponds, tea fields and an avenue of torii gates. It is not a real course.
- **Pebble Beach, USA:** the 4th to the 10th along the cliffs, then the 17th and 18th (par 35).
- **North Berwick, Scotland:** Point Garry (out), Sea, Trap, Pit, Perfection, Redan, Gate, Point Garry (in) and Home (par 35), with stone walls to play over and the Bass Rock out at sea.
- **St Andrews, Scotland:** nine holes from the Old Course (par 35): Burn, Dyke, Short, High, Heathery, Long, Corner of the Dyke, Road and Tom Morris.
- **Palmeøya, tropical island:** an invented course (par 35). Five holes follow the beach, one goes through the jungle, and three go from island to island: *Three Islands* (par 5) has the tee, the fairway and the green on three different ones, *Little Motu* is a green in the lagoon, and *Two Ways* lets you lay up or go for the second island. The beach can be played from, but the ball does not roll far.
- **Alpenrose, the Alps:** an invented course (par 35) below a peak in the spirit of the Matterhorn, among golden larches, chalets, cows and flowers, with long drops from tee to fairway. *The Chapel* has an onion spire by the green, a cable car runs along *Gondola*, and *Mirror Lake* follows the water. The air is thin up here: the ball flies a little further and curves less.
- **Luna Links, the Moon:** an invented course (par 35) of green mats laid out in the dust, with the Earth in a black sky. The players wear space suits. There is no air, so nothing curves and there is no wind or weather; a crooked club face only sends the ball off to the side. The weight is a third of normal (the real Moon has a sixth). Every club still reaches about as far as at home, but the ball stays up twice as long and bounces high. The bunkers are craters. Discs need air, so disc golf on the Moon cheats: they fly as at home, in slow motion.
- **Disc golf** has its own nine invented holes at each place. The two Scottish places share a set, mirrored.

The three famous courses are fan-made versions, not official ones, and have no connection with the clubs. Order, par and length follow published scorecards as far as they were found, and the well-known hazards follow written descriptions. Exact shapes, slopes, bunker positions, buildings and plants are estimated or invented.

Every hole has a character of its own (`theme`): meadow, pine heath, oak wood, links, spruce forest, marsh, larch hillside, orchard, farmland or lakeside, in Japan cherry, bamboo, garden, maple, tea or shrine, and by the open sea cypress or dunes, and on the island palms or jungle. It decides which kinds of trees grow there and what lies in the rough. Tree kinds matter: a low shot passes under the crown of a pine but not of a spruce.

Leaves are soft: a ball or disc flies on through a crown but loses speed, more in a dense oak, mango or cypress than in a birch or palm, and more for a disc than for a ball. Trunks, stone walls, buildings, lanterns and big stones are hard and stop it (`trees`, `walls` and `bump` in `physics.js`).

### Hills and slopes

Fairways climb, drop, lean to one side, run through valleys and over ridges, change width, and are sometimes broken by rough. Greens can be raised, sunken or in two levels. The panel shows how far up or down the target is.

Slopes matter in golf: an uphill lie sends the ball higher and shorter, a downhill lie lower. With the ball above your feet it curves left, below them right. The suggested aim and strength allow for this, and lay up short of water that you would only just clear.

Stone walls stop a low ball or disc, and it bounces back off them.

## Hitting harder than normal

100% is your own full swing, as you taught it. You can go up to 140% in golf and 130% in disc golf. With the driver that is about 285 m through the air, against 200 m at 100%. The harder you go past 100%, the more a crooked club face costs you.

## The golf cart

In golf, a cart takes the players from the green to the next tee, with a map of the coming hole on its screen. Tap the picture, press Space, or tap **Skip the ride** on any phone to go straight there. While you play it waits near longer shots. **Cart rides** in the menu turns it off, and Nearest the pin has no rides.

## The bag

| Club | Full swing | Club | Full swing |
|---|---|---|---|
| Driver | 222 m | 7 iron | 141 m |
| 3 wood | 198 m | 8 iron | 130 m |
| 2 iron | 187 m | 9 iron | 118 m |
| 3 iron | 178 m | Pitching wedge | 104 m |
| 4 iron | 170 m | Gap wedge | 88 m |
| 5 iron | 162 m | Sand wedge | 70 m |
| 6 iron | 152 m | Lob wedge | 52 m |

Tap the name of the club, on the big screen or the phone, to choose from the whole bag.

Every wedge can be hit three ways. **Low** lands early and runs, good for a long green or a slope up to the flag. **Normal** is a pitch. **High** goes shorter but stops quickly, good over a bunker or onto a raised green. The game suggests the first three wedges; the lob wedge is mostly your own choice.

## The player on the screen

The golfer has hips, knees, shoulders, elbows and wrists, and a separate swing for each kind of shot: driver, irons, pitch, chip, flop, bunker and putt. When your phone notices that you start your backswing, so does the player on the screen, and the ball leaves when the club reaches it. In disc golf the same body throws backhand, forehand and putts, right- or left-handed.

There are eight outfits, each with its own person: **Classic, Summer, Tour, Links, Heritage, Winter, Safari** and **Shorts**. Tap the small picture beside a name in the menu, or choose on your phone after joining. The shirt gets the player's own colour, and the phone remembers the choice.

The people are skinned models (`people.js` and the folder `people/`). Bodies, clothes, hair and skin come from [MakeHuman](http://www.makehumancommunity.org) by way of the npm package `ara3d-data`, both released as CC0. Collars, hats, gloves, grips, cloth folds and shirt patterns are made for this game by the scripts in `tools/`. If a model cannot be loaded, a simple built-in figure plays instead.

## The look

Natural, slightly painted landscape: soft clouds, craggy mountains in the haze, wooded hills, trees with real branches and leaf clumps, muted greens, and long shadows from the sun, which moves through the round. Everything but the people is made by the code (`nature.js`). On a slow screen the game steps down by itself: fewer pixels, then no plants, then no shadows.

Greens are mown in two directions, with a real hole: a white cup under a band of cut earth. For shorter putts the flag is taken out and laid aside, and the camera goes to the hole when the ball gets near it.

## The rough

Grass, ferns, flowers, bushes, logs, stumps and rocks follow the theme of the hole. They are only for show, except the patches of **high grass**: they count as heavy rough and take more off your shot.

## Weather

A round lasts from morning to sunset, and the weather changes every few shots: sun, clouds, wind, drizzle, rain, thunderstorms, fog and snow showers (no snow at Pebble Beach, and neither snow nor fog on Palmeøya, and no weather at all on the Moon). Wind moves the ball or disc, wet ground gives less roll and slower greens, and fog hides the target.

The dotted line shows the planned shot. With Help on *Lots*, aim and strength already allow for the wind. On *Some*, the line shows the drift but the aiming is up to you. On *None*, the wind is left out of the line. Choose **Always sunny** in the menu for a calm round.

## Music and sound

Each course has its own piece, written for this game and played live by the browser on synthesised instruments. There are no recordings.

| Course | Music | Around you |
|---|---|---|
| Stuegolf fjord | A slow waltz: harp, fiddle, flute | Gulls, songbirds, waves |
| Voss GK | A lively halling: fiddle, guitar, mouth harp, foot stomps | Songbirds, cuckoo, sheep, bells, rivers |
| Kawasemi, Japan | Koto, bamboo flute, drum and temple bell | Bush warbler, cicadas, wind chime, a bamboo water pipe |
| Pebble Beach | An easy-going tune on nylon guitar, with flute | Gulls, sea lions, songbirds |
| North Berwick and St Andrews | A slow air over a drone: harp, flute, fiddle | Skylarks, gulls, sheep |
| Alpenrose | A ländler for alphorn, fiddle and harp | Cowbells, cows, marmots, songbirds, a church bell far away |
| Luna Links | Slow chords, glass tones and bells | Radio beeps from the base |
| Palmeøya | A strummed ukulele, soft steel drums and a marimba | Whistling birds, parrots, gulls, tree frogs in the evening |

The music steps back while someone is about to swing and sounds duller in rain and fog. Birds go quiet in bad weather, and crickets come out in the evening. Shots, bounces and tree hits sound different by club, ground and tree, and each course has its own little tunes for good and bad holes.

**Music** and **Sounds** can be set to On, Quiet or Off in the menu, and music can also be switched from the scorecard. Browsers only allow sound after a click on the page itself, so if the round was started from a phone, click once on the big screen.

## How it works

| File | What it does |
|---|---|
| `physics.js` | Ball flight, bounce and roll, terrain, the courses, the clubs |
| `disc.js` | Disc flight: lift, drag, turn and fade, chains, and finding a line through the trees |
| `swing.js` | Turns phone movement into a swing, a putt or a throw |
| `weather.js` | Kinds of weather and how one follows another |
| `scene.js` | Draws the course, sky and weather (three.js) |
| `golfer.js` | The player's body and every swing and throw (`GOLF` and `THROW`) |
| `people.js` | The skinned people and their outfits, posed by the joints from `golfer.js` |
| `nature.js` | Sky and clouds, mountains, forest, trees, the texture of grass, and the slope grid |
| `plants.js` | Grass, flowers and bushes, and which grow on which kind of hole (`MIX`) |
| `places.js` | Stone walls, houses, bridges, sea rocks, the Bass Rock, and the huts, boardwalks and small islands of Palmeøya |
| `worlds.js` | Everything standing about in the Alps and on the Moon |
| `cart.js` | The golf cart, its map screen, and where it drives and waits |
| `sound.js` | The music, the instruments, and the sounds of nature and play |
| `net.js` | Connects phones and screen |
| `game.js` | The big screen: turns, scores, who may swing |
| `phone.js` | A player's phone |
| `util.js`, `main.js` | Shared helpers; picks screen or phone from the link |

There is no build step and no server of our own. After a change, raise `VERSION` at the bottom of `index.html`, so that browsers fetch the new files instead of their stored copies. Phones talk to the screen directly over WebRTC. The free public PeerJS service introduces them to each other, and relays the traffic if a direct connection is not possible. Names and swing speeds are kept only in the players' own browsers.

To adjust the feel: club speeds are in `CLUBS` and holes in `FJORD`, `VOSS`, `JAPAN`, `PEBBLE`, `BERWICK`, `ANDREWS`, `TROPIC`, `ALPS`, `MOON` and the matching `_DISC` lists (`physics.js`), the music in `PIECES` (`sound.js`), discs in `DISCS` (`disc.js`), the shape of the ground in `SHAPES` (`physics.js`), and the forgiveness is in `swung()` (`game.js`).

## Run it locally

```
python3 -m http.server 8000
```

On `localhost` the game looks for a PeerJS server on port 9000 (`npx peer --port 9000`). Phones only give motion data to pages on https, so test swings on the published page.

## Libraries in `lib/`

three.js 0.147, PeerJS 1.5.5 and qrcode-generator 2.0.4 (all MIT), and the Familjen Grotesk typeface (OFL 1.1).
