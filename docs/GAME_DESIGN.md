# DE-MOON — game design

## The idea
A civilisation has started on the Moon. You arrive with 100,000 Gold and a normal house.
Earn Gold, shop at AT6 Mall, collect vehicles, furnish bigger homes, adopt Bella, and (later) visit friends.

**The daily loop:** take a job or play sports → earn Gold → buy something → your home and garage grow.

## In version 0.1
- Walk, run, jump with low Moon gravity
- AT6 Mall with 54 shop fronts, football field, basketball court, Lucky Moon machine
- 11 rides: okada, horse, motorbikes, sedan, jeep, pickup, SUV, sports cars
- Starter house plus three bigger homes you can walk into; four furniture sets
- Food and energy; Bella the calico cat (white, brown, black) who follows you
- Delivery jobs, goals, baskets; progress saved on the device

## Added in version 0.2
- Animated boy and girl models (idle, walk, run, jump, interact, wave)
- Plaza models: tiled paving and glowing path, mall arch, towers, palms, lamps,
  cottages, Lucky Moon machine and lunar terrain

The girl model has a ponytail and no hijab yet; that needs a new model or an add-on piece.

## Added in version 0.3
- Daily reward, energy that returns 1 per minute, 10 badges, outfit colours
- Jobs: parcel, food delivery with tip, car wash, walking a visitor
- Penalty shootout, dribble challenge, underground base (drive there in the Crater Jeep)
- Day and night (8 minutes per Moon day), meteor showers, low-gravity events
- Two more homes, off-screen arrow on the minimap
- Church, mosque and a pilgrimage centre (Makkah, Madinah, Jerusalem, Bethlehem, Rome).
  They are quiet places: no Gold, no games, and rides stay outside.
- Online: cloud save, parent-approved friends, home visits, gifts, preset messages

**Limits of online:** the game on the device still works out Gold and purchases, so a skilled
user could cheat their own save. Friends do not see each other walking around yet.

## Added in version 0.4
- The new DE-MOON logo, loading picture and icons.
- Three portal rooms: Food Hall, Sports Arena (3-point challenge) and your own home.
- Homes you can buy, build, rent, lease and sell; sleeping, the sofa, technology and friend visits.
- Camera behind the character, turning all the way round, with a Face button.
- Go home button, and a map with guide arrows.

Friends do not yet walk around together live: a visit shows the friend's home and character.

## Added in version 0.5
- Marketplaces with drawn pictures for every item.
- Two states and three towns, with streets, government buildings, police patrols and a military base.
- Eight public-service careers with ranks.
- Bus, taxi, train, helicopter, jet and space ship, with a Transport Ministry and maintenance work.

Ideas for later: school and teacher, hospital and doctor, fire service, farmer, shopkeeper, elections for Governor.

## Changes made to the original ideas
| Idea | Change | Why |
|---|---|---|
| Prize odds 50 + 34 + 15 + 4 + 0.1 | First prize is now 46.9% | The list added up to 103.1% |
| Price of one spin | 100,000 Gold, prizes cannot be sold | Stops endless free money |
| Real car and shop names (Bugatti, Lexus, Pizza Hut…) | Invented names (Galaxy Bolt, Highland SUV, Pizza Planet…) | Real brands need permission |
| 560 × 560 mall | About 140 × 130 m | A 560 m mall is mostly long, empty walking on a phone |
| Food "1 gold = small food" | Meals cost 1–5 Gold | Keeps the idea, adds variety |

## Gold
Starting Gold 100,000 • delivery 25,000 • goal 2,000 • basket 1,500 • first mall visit 1,000.
Bella (5,000,000) is about 200 deliveries: a long-term dream. Adjust in `js/data.js`.
The furniture price of 6,000,000,000,000 is kept, but at these rewards nobody can reach it.

**No real money.** Gold is only earned by playing. The prize machine is a game of chance,
so it should never be connected to real payments.

## To decide together
1. What are the furniture names O-Black, JFR, MFC and RTR? What should each look like?
2. "3 people or the two owners": should some things be limited to a few players, such as the game's two owners?
3. What is inside the underground base?
4. Vehicle prices are placeholders. Are they right?

## Roadmap
1. **Play-test (now).** The young designer plays and lists what to change.
2. **More world.** Underground base, enter shops, more jobs, sound and music, day and night.
3. **Better graphics.** Replace simple shapes with artist-made 3D models (licensed or free asset packs).
4. **Online.** Needs a server and database. Gold and purchases move to the server.
5. **Friends and gifts.** Invite-code friends approved by a parent, gifts with confirmation,
   preset chat phrases instead of free typing, no stealing of property.

## Honest limits
The concept picture shows film-like realism. A browser game on a phone will not match it.
Good artist-made models can get much closer than version 0.1.
Phone and computer share progress only after a parent creates the online account.
