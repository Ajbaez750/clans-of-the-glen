# Clans of the Glen

[Play Clans of the Glen](https://clans-of-the-glen.onrender.com/) in your browser. All four choices use the same public game. Choose a mode, then find a match or create a private one. Friends can join with the four-letter code.

| Mode | Who plays |
| --- | --- |
| **Versus** | One to four players per clan. Teams may be uneven. Add bots if you like. The host can start once both sides have someone. |
| **Free for All** | Four rival castles. Fill every slot with a player or bot before starting. |
| **Versus Playtest** | One to four per clan, with free units. Add one bot at a time or select **Fill with bots**. Starting keeps the teams you chose. |
| **FFA Playtest** | Same four-slot requirement as Free for All, with free units. |

Both playtests include the merchant's **Free units** tab. Press **E** at your merchant to try the units from that map. In FFA Playtest, choose a rival for each marching unit. The regular shop and bots still use normal prices. All monsters and siege engines share the limit of five per clan.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/Ajbaez750/clans-of-the-glen)

![The battlefield](docs/battlefield.jpg)
![A castle](docs/castle.jpg)
![The throne hall](docs/throne-hall.jpg)

## Run it

Needs Node 22.

```
npm install
npm run build
npm start        # http://localhost:3000
```

`npm test` checks the game rules against the real simulation. `npm run simulate -- 4 3` plays three bot-only 4v4 matches at full speed, for balance work; `npm run simulate -- ffa 3` does the same for the free for all.

## Controls

| Input | Action |
| --- | --- |
| WASD, Shift, Space | Move, sprint, jump |
| Left click / F | Attack or use item / heavy strike |
| Right click | Shield. Raise it just before a blow lands to parry and stun. With Excalibur, leap |
| 1 to 7, wheel | Blade, ranged, pickaxe, powder keg, barricade, ladder, haggis. Drag them into your own order in the pause menu (Esc) |
| E | Trade with your merchant, open the clan chest, or (hold) pull Excalibur |
| Tab, Enter, Esc | Scoreboard, chat (start with `/` for team only), menu |

## Rules

- **Win** by breaking the front gate, then the throne room gate, then the throne.
- **Live health** appears above nearby units in every mode. Warriors, archers and tower guards show their remaining HP. Monsters, battering rams and catapults show current and maximum HP. A rival's invisible Cù-Sìth stays hidden in every mode. When bars overlap, only the bar of the nearer unit appears until they separate.
- **The Cù-Sìth** (5 runes, every mode) is unseen: its own clan sees a ghost, rival players see nothing and are not warned. Players and cannons cannot hurt it, but troops can. It hunts warriors and archers first, with a bite that cuts through whole groups, and whenever none are near it goes on to the gates and then the throne.
- **Minions** march at the start and every 30 seconds, three warriors to each archer. Warriors start with 100 HP and archers with 70 HP. Only Clan Mail and Sharpened Spears increase their health and damage. Their hits on gates and thrones stay constant through winter. They fight enemy minions, and only turn on players who strike them or who come within 3 m (warriors) or 6 m (archers) when no enemy minions are near. They lock onto giants and trolls. In every mode they march on the trodden roads and leave them only to fight; afterwards they head straight back to the road.
- **Cannons** hit one target at a time, though shots from the back pair also burst: minions first, then players past the moat bridge, anywhere outside the walls. Hurt a player within range of their cannons and the cannons turn on you. Once on a player they stay on them until they die or leave range. Breaking one takes at least 30 pickaxe hits, and its clan is warned. There is one on each corner tower. The back pair covers the courtyard and wakes when the front gate falls. They mend slowly and never come back once destroyed.
- **Siege engines** break both gates and then attack the throne. Catapults fire at the front gate from outside, the second gate from the courtyard and the throne from inside its room. Rams move up close for each attack.
- **The Glen Troll** (15 runes, every mode) has 3500 HP and splash blows of 128 (255 to gates) that reach 7 m, all the way round it. It charges any rival player within 17 m, even past minions, and every warrior, archer or player its blow lands on is stunned for one second.
- **The Fomorian Giant** (24 runes, every mode) has 10000 HP, ignores everyone and punches the gates down with straight forward punches from brass-knuckled fists (he wears tartan shorts), each taking 7% of the gate's full health. Too tall for a doorway, it crouch-walks through each broken one and goes on into the throne room to punch the throne.
- **The Iron Giant** (500 iron, every mode) ignores everyone, shrugs off arrows, and hammers down the gates, then the throne.
- **Ladders** go on the enemy's front wall. Any player can climb them, minions cannot. Nobody can walk, wade or jump round to the sides or back of a castle.
- **Gates** open for their own clan. Enemies always see them shut. A gate struck in the last 3 seconds stays barred.
- **Iron and gold** pile up at your forge. Enemies can raid it. Its four upgrades, bought with pearls: more iron, more gold, a slow trickle of pearls, then faster pearls plus slow runes.
- **The clan chest** beside the merchant's stall stores all four currencies for the whole clan. What is inside is safe when you die. Enemies cannot open it.
- **Kelpie Pearls** rise on the west isle, one every 30 seconds. They buy team blessings, minion upgrades and forge upgrades.
- **Cailleach Runes** rise on the east isle from 10:00, one every 45 seconds. A countdown floats over each isle while you stand on it. They buy rams, catapults and monsters, up to the 36-rune Glen Golem. The golem was modelled in Blender (`tools/export-golem.py` turns the `.blend` into `client/models/golem.bin`). It is a little bigger than a doorway, so it curls into a boulder, rolls through any open gate or throne-room door, flattening whoever is in the way, and stands up again inside. Anyone within its reach (6.5 m) is struck until nobody is left; only then does it walk on.
- **Excalibur** rises in its stone at 30:00, at one of two spots on the cross road; everyone is warned at 29:30. Hold E at the stone for 10 seconds without being hurt to pull it.
- Each isle **surges** at random: ten at once, announced only as it starts.
- Players carry pearls and runes themselves. A killer takes them; killed by anything else, you drop them. The clan chest keeps them safe, and the merchant can spend straight from it.
- You start, and come back after death, in your own throne room.
- Every match opens with a short guide under the progress bars: how to win, the forge, the merchant, the clan chest, the isles. Leaving the castle jumps to the isles, and then it is over for that match.
- **Death** costs you all your gear and supplies except the pickaxe. A player who lands the killing blow takes your iron, gold, pearls and runes; if a minion, monster or cannon killed you, they drop in a bag anyone can pick up for 90 seconds. You return to your throne room with 3 seconds of protection.
- **Winter** sets in at 25:00. Gates and thrones grow more brittle and cannons reload more slowly, so sieges always end.

## Free for all

A separate mode with its own map. Anything not listed here works as above.


- Four castles (purple, green, orange, yellow) stand round a crossroads, with two pearl isles and two rune isles in the corners. Both FFA modes require a player or bot in each castle before starting. The host can add bots individually or use **Fill with bots**.
- **The last throne standing wins.** When a throne falls, its player is out with everything they own, and may watch the others.
- **Waves** are 9 warriors and 3 archers for every player, after a larger first one of 15 and 6. Each minion is given one rival castle, 3 warriors and 1 archer for each. All march to the middle first; once the enemies of their own wave are beaten there, whoever is left splits up and takes the road to the castle they were given, fighting whatever they meet on it. The wave size upgrade is not sold.
- **Siege engines and monsters** are sent to a player of your choice, and like every troop they go by way of the crossroads, never straight across the grass. Rams cost 100 gold and catapults 150.
- In both FFA modes, only units from the targeted clan can attack or damage incoming Fomorian Giants, Iron Giants, rams and catapults. Players and cannons keep their usual rules.
- **Cannons** have a shorter reach (46 m instead of 62), so none can fire on an isle or the road to it.
- **Runes** start at 5:00 instead of 10:00, and both isles of a kind surge at the same moment.
- **Excalibur** rises at one of four spots, on the roads to the isles.
- **Winter** comes at 20:00 and bites harder, as four thrones have to fall instead of one. From 35:00 the frost splits the gates by itself: the front gates are gone by about 42:00, the throne room gates by about 49:00.

## Where things live

| Path | What |
| --- | --- |
| `shared/modes.js` | Mode names, team sizes and start rules |
| `shared/items.js` | Prices, damage, health, isle spawn and surge times. Start here to rebalance |
| `shared/map.js`, `shared/physics.js` | World layout and movement, used by both server and client |
| `server/game.js` | The whole match simulation |
| `server/ffa.js` | What is different in a free for all |
| `server/bot.js`, `server/ffabot.js` | Computer players |
| `server/index.js` | Web server, lobbies, networking |
| `client/src/` | Rendering, characters, effects, sound, interface |

All models, textures, stained glass and sounds are generated in code. Fonts: Uncial Antiqua and Alegreya Sans (SIL Open Font License).
