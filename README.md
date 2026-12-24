# Sela and the Lantern Vale

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Liamabukcubung22/sela-lantern-vale/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Liamabukcubung22/sela-lantern-vale/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

An open-world lantern-keeper adventure in one continuous valley: five
regions, a river with two bridges and a ford, a ring road strung with
route-lanterns, eight named landmarks, a sail wind-cart, a reed boat,
ten named vale-folk, a six-step main quest to light the Great Lantern
Tower before the Long Night festival, eight side tasks, day/night and
weather, marsh wisps, quarry rocklings, and night shades that only hunt
where the lanterns do not reach.

Hand-written Canvas 2D oblique renderer, procedural art and synthesised
WebAudio sound — no engine, no external assets, no network, no build step.

## Play

```sh
python3 -m http.server 8000 --directory game
# open http://localhost:8000 in a desktop browser
```

WASD/arrows move, Shift sprints, Space hops, mouse aims, left-click
swings the lantern-staff, F throws a glow-seed, E interacts (talk, light
lanterns, ride the cart, pole the boat, fish, craft), M opens the map
with its dotted road route, I the satchel, J the journal, 1–5 hotbar,
Esc pauses, N mutes. Progress saves in localStorage.

## Layout

- `game/index.html`, `game/style.css` — page shell
- `game/js/` — one module per job: boot-and-loop, world-data,
  terrain-render, horizon-and-sky, day-night-weather, player-and-cart,
  npc-and-dialogue, quests-and-tracker, combat-and-enemies,
  inventory-and-shop, map-and-route, hud-and-menus, audio-synth,
  save-and-state
- `screenshots/` — four real renders of the game
- `main.ts` + `vendor/makefun-game.ts` — dossier builder for make.fun
- `playtest.mjs` — local headless playtest

## Dossier

```sh
MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
```
