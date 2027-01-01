# Hideaway Hotel

A real-time first-person survival horror game in a procedurally arranged hotel. Find six items, avoid the groundskeeper and escape through the chained front doors.

## Run

Serve the repository root with any static web server. No install, compilation, account, API key or external asset requests are needed.

```sh
python3 -m http.server 8000
```

Open [localhost:8000](http://localhost:8000/). The root also works as a GitHub Pages source. Use HTTP, since the browser loads ES modules.

## Real-time play

Press **Start** to begin behind reception. Look toward the register and interact. The arrow points toward the next doorway or object. Walk around the desk to reach the key rack. The manager’s shift book in Room 204 adds leads to your notebook. Choose one to change the arrow’s destination. You can switch off direction hints in Pause.

| Action | Phone | Keyboard and mouse |
| --- | --- | --- |
| Move and look | Left stick and drag the view | WASD and mouse, or arrow keys to turn |
| Interact | Hand button | E or click with mouse captured |
| Room controls and tools | Actions below the book | R |
| Sprint | Hold running figure | Hold Shift |
| Crouch | Tap crouching figure | C |
| Notebook | Book at top right | N or Tab |
| Flashlight | Notebook after collecting it | F |
| Pause | Top left | Escape or P |

Open a container, then interact again to collect a visible item. Face a bed, an open empty wardrobe or the stage curtains to hide. Interact again to emerge. Sprinting carries farther than walking. To set a distraction, open the notebook while facing a bedside drawer, the reception desk or an open door with a bottle in your pocket. You can take two wounds. A third ends your run.

Face the office safe and monitors and use the hand, or open **Actions**. The appointment book gives the four-digit code. Restore security power in the basement to check stills from the stair cameras. The workshop bench holds the key to the supply cabinet. Check **Actions** near an exit to use a mirror, wedge or trolley.

The twin staircases reach the mezzanine. For guest rooms, use the West or East stairs, turn at the landing and walk up the second flight. The lift also serves the basement and guest floors. Follow the red carpet between the stairs to inspect the front doors.

Each chain needs two items. Oil the brass lock and turn its key, or fit the cutter jaws to the handles to cut the iron chain. The iron chain hits the floor loudly. You can release either chain first and come back later. With both removed, shine the flashlight through the glass prism and use the three projected marks to solve the seal.

The groundskeeper follows sounds, waits beside doorways and closes in when your back is turned. Catch him in the open and he’ll usually bolt for cover. Check blind corners before sprinting through them. If he gets between you and your only exit, he may rush you.

The groundskeeper moves while you stand still. The notebook, room controls, lift selection and pause screen stop the clock. Progress saves locally every five seconds during play, on interactions, and when pausing or leaving the page. Death and escape clear the current slot. Real-time and command modes have separate saves. Choose the matching mode in Settings before continuing a previous run.

## Command play

Choose **Commands · 3D** or **Text only** in Settings. Press **Start**. Type a command and press Return. The camera follows your commands. The hotel waits while you read. In Settings, Camera movement defaults to **Smooth**. Choose **Instant** to skip travel animations or **Use device setting** to follow Reduce Motion. Settings lets you choose text size, typeface, hotel seed and **Text only** mode. If WebGL is unavailable, play continues in text.

- Start with `look`, `read register` or `examine desk`. Try `look left`, `look right`, `look behind me` and `look ahead`. Use `look` to reset the view.
- Use any listed exit name or a nearby room number. `route to 532` or `route to lobby` gives walking directions from the hotel directory. Follow them one step at a time. `recall` lists places you visited.
- Walk `up` and `down` at landings. From East stairs, the basement or any upper service passage, try `ride lift to 4`. The lift rings at the destination. Floor 0 is the basement, 1 is the ground floor and 2–5 are guest floors.
- Try `search wardrobe`, `search room`, `take all`, `peek office`, `hide under bed`, `listen`, `come out`, `call 305`, `turn off lights` and `run back`. Use `inspect front doors` or `escape` in the lobby. To operate the seal, type `press` followed by three symbol names separated by spaces.
- `help`, `inventory`, `notes`, `status`, `seed` and directions cost no time. Commas and “then” chain commands. A warning can cut a sequence short.
- Type `menu` or press Escape to return to the title. Continue restores one run in the same browser and origin, including the last 300 transcript entries. Death and escape clear the slot. Earlier runs keep your progress and adopt the connected floor plan. Type `look` after loading to see current exits. Directions in older transcript entries may be out of date.

## Following leads

Read the register and take the master key. The brass line shows the current objective. Tap it for directions, then use the suggested commands or open **Actions** to choose any exit. Visiting the night manager in Room 204 is optional. The shift book in the bedside drawer gives you a lead and names the staff who kept the other receipts.

Open **Notebook** and tap a lead to follow it, or type `track prism`. Staff assignments and item locations vary by seed. Other receipts can turn up in service rooms, on a radio or in the office safe. You can pick up any escape item as soon as you find it. Spare supplies go straight into your pockets when you search a container.

- Use `walk to lobby` or choose a familiar destination in **Actions**. Every step costs time and warnings interrupt travel. A directory at the stairs helps you find shortcuts.
- Check a corner with `mirror west`. Try `set alarm`, `throw bottle toward west`, `push cart`, `wedge door` or `clear` followed by the exit name. A barricade buys a little time. The keeper can move it, close doors, restore lights or put a dropped item away in the same room.
- Use `toggle breaker` at the stairs to cut or restore a floor’s lighting. The security circuit in the basement feeds the office monitors. Check the office appointment book for a safe combination. Type `open safe` followed by four digits or enter them in **Actions**.
- `use bandage` heals one injury. Painkillers temporarily remove the movement penalty. Batteries add three minutes of flashlight time. The flashlight reserves one flash for the prism.

## The hotel

The basement, reception floor, four guest floors and attic share one 3D layout. The Grand Estate has 224 indoor locations including 128 guest rooms. Two switchback stairwells link all seven levels. An enclosed service lift runs between the basement and fifth floor. Guest room placements, contents and leads vary by seed.

Each guest floor has a distinct footprint and a connecting gallery or salon. Look for interconnecting guest rooms, the cocktail lounge shortcut between office and ballroom, or the winter garden route to the baths. Crossing a large hall takes extra time. Sound travels farther across the parquet and the pool and dies away among the bookshelves.

Try `go to mezzanine` from reception. Then use `dining`, `ballroom`, `go to stage` and `go to velvet curtain`. Type `actions` for local viewpoints. The curtain protects against a glance through a doorway. Use `hide` for concealment in the room. The grand staircase leads to the lobby overlook. Take the west or east stairs to reach guest floors.

Type `west`, `up`, `201` and `look behind me` to walk from reception to a guest room and see back through its door. Chained commands play in sequence until interrupted. These instructions apply to command mode. The keeper uses the same room connections and door states for navigation and hearing. Animations do not advance his clock. Some scenery is decorative.

## Development

Run `node --test` with Node.js 20 or newer. No dependency install is required.

- `src/walk.js` handles continuous movement, collisions, interactions, stairs and lift travel.
- `src/stalker.js` chooses ambushes, retreats and attacks in real time. `src/perception.js` checks sight in both directions. `src/navigation.js` shares collision geometry between actors and routes the keeper across walkable surfaces.
- `src/firstperson.js` handles controls, the live clock, HUD, notebook, pause and synthesized effects.
- `src/entrance.js` shares the front door puzzle between walking and command modes.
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
