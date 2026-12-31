# Hideaway Hotel

A single-player horror game played through text commands, with low-resolution first-person views of the hotel. Find six things and get through the side gate alive.

## Run

Serve the repository root with any static web server. No install, compilation, account, API key or external asset requests are needed.

```sh
python3 -m http.server 8000
```

Open [localhost:8000](http://localhost:8000/). The root also works as a GitHub Pages source. Use HTTP, since the browser loads ES modules.

## Play

Press **Start**. Type a command and press Return. Nothing moves while you read. Settings lets you choose text size, typeface, hotel seed and **Text only** mode. If WebGL is unavailable, play continues in text.

- Start with `look`, `read register` or `examine desk`. Try `look left`, `look right`, `look behind me` and `look ahead`. Use `look` to reset the view.
- Use any listed exit name or a nearby room number. `route to 532` or `route to garden shed` gives walking directions from the hotel directory. Follow them one step at a time. `recall` lists places you visited.
- Walk `up` and `down` at landings. From East stairs, the basement or any upper service passage, try `ride lift to 4`. The lift rings at the destination. Floor 0 is the basement, 1 is the ground floor and 2–5 are guest floors.
- Try `search wardrobe`, `search room`, `take all`, `peek office`, `hide under bed`, `listen`, `come out`, `call 305`, `turn off lights` and `run back`. Use `escape` at the side gate.
- `help`, `inventory`, `notes`, `status`, `seed` and directions cost no time. Commas and “then” chain commands. A warning can cut a sequence short.
- Type `menu` or press Escape to return to the title. Continue restores one run in the same browser and origin, including the last 300 transcript entries. Death and escape clear the slot. Old saves retain their original hotel. Start a new run for the expanded layout.

## The hotel

New runs contain 232 locations, including 128 guest rooms across four floors. The layout mixes a fixed stair and corridor structure with seeded guest layouts, service links, room contents, loan records and keeper behavior.

A command can change the viewpoint, door states, lighting, hiding position or objects in the scene. The renderer draws still views of the current or peeked room. Doors have shallow recesses. Use a peek to inspect the space beyond. The simulation uses a room graph, with local coordinates for furniture and exits. There is no free movement or continuous 3D map. Some scenery is decorative. The room descriptions and command results remain authoritative.

## Development

Run `node --test` with Node.js 20 or newer. No dependency install is required.

- `src/world.js` generates the graph, weighted routes, seeded rooms, local layouts and clues.
- `src/keeper.js` handles sound, sight, memory, movement and encounters.
- `src/game.js` interprets commands, resolves actions and records camera intent. Use `start(seed)` and `command(game, text)` without a browser.
- `src/view.js` renders at 480 × 270 on view changes. `src/textures.js` paints surfaces from a separate deterministic stream. Rendering never consumes simulation randomness.
- `src/main.js` connects the transcript, preferences, renderer and local save slot.
- `vendor/three.module.min.js` is the unmodified module build from Three.js 0.160.1, distributed under the MIT license in [THREE-LICENSE.txt](vendor/THREE-LICENSE.txt).

When extending the game, keep mutable state in the save and keep player information out of the keeper’s planner unless he has observed it.
