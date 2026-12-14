# Lantern Tide — 5 chapters, 8 species, 3 spots: read the plunge, land the legend

[![make.fun bounty](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/esapoke111-creator/lantern-tide/rank.svg)](https://make.fun/c/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/esapoke111-creator/lantern-tide/reward.svg)](https://make.fun/c/best-fishing-game-20261213-1200)

Entered in the make.fun bounty: https://make.fun/bounty/best-fishing-game-20261213-1200

A complete fishing game that runs entirely in the browser from static files.
You get one evening — twelve casts from sunset to full dark — on a lake with
three spots, eight species, and a ledger that counts every catch and what the
day was worth. Spend the coins on better rods, lines and baits, fill the
logbook, and try to wake the Old Brass Carp before the lantern goes out.
Five chapters carry the chase across evenings — Sunset Shallows, Dusk
Hunters, Lantern Deep, The Old Brass Carp, Legend of the Lake — each goal
auto-advances the moment it is landed; the chapter chip in the HUD always
shows what you are chasing and how close you are.

## How to play

- Serve `game/` with any static HTTP server and open `index.html`.
- Aim with the mouse or `←`/`→`. Hold `SPACE` (or the mouse) to charge the
  cast, release to throw — farther casts reach deeper fish, and the dotted
  arc shows where the bobber will land.
- Keys `1`/`2`/`3` choose the spot: Reed Shallows, Sunken Arch, Lantern Deep.
  Each spot holds different fish, and the hour matters: dusk feeders fade as
  night species rise. `Q` cycles owned bait — glow grubs draw lantern koi
  after dark, a silver spoon wakes the hunters.
- A catch needs reading, not mashing: nibble taps are lies (strike early and
  the fish is gone). Wait for the bobber to **plunge**, then hit `SPACE`.
- The fight is a tension line. Hold to reel in the calm; when the fish
  telegraphs a surge, let go — reeling through a surge spikes the tension
  needle toward your line's snap point, marked on the meter.
- `L` opens the day ledger: every catch counted and priced, the logbook of
  eight species, and the gear shop. Rods change cast distance, reel speed
  and the hook window; lines raise the snap point; baits change who bites.
- After twelve casts the lantern goes out and the evening is graded S–D.
  Gear and logbook carry into the next evening.

## The eight fish

Reed Minnow, Ember Perch, Starback Trout, Glass Pike, Velvet Eel,
Mooncatfish, Lantern Koi, and the legendary Old Brass Carp — each with its
own silhouette, depth, hours, nibble pattern and temper on the line.

## Structure

- `game/src/species.js` — the eight fish and how each one is drawn
- `game/src/gear.js` — spots, rods, lines, baits, and who bites when
- `game/src/world.js` — sunset-to-night lake, three spots, dock and angler
- `game/src/ledger.js` — day ledger, logbook, gear shop, catch card
- `game/src/audio.js` — procedural WebAudio: plops, ticks, reel clicks
- `game/src/main.js` — cast, bite-reading, tension fight, evening flow
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to the
  output and writes `dossier.json` via the kit's `vendor/makefun-game.ts`

No build step, no network requests: the lake, sunset and sounds are drawn
or synthesised from the code in `game/`, and the fish, seaweed, rocks and
bubbles are CC0 sprite art from the Kenney Fish Pack (kenney.nl), credited
in `game/assets/LICENSE-KENNEY.txt` — public domain, free for commercial
use, attribution not required but gladly given.
