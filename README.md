# Hideaway Hotel

A single-player text adventure. You’re behind the reception desk with a master key. Find six items and get out alive.

## Run

Serve the repository root with any static web server. There is no build step and the game makes no external requests.

```sh
python3 -m http.server 8000
```

Open [localhost:8000](http://localhost:8000/). The root also works as a GitHub Pages source. Use HTTP rather than opening the HTML directly, since the browser loads ES modules.

## Play

Press **Start**. Type a command and press Return. Nothing moves while you read. Try `look`, `read register`, `go to dining room`, `search sideboard`, `take all`, `listen`, `peek lobby`, `hide`, `wait 20`, `come out`, or `run back`. Use the names in the exit list or a nearby room number. On the stairs, use `up` or `down`.

- `help`, `inventory`, `notes`, `recall`, `status`, and `seed` cost no time.
- Commas and “then” chain actions. A warning can interrupt a sequence.
- `menu` or Escape returns to the title. Continue restores the current run on the same browser and origin. The last 300 transcript entries are kept. Starting over asks for confirmation. Death and escape clear the slot.
- Enter a numeric seed in Settings to revisit a layout. Leaving it blank gives you a fresh hotel.

## Prototype scope

This first version has 34 locations including 12 guest rooms. The building has a fixed core with variable connections, furnishings, loans, notes, and groundskeeper behavior. The side gate is the only escape scenario. The parser recognizes a finite command vocabulary. Elevators, movable furniture, full electrical circuits and additional difficulties are future work.

## Development

Run `node --test` with Node.js 20 or newer. No dependency install is required.

- `src/world.js` generates the graph, room contents and item clues. It also holds the seeded random stream and weighted routing.
- `src/keeper.js` handles sound, sight, memory, movement and encounters. Planning uses observed leads. The simulation advances in seconds.
- `src/game.js` interprets commands, resolves timed actions and narrates changes. Use `start(seed)` and `command(game, text)` to run it without a browser.
- `src/main.js` connects the transcript, preferences and local save slot to the game.

When extending the simulation, keep all state in the save, draw randomness from the seeded stream, and keep player information out of the keeper’s planner unless he has observed it.
