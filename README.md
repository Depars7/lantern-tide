# Lantern Tide

A dusk-to-dawn pier fishing game in one canvas. You fish a lantern-lit harbor
through four watches — Dusk, Night, Deep Night, Dawn — across three spots,
reading bites, fighting surges, and spending your shells on better gear
before the ledger closes the day.

## How to play

1. **Cast** — hold SPACE (or mouse) to charge power while the aim arc swings;
   release to cast. Farther casts reach bigger fish.
2. **Read the bite** — nibbles dip the bobber gently and are lies: striking
   early scares the fish. When the bobber *plunges* and the "!" bursts,
   strike inside the window or lose your bait.
3. **Fight** — hold to reel, ease off when tension runs red. Keep tension in
   the green zone to tire the fish fastest. When it surges left or right,
   counter with A/D. Pin the tension too long and the line snaps.
4. **Sell & upgrade** — every catch pays shells. Between casts open the shop
   (B) for rods (cast distance), line (tension headroom), lures (rarities),
   lanterns (bite window) and bait. The catch log (L) tracks all nine species.
5. **Beat the dawn** — when the shift ends, the day ledger totals your worth;
   gear and log carry into the next day.

## Spots & species

- **Lantern Pier (1)** — calm water, honest common fish.
- **Reef Shelf (2)** — grouper and lanternfish among the rocks; mind the snags.
- **Moon Buoy (3)** — far water where Moon Koi and the legendary Aurora
  Leviathan gather in the deep night.

Nine original species with distinct shapes and patterns, size/weight rolls,
rarity tiers, and phase-dependent activity: eels and koi wake at night,
minnows feed at dusk and dawn.

## Controls

| Input | Action |
|---|---|
| SPACE / mouse hold | charge cast, then hold to reel |
| SPACE / click | strike on the plunge |
| A / D or ← / → | counter a surge |
| 1 / 2 / 3 or click signs | switch spot |
| B / L | shop / catch log |
| ↑ ↓ + ENTER | buy in the shop |
| P / ESC | pause |

## Run it

```sh
node serve.ts          # http://localhost:8080
node main.ts           # package the entry into /output (or $MAKEFUN_OUTPUT_DIR)
```

URL parameters: `?seed=N` for a reproducible run;
`?shot=cover|bite|fight|ledger` stages the screenshot states through the
same code paths. Plain JS ES modules, no libraries, no network, all art drawn
in code, all sound synthesized with WebAudio.

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Depars7/lantern-tide/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Depars7/lantern-tide/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
