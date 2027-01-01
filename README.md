# DE-MOON
*Live • Trade • Dream* — a 3D life-on-the-Moon game that runs in the browser and installs as an app (PWA).

## Play on your computer
    python3 -m http.server 8000
Open http://localhost:8000 (it must be served, not opened as a file).

## Put it online (needed to install it on a phone)
On GitHub: Settings → Pages → Deploy from a branch → `master`, folder `/ (root)`.
Then open the page on the phone and choose "Add to Home Screen" / "Install app".

## Controls
| Action | Computer | Phone |
|---|---|---|
| Move | WASD or arrows | Joystick |
| Look around | Drag, mouse wheel to zoom | Drag |
| Run / Jump | Shift / Space | Buttons |
| Interact | E | Hand button |
| Walk home | 🏠 Go home button | 🏠 Go home button |
| See your character's face | 👁️ Face button, or drag all the way round | same |
| Map and guide | 🗺️ Map or tap the minimap | same |
| Wave | G | Wave button (wider screens) |

## Portals, homes and the map
- Glowing portals lead into the **Food Hall**, the **Sports Arena** and **your home**. Walk through to enter, and through the exit portal to leave.
- At home: sleep after 7 pm and wake with full energy, sit on the sofa, invite friends, and see your furniture, technology and badge trophies.
- **My property** (desk at home, or Settings): buy, build (5 minutes), rent (1 day), lease (30 days), sell (70% back) and move in.
- **Map**: choose a place, or tap anywhere, then follow the green arrows.

## Online (parent sets up)
Friends button → choose a parent PIN → Create online account. Then:
- share the **friend code**; both parents approve with their PIN
- visit a friend's home, send Gold gifts (up to 50,000 a day) and preset messages
- **account key**: enter it on another device to continue the same game. Keep it private.

The database is in `supabase/migrations/`. Only the publishable key is in the code.

## Code
- `js/activities.js` — jobs, penalties, dribbling, crystals, moon events
- `js/online.js` — cloud save and friends (Supabase)
- `js/rooms.js` — the rooms behind the portals
- `js/property.js` — buy, rent, lease, build and sell rules
- `js/nav.js` — route finding for the map guide and Go home
- `js/data.js` — prices, odds, rewards (edit here)
- `js/economy.js` — game rules, tested with `node --test tests/*.mjs`
- `js/world.js`, `js/models.js` — the city, people, vehicles, Bella
- `js/engine.js` — small WebGL2 renderer, no external libraries
- `js/gltf.js` — loads the `.glb` models and plays their animations
- `assets/` — boy and girl characters, Moon plaza pieces
- `js/game.js` — controls, screens, saving

Plan and design: [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md)

![The city](docs/screenshots/city.png)
![Visiting a friend at home](docs/screenshots/home.png)
![The map](docs/screenshots/map.png)
