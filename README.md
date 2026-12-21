# 1001 Nights — Graveyard Shift

A first-person 3D broom-rampage game set in a restaurant modeled on the supplied 1001 Nuits photos.

It is 11:47 PM. Ten salt-throwing chaos gremlins are wrecking the dining room. You have a broom and a full tank of rage. Clear the floor, then decide what to do about your boss: clock out at the host stand, or find the hidden 12-gauge under the kitchen prep station.

## Content note

The gremlins are acid-green monsters, not human children. Gore is stylized and cartoonish. The boss is human.

## Run locally

You need Node.js and Python 3. Any static file server also works.

```bash
npm install
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173) in a desktop browser with a mouse and keyboard.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move |
| Mouse | Look |
| Left click or Space | Swing the broom / fire the shotgun (hold for repeated attacks) |
| Q or right click | Activate Berserk |
| E | Pick up the shotgun / clock out |
| 1 / 2 | Switch between broom and shotgun |
| P or Esc | Pause |
| M | Sound on or off |
| Enter | Start or restart from the title and end screens |

## Features

- 3D restaurant with the glowing 1001 Nuits host sign, red corrugated wall, gold mirrors, pink flower wall, steel-and-glass partition, coffered wood ceiling, slat ceilings, sushi bar, half-wall corridor and kitchen prep station.
- First-person broom combat with knockback, green goo, gibs, floor splats and a score combo.
- Berserk mode: faster movement, more damage and extra gore.
- Ten gremlins that run around tables, sprinkle salt and kick up debris.
- Shotgun easter egg under the kitchen prep station, with 8 shells.
- Two endings: clock out and keep the boss alive, or shoot him with the shotgun.

## Project layout

- `index.html`, `styles.css` — page shell, HUD and menu screens
- `game.js` — game loop, controls, combat, AI, gore, boss and flow
- `src/world.js` — restaurant geometry, materials, lights and collision layout
- `src/models.js` — gremlin, boss, broom and shotgun models
- `vendor/` — Three.js r170 and BufferGeometryUtils, so the game runs without a build step

## Tech

Three.js r170, plain JavaScript modules and Web Audio for sound effects. No bundler is needed.
