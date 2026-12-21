# 1001 Nights — Dinner Rush

A fast-paced first-person 3D restaurant service game built with Three.js. The dining room is the 1001 Nuits restaurant from the supplied photos: red corrugated wall, pink flower wall, gold mirrors, sushi bar, corridor, wood ceiling and kitchen prep station. The map uses the existing restaurant layout, with a food prep station, garnish tubs, a chef and a roaming boss added.

It is 11:47 PM and the room is full. Load up to **nine plates on one big platter** at the kitchen food prep station, read each table's order bubble, top every dish the way they asked, and sprint it to the table before the patience bar runs out.

- **18 served** to survive the shift.
- **5 walkouts** and you're fired.
- Your manager patrols the floor and screams at you while you work.
- The chef in the kitchen has short red hair, acne, and jumps up and down mumbling nonsense.

And when you've had enough, press **F**.

## The dishes

| Dish | What it needs |
| --- | --- |
| Takoyaki | Pick exactly **2** garnishes: honey garlic, teriyaki, bonito flakes, seaweed |
| General Tao | Sesame seeds |
| Popcorn chicken | Honey garlic |
| Shrimp tempura | A container of tempura sauce |
| Seaweed salad | A tiny cup |
| Kimchi | A tiny cup |
| Miso soup | A bowl |

Every seated customer shows a bubble above their head with their table, dish, required garnish and a patience bar. A plate only counts if both the dish and its toppings match the order.

## Go postal (F)

Press **F** to drop the platter and pull out your bare fists, DOOM style. Every customer, the boss and the chef becomes a target. Hits knock victims back and stagger them; blood, gibs, eyeballs, teeth, bones, floor decals and screen splatter build up as you go.

- Customers: 3 hits each.
- Chef: 4 hits.
- Boss: 8 hits.
- Kill all 12 to end the shift.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move |
| Shift | Sprint |
| Mouse | Look |
| E | Open the prep station / serve the nearest table / close prep |
| 1–7 | Add a dish while the prep station is open |
| Z / X / C / V | Toggle takoyaki garnishes: honey garlic, teriyaki, bonito flakes, seaweed |
| Delete | Dump the platter (prep station open) |
| F | Go postal |
| Left click or Space | Punch (postal mode, hold for repeated swings) |
| P or Esc | Pause |
| M | Sound on or off |
| Enter | Start or restart from title, pause and end screens |

## Run locally

You need Node.js and Python 3. Any static file server also works.

```bash
npm install
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173) in a desktop browser with a mouse and keyboard.

## Project layout

- `index.html` — page shell, HUD, prep station overlay and menu screens
- `styles.css`, `rush.css` — base styles and the Dinner Rush UI layer
- `game.js` — game loop, controls, serving, boss and chef, postal mode, gore, end screens
- `src/world.js` — restaurant geometry, materials, lights and collision layout
- `src/models.js` — customers, boss, chef, dishes, platter and bare-fist models
- `vendor/` — Three.js r170 and BufferGeometryUtils, so the game runs without a build step

## Tech

Three.js r170, plain JavaScript modules and Web Audio for sound effects. No bundler is needed.

## Content note

Postal mode is intentionally gory and violent. All human characters are adults. If that is not your thing, keep serving the tables.
