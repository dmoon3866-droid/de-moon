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

## Towns, government jobs and transport
- **Places**: AT6 City (Mall District) and Unity City (the capital) in Central Moon State, and Tranquility Town (Crater Coast) in Tranquility State.
- **Government jobs** (Unity City offices, Jobs board or Settings → My career): police officer, traffic warden, judge, lawmaker, military officer, civil servant, maintenance engineer and bus driver. Every 3 shifts brings a promotion and better pay.
- **Transport**: bus, taxi (from the map), train, helicopter, jet and space ship. Go home from another town is a free train ride.

## Online (parent sets up)
Friends button → choose a simple passcode → Create online account. Then:
- share the **friend code** with friends and approve requests using your passcode
- visit a friend's home, send Gold gifts (up to 50,000 a day) and preset messages
- use your friend code and passcode to restore on another device. Older account keys still work. Keep account credentials private.

The database is in `supabase/migrations/`. Only the publishable key is in the code. Enable Anonymous Sign-Ins in Supabase Auth. For a new project, run `demoon_online_v1.sql`, `demoon_visit_home.sql`, `demoon_gold_and_market.sql`, `demoon_anonymous_accounts.sql`, then `demoon_player_gold_column.sql` in the SQL Editor. For an existing project, run only migrations not already applied. Deploy the game after the migrations.

### Admin tools

Use the Supabase SQL Editor as the project owner. Players cannot call the admin function. Find profiles with:

```sql
select friend_code, name, state->>'gold' as gold, updated_at from demoon.players order by updated_at desc;
```

After installing `demoon_player_gold_column.sql`, edit the `gold` column directly in the Table Editor or use SQL.

```sql
select friend_code, name, gold from demoon.players order by updated_at desc;
update demoon.players set gold = 50000 where friend_code = 'ABC12345' returning friend_code, gold, revision;
update demoon.players set gold = gold + 1000 where friend_code = 'ABC12345' returning gold;
```

The database synchronizes `gold` with `state.gold` and increments the revision automatically. The updated game checks for changes every 30 seconds during active play and on resume.

Set a balance or change a name using the friend code. Omit fields with named arguments when appropriate.

```sql
select demoon.admin_update('FRIENDCODE', p_gold => 50000, p_note => 'Support adjustment');
select demoon.admin_update('FRIENDCODE', p_name => 'New Name');
select demoon.admin_update('FRIENDCODE', p_patch => '{"energy":100}'::jsonb);
```

`p_gold` sets the balance. If the gold migration is installed, `demoon.grant_gold('FRIENDCODE', 50000, 'Reward')` adds Gold. Admin changes are recorded in `demoon.admin_changes` and reach devices on their next sync. Short passcodes are easy to guess, so avoid sharing them alongside friend codes.

## Code
- `js/activities.js` — jobs, penalties, dribbling, crystals, moon events
- `js/online.js` — cloud save and friends (Supabase)
- `js/towns.js`, `js/transport.js`, `js/careers.js` — towns, stations, fares and government jobs
- `js/icons.js` — marketplace pictures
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
