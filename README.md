# Hideaway Hotel

A real-time first-person survival horror game in a procedurally arranged hotel. In **No Vacancy**, follow the numbered doors as far as you can. Each wing has a different obstacle and the same groundskeeper. There is no final door.

## Run

Serve the repository root with any static web server. No install, compilation, account, API key or external asset requests are needed.

```sh
python3 -m http.server 8000
```

Open [localhost:8000](http://localhost:8000/). The root also works as a GitHub Pages source. Use HTTP, since the browser loads ES modules.

## Real-time play

Choose a seed and difficulty in Settings or press **Start** for a fresh hotel. Read the shift note at reception. Walk around the desk to follow the arrow. Find the brass key, then open the numbered exit. Each new wing has a shift note on a desk near the entrance. Disable the arrow in Pause to explore unaided.

| Action | Phone | Keyboard and mouse |
| --- | --- | --- |
| Move and look | Left stick and drag the view | WASD and mouse, or arrow keys to turn |
| Interact | Hand button | E or click with mouse captured |
| Use supply | Notebook | Q for first supply or Tab to choose |
| Sprint | Hold running figure | Hold Shift |
| Crouch | Tap crouching figure | C |
| Notebook | Book at top right | N or Tab |
| Flashlight | Light | F |
| Pause | Top left | Escape or P |

Notes and lock panels leave you exposed. Dismiss them to move, or pause with the notebook and review your copies. Your two most recent sections stay in the notebook. A third wound ends the run. Your deepest section and best score are recorded separately for each difficulty.

Follow the clue, recover parts and operate the amber-lit numbered lock. Green lamps mark a released lock. Some passages lead through adjoining rooms. Beyond the numbered door you may have to double back through a west or east arcade, climb or descend a flight of stairs, or ride an elevator. Walk to the centre of the car and wait for the opposite doors to open. Cross the middle again to return. The Keeper uses the parallel service passage to bypass the elevator. There is limited backtracking. Once you enter another new wing, the oldest wing seals behind you. Every tenth section is a sanctuary.

Check suitcases for supplies. You have four slots. Keys and puzzle parts take no space. Bandages heal one wound, batteries recharge the light, energy drinks restore stamina and painkillers reduce sprint fatigue. A spare fuse can bypass a missing fuse. Set an alarm to ring in eight seconds, throw a bottle through an open doorway or wedge a side door shut. Break sight before hiding under a bed or in an open wardrobe.

The Keeper uses connected staff doors and can get ahead of you. He follows sound, waits beside openings, retreats from sight and attacks when he controls your escape. Don't sprint blindly through doorways.

No Vacancy saves on interactions, on section changes, periodically and on pause or leaving the page. Death clears its slot. The old real-time slot remains untouched and cannot resume in No Vacancy. The original six-item escape is still available in the two Classic command modes.

## Classic command play

Choose **Classic · Commands 3D** or **Classic · Text only** in Settings. Press **Start**. Type a command and press Return. The camera follows your commands. The hotel waits while you read. In Settings, Camera movement defaults to **Smooth**. Choose **Instant** to skip travel animations or **Use device setting** to follow Reduce Motion. Settings lets you choose text size, typeface, hotel seed and **Text only** mode. If WebGL is unavailable, play continues in text.

- Start with `look`, `read register` or `examine desk`. Try `look left`, `look right`, `look behind me` and `look ahead`. Use `look` to reset the view.
- Use any listed exit name or a nearby room number. `route to 532` or `route to lobby` gives walking directions from the hotel directory. Follow them one step at a time. `recall` lists places you visited.
- Walk `up` and `down` at landings. From East stairs, the basement or any upper service passage, try `ride lift to 4`. The lift rings at the destination. Floor 0 is the basement, 1 is the ground floor and 2–5 are guest floors.
- Try `search wardrobe`, `search room`, `take all`, `peek office`, `hide under bed`, `listen`, `come out`, `call 305`, `turn off lights` and `run back`. Use `inspect front doors` or `escape` in the lobby. To operate the seal, type `press` followed by three symbol names separated by spaces.
- `help`, `inventory`, `notes`, `status`, `seed` and directions cost no time. Commas and “then” chain commands. A warning can cut a sequence short.
- Type `menu` or press Escape to return to the title. Continue restores one run in the same browser and origin, including the last 300 transcript entries. Death and escape clear the slot. Earlier runs keep your progress and adopt the connected floor plan. Type `look` after loading to see current exits. Directions in older transcript entries may be out of date.

### Following leads

Read the register and take the master key. The brass line shows the current objective. Tap it for directions, then use the suggested commands or open **Actions** to choose any exit. Visiting the night manager in Room 204 is optional. The shift book in the bedside drawer gives you a lead and names the staff who kept the other receipts.

Open **Notebook** and tap a lead to follow it, or type `track prism`. Staff assignments and item locations vary by seed. Other receipts can turn up in service rooms, on a radio or in the office safe. You can pick up any escape item as soon as you find it. Spare supplies go straight into your pockets when you search a container.

- Use `walk to lobby` or choose a familiar destination in **Actions**. Every step costs time and warnings interrupt travel. A directory at the stairs helps you find shortcuts.
- Check a corner with `mirror west`. Try `set alarm`, `throw bottle toward west`, `push cart`, `wedge door` or `clear` followed by the exit name. A barricade buys a little time. The keeper can move it, close doors, restore lights or put a dropped item away in the same room.
- Use `toggle breaker` at the stairs to cut or restore a floor’s lighting. The security circuit in the basement feeds the office monitors. Check the office appointment book for a safe combination. Type `open safe` followed by four digits or enter them in **Actions**.
- `use bandage` heals one injury. Painkillers temporarily remove the movement penalty. Batteries add three minutes of flashlight time. The flashlight reserves one flash for the prism.

### The original hotel

The basement, reception floor, four guest floors and attic share one 3D layout. The Grand Estate has 224 indoor locations including 128 guest rooms. Two switchback stairwells link all seven levels. An enclosed service lift runs between the basement and fifth floor. Guest room placements, contents and leads vary by seed.

Each guest floor has a distinct footprint and a connecting gallery or salon. Look for interconnecting guest rooms, the cocktail lounge shortcut between office and ballroom, or the winter garden route to the baths. Crossing a large hall takes extra time. Sound travels farther across the parquet and the pool and dies away among the bookshelves.

Try `go to mezzanine` from reception. Then use `dining`, `ballroom`, `go to stage` and `go to velvet curtain`. Type `actions` for local viewpoints. The curtain protects against a glance through a doorway. Use `hide` for concealment in the room. The grand staircase leads to the lobby overlook. Take the west or east stairs to reach guest floors.

Type `west`, `up`, `201` and `look behind me` to walk from reception to a guest room and see back through its door. Chained commands play in sequence until interrupted. These instructions apply to command mode. The keeper uses the same room connections and door states for navigation and hearing. Animations do not advance his clock. Some scenery is decorative.

## Development

Run `node --test` with Node.js 20 or newer. No dependency install is required.

- `src/sections.js` builds No Vacancy with `checkIn(seed, difficulty)`. Independent streams select geometry, decor, puzzles and supplies. The previous, active and next sections share aligned openings. The oldest section retires to a staff vestibule, with travel time carried forward. Positions rebase every hundred sections.
- `src/fittings.js` places the furnishings used for rendering, collisions and sightlines. `src/furnishings.js` builds their models. The room names distinguish the dedicated archives, laundry, workshops and other spaces that share a base layout.
- `src/crossings.js` shuffles four crossing types independently of the puzzle stream. The opening and three-row wings keep their direct exits. Each vertical crossing has two landing heights in building coordinates, shared by the renderer and navigation.
- `src/puzzles.js` defines section objectives, documents, item effects, guidance and lock verification. Add templates to the appropriate complexity pool and keep each dependency reachable before the numbered door.
- `test/vacancy.test.js` drives the movement and interaction controllers through 120 sections with reloads, validates both faces of doors and checks generation, health, sanctuary and staff access.
- `src/walk.js` handles continuous movement, collisions, interactions, stairs and lift travel.
- `src/stalker.js` chooses ambushes, retreats and attacks in real time. `src/perception.js` checks sight in both directions. `src/navigation.js` shares collision geometry between actors and routes the keeper across walkable surfaces.
- `src/firstperson.js` handles controls, the live clock, HUD, notebook, pause and synthesized effects.
- `src/entrance.js` defines the original Grand Estate escape puzzle.
- `src/world.js` generates seeded rooms and clues, calculates routes and upgrades existing saves.
- `src/plan.js` positions the rooms, derives matching doorways from shared walls and connects the stairs and lift.
- `src/travel.js` plots routes around furniture and samples camera position, heading and elevator travel over time.
- `src/guide.js` builds the shift book, notebook, supply interactions and suggested actions.
- `src/keeper.js` handles shared sounds and evidence, plus command-mode encounters and movement.
- `src/game.js` interprets commands, resolves actions and records camera intent. Use `start(seed)` and `command(game, text)` without a browser.
- `src/estate.js` furnishes the public rooms and defines their walkable viewpoints.
- `src/visibility.js` defines stair enclosures and follows open doorways up to five connections ahead. During play the renderer reuses nearby room batches and culls views through misaligned openings.
- `src/view.js` builds nearby sections of the hotel, batches repeated geometry and renders to the screen aspect ratio during live play or 480 × 270 in command mode. `src/textures.js` paints surfaces from a separate deterministic stream. Rendering never consumes simulation randomness.
- `src/main.js` connects the transcript, preferences, renderer and local save slot.
- `vendor/three.module.min.js` is the unmodified module build from Three.js 0.160.1, distributed under the MIT license in [THREE-LICENSE.txt](vendor/THREE-LICENSE.txt).

When extending the game, keep mutable state in the save and keep player information out of the keeper’s planner unless he has observed it.
