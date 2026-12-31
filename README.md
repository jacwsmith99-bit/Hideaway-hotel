# Hideaway Hotel

A single-player horror game played through text commands, with low-resolution first-person views of the hotel. Find six things and get through the side gate alive.

## Run

Serve the repository root with any static web server. No install, compilation, account, API key or external asset requests are needed.

```sh
python3 -m http.server 8000
```

Open [localhost:8000](http://localhost:8000/). The root also works as a GitHub Pages source. Use HTTP, since the browser loads ES modules.

## Play

Press **Start**. Type a command and press Return. The camera follows your commands. The hotel waits while you read. In Settings, Camera movement defaults to **Smooth**. Choose **Instant** to skip travel animations or **Use device setting** to follow Reduce Motion. Settings lets you choose text size, typeface, hotel seed and **Text only** mode. If WebGL is unavailable, play continues in text.

- Start with `look`, `read register` or `examine desk`. Try `look left`, `look right`, `look behind me` and `look ahead`. Use `look` to reset the view.
- Use any listed exit name or a nearby room number. `route to 532` or `route to garden shed` gives walking directions from the hotel directory. Follow them one step at a time. `recall` lists places you visited.
- Walk `up` and `down` at landings. From East stairs, the basement or any upper service passage, try `ride lift to 4`. The lift rings at the destination. Floor 0 is the basement, 1 is the ground floor and 2–5 are guest floors.
- Try `search wardrobe`, `search room`, `take all`, `peek office`, `hide under bed`, `listen`, `come out`, `call 305`, `turn off lights` and `run back`. Use `escape` at the side gate.
- `help`, `inventory`, `notes`, `status`, `seed` and directions cost no time. Commas and “then” chain commands. A warning can cut a sequence short.
- Type `menu` or press Escape to return to the title. Continue restores one run in the same browser and origin, including the last 300 transcript entries. Death and escape clear the slot. Earlier runs keep your progress and adopt the connected floor plan. Type `look` after loading to see current exits. Directions in older transcript entries may be out of date.

## The hotel

The basement, reception floor, grounds, four guest floors and attic share one 3D layout. The hotel has 232 locations including 128 guest rooms. Two switchback stairwells link all seven levels. An enclosed service lift runs between the basement and fifth floor. Guest room placements, contents and leads vary by seed.

Type `west`, `up`, `201` and `look behind me` to walk from reception to a guest room and see back through its door. Chained commands play in sequence until interrupted. Movement remains command-driven. The keeper uses the same room connections and door states for navigation and hearing. Animations do not advance his clock. Some scenery is decorative.

## Development

Run `node --test` with Node.js 20 or newer. No dependency install is required.

- `src/world.js` generates seeded rooms and clues, calculates routes and upgrades existing saves.
- `src/plan.js` positions the rooms, derives matching doorways from shared walls and connects the stairs and lift.
- `src/travel.js` plots routes around furniture and samples camera position, heading and elevator travel over time.
- `src/keeper.js` handles sound, sight, memory, movement and encounters.
- `src/game.js` interprets commands, resolves actions and records camera intent. Use `start(seed)` and `command(game, text)` without a browser.
- `src/view.js` builds nearby sections of the hotel, batches repeated geometry and renders at 480 × 270 during motion and view changes. `src/textures.js` paints surfaces from a separate deterministic stream. Rendering never consumes simulation randomness.
- `src/main.js` connects the transcript, preferences, renderer and local save slot.
- `vendor/three.module.min.js` is the unmodified module build from Three.js 0.160.1, distributed under the MIT license in [THREE-LICENSE.txt](vendor/THREE-LICENSE.txt).

When extending the game, keep mutable state in the save and keep player information out of the keeper’s planner unless he has observed it.
