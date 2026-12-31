# DE-MOON
*Live • Trade • Dream* — a 3D life-on-the-Moon game that runs in the browser and installs as an app (PWA).

## Play on your computer
    python3 -m http.server 8000
Open http://localhost:8000 (it must be served, not opened as a file).

## Put it online (needed to install it on a phone)
On GitHub: Settings → Pages → Deploy from a branch → `main`, folder `/ (root)`.
Then open the page on the phone and choose "Add to Home Screen" / "Install app".

## Controls
| Action | Computer | Phone |
|---|---|---|
| Move | WASD or arrows | Joystick |
| Look around | Drag, mouse wheel to zoom | Drag |
| Run / Jump | Shift / Space | Buttons |
| Interact | E | Hand button |
| Wave | G | Wave button (wider screens) |

## Code
- `js/data.js` — prices, odds, rewards (edit here)
- `js/economy.js` — game rules, tested with `node --test tests/*.mjs`
- `js/world.js`, `js/models.js` — the city, people, vehicles, Bella
- `js/engine.js` — small WebGL2 renderer, no external libraries
- `js/gltf.js` — loads the `.glb` models and plays their animations
- `assets/` — boy and girl characters, Moon plaza pieces
- `js/game.js` — controls, screens, saving

Plan and design: [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md)

![The city](docs/screenshots/city.png)
