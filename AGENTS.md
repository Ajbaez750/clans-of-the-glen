# Clans of the Glen: guide for AI coding agents

You are helping the owner of this repository ("I" and "me" below) change the browser game Clans of the Glen. Read all of this before proposing or making changes. It describes the game as of 19 December 2026 (commit 8915aa3). If this document and the code disagree, the code is right.

- Repository (public, branch `main`): https://github.com/Ajbaez750/clans-of-the-glen
- Live game: https://clans-of-the-glen.onrender.com
- Hosting: Render, web service "clans-of-the-glen"

## 1. How to work with me

1. I describe changes in plain language and am not reading the code, so explain results in plain language too.
2. Change only what I ask for. If I name a game mode, change only that mode. Versus and Free for All must not affect each other by accident.
3. Read the real files before editing. Do not write code from this summary alone, and do not guess what a function does.
4. If you can edit the repository, work on a branch or pull request. If you can only read it, give me complete replacement functions with the file name and exactly what they replace.
5. Run `npm run build` and `npm test` before calling anything finished. If you could not run them, say so.
6. Ask before publishing. Publishing restarts the server and ends every match in progress.
7. More than one AI assistant works on this repository. Pull the latest `main` first, keep commits small, and describe what each one changes.
8. When a change makes this file or `README.md` wrong, update them in the same commit.
9. Keep one public game on Render. Playtests are modes inside the game. Give me the public Google Chrome link after changes and keep the desktop shortcut pointed there.

## 2. The game in short

A cel-shaded, third-person multiplayer castle siege in the Scottish Highlands: war simulator and MOBA, in the browser, with bots. Inspirations: Minecraft Bedwars, Chivalry, League of Legends. Choose Versus, Free for All, Versus Playtest or FFA Playtest. Break the front gate, then the throne room gate, then the throne.

## 3. Rules, all modes

- **Matchmaking** separates the four choices. Codes join a specific room. A room keeps its mode through reconnects and rematches.
- **Versus** and **Versus Playtest** allow one to four players on each side, including bots. Teams may be uneven. The larger team's size sets both clans' gate and throne health, forge rates and first wave. Both start with the exact lobby teams. Only the host can add bots using **Add bot** or **Fill with bots**.
- **Playtests** give human players a Free units tab at the merchant. The server checks `Game.playtest` before accepting orders from `VERSUS_TEST_UNITS` or `FFA_TEST_UNITS`. Both have ten types, the Iron Giant included. Bots and the normal shop still pay. Free orders share the five-unit siege limit and three tower levels. Extra troop orders stop at 40 marching troops per clan.

- **Win** by breaking the front gate, then the throne room gate, then the throne.
- **Live health** appears above troops within 32 m (38 m for 2.5 seconds after a hit). Monsters and siege engines show current and maximum HP within 90 m. Rival Cù-Sìths stay hidden from active players in every mode. When bars overlap, only the bar of the nearer unit appears until they separate.
- **Minions** march at the start and every 30 seconds, three warriors to each archer. Warriors start with 100 HP and archers with 70 HP. Only Clan Mail and Sharpened Spears increase their health and damage. Their hits on gates and thrones stay constant through winter. They fight enemy minions, and only turn on players who strike them or who come within 3 m (warriors) or 6 m (archers) when no enemy minions are near. They lock onto giants and trolls. In every mode they march on the trodden roads and leave them only to fight; afterwards they head straight back to the road.
- **Cannons** hit one target at a time, though shots from the back pair also burst: minions first, then players past the moat bridge, anywhere outside the walls. Hurt a player within range of their cannons and the cannons turn on you. Once on a player they stay on them until they die or leave range. Breaking one takes at least 30 pickaxe hits, and its clan is warned. There is one on each corner tower. The back pair covers the courtyard and wakes when the front gate falls. They mend slowly and never come back once destroyed.
- **Siege engines** break both gates and then attack the throne. Catapults fire at the front gate from outside, the second gate from the courtyard and the throne from inside its room. Rams move up close for each attack.
- **The Glen Troll** (15 runes, every mode) has 3500 HP and splash blows of 128 (255 to gates) that reach 7 m, all the way round it. It charges any rival player within 17 m, even past minions, and every warrior, archer or player its blow lands on is stunned for one second.
- **The Fomorian Giant** (24 runes, every mode) has 10000 HP, ignores everyone and punches the gates down with straight forward punches from brass-knuckled fists (he wears tartan shorts), each taking 7% of the gate's full health. Too tall for a doorway, it crouch-walks through each broken one and goes on into the throne room to punch the throne.
- **The Iron Giant** (500 iron, every mode) ignores everyone, shrugs off arrows, and hammers down the gates, then the throne.
- **The Cù-Sìth** (5 runes, every mode) is unseen: its own clan sees a ghost, rival players see nothing and are not warned. Players and cannons cannot hurt it, but troops can. It hunts warriors and archers first, with a bite that cuts through whole groups, and whenever none are near it goes on to the gates and then the throne.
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

## 4. Free for All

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

## 5. Numbers

All of these live in `shared/items.js`. Players have 150 health. Cannons have 6000, and no pickaxe may need fewer than 30 hits to break one.

- **Melee:** Squire Sword (start): 22 dmg, 0.55s; Highland Broadsword (45 iron): 31 dmg, 0.52s; Lochaber Axe (95 iron): 44 dmg, 0.78s; Claymore (180 iron): 62 dmg, 0.85s; Excalibur (from the stone): 135 dmg, 0.5s; Thane's Warhammer (70 gold): 88 dmg, 0.92s
- **Shields:** Wooden Targe (start) blocks 50%; Studded Targe (55 iron) blocks 68%; Knight's Heater (140 iron) blocks 85%
- **Armour:** Linen & Plaid (start) -0%; Leather Jack (50 iron) -14%; Chainmail Hauberk (120 iron) -27%; Knight's Plate (250 iron) -40%; Heavy Armor (80 gold) -52%
- **Ranged:** Hunting Bow (10 gold) 24 dmg; Longbow (26 gold) 40 dmg; Hand Ballista (48 gold) 45 dmg, 340 to cannons
- **Pickaxes (kept after death):** Iron Pickaxe (60 iron) gate 48, cannon 100; Steel Pickaxe (22 gold) gate 72, cannon 125; Pearl-tempered Pickaxe (8 pearls) gate 105, cannon 155; Rune-forged Pickaxe (8 runes) gate 150, cannon 200
- **Supplies:** Arrows ×8 (2 gold); Ballista Bolts ×2 (9 gold); Powder Keg (7 gold); Wooden Barricade (4 gold); Siege Ladder (14 gold); Haggis (18 iron)
- **Team upgrades, cost per level in pearls:** Blessed Mail [armor] 4/7/11; Kelpie-honed Edges [damage] 4/7/11; Hearth Blessing [hearth] 3/5/8; Gate-tower Archers [pillar] 3/5/8; Bellows of the Deep [forge] 4/8/12/16; Sharpened Spears [mdmg] 3/5/8; Clan Mail [mhp] 3/5/8; Muster the Clan [mwave] 4/7/11
- **Forge storage limit:** 140 iron, 30 gold, 10 pearls, 6 runes

| Siege or monster | Two-clan modes | Free for All |
| --- | --- | --- |
| Battering Ram [ram] | 8 runes | 100 gold |
| Catapult [catapult] | 10 runes | 150 gold |
| Iron Giant [irongiant] | 500 iron | 500 iron |
| Cù-Sìth [hound] | 5 runes | 5 runes |
| Glen Troll [troll] | 15 runes | 15 runes |
| Fomorian Giant [giant] | 24 runes | 24 runes |
| Glen Golem [golem] | 36 runes | 36 runes |

| Unit (type number) | Health | Speed | Damage | Seconds per attack | Gate damage |
| --- | --- | --- | --- | --- | --- |
| Warrior (0) | 100 | 3.6 | 10 | 1.15 | 4 |
| Archer (1) | 70 | 3.6 | 9 | 1.7 | 2 |
| Fomorian Giant (2) | 10000 | 2.5 | 0 | 3.2 | 7% of a gate's full health; 330 to the throne |
| Glen Troll (3) | 3500 | 2.9 | 128 | 3.4 | 255 |
| Cù-Sìth (4) | 1500 | 7.2 | 100 | 0.8 | 12 |
| Battering Ram (5) | 1700 | 2.4 | 0 | 3.6 | 210 |
| Catapult (6) | 900 | 2.2 | 0 | 6.5 | 190 |
| Tower archer (guard) (7) | 80 | 0 | 9 | 1.6 | 0 |
| Glen Golem (8) | 13000 | 1.3 | 190 | 7.5 | 1150 |
| Iron Giant (9) | 3400 | 2.3 | 0 | 3.4 | 260 |

In every mode the Cù-Sìth's real numbers come from `GHOST`: 1500 health, 100 bite (40% to troops beside its prey), 0.8s, 12 gate damage. No unit grows stronger as a match goes on. Minions do only 1.5 damage to players.

## 6. Code map

Node 22, ES modules, plain JavaScript, no framework and no TypeScript. Dependencies: `ws` (networking), `three` (3D), `esbuild` (bundling), two font packages.

| File | What it does |
| --- | --- |
| `shared/modes.js` | Mode names, team sizes, bot filling and start rules |
| `shared/items.js` | Every price, stat and timer. Start here for balance |
| `shared/map.js` | Both maps: terrain, castle layout, colliders, isles, shop and forge positions |
| `shared/physics.js` | Player movement, used by server and client |
| `server/game.js` | `class Game`: the whole simulation for the two-clan modes, and the base for Free for All |
| `server/ffa.js` | `class FreeForAll extends Game`: only what differs in Free for All |
| `server/bot.js`, `server/ffabot.js` | Bot combat and shopping; Free for All routes and decisions |
| `server/index.js` | Web server, lobbies, match codes, reconnecting, messages |
| `client/src/main.js` | Game loop, input, prediction, camera, server events, minimap, health bars |
| `client/src/ui.js`, `client/style.css` | Menus, lobby, top bars, shop, chest, scoreboard, end screen |
| `client/src/tutorial.js` | The short guide that opens every match |
| `client/src/world.js`, `castle.js` | Landscape and isles; castles and throne rooms |
| `client/src/chars.js`, `golem.js` | Players, minions, monsters, weapons, shop icons; the golem and its animation |
| `client/src/toon.js`, `fx.js`, `audio.js`, `net.js` | Cel shading and team colours, effects, generated sound, connection and unit decoding |
| `test/rules.test.js`, `test/ffa.test.js` | Rule tests against the real simulation |
| `test/simulate.mjs` | Bot-only matches at full speed, for balance |

All models, textures and sounds are generated in code, except the golem: it was modelled in Blender, and `tools/export-golem.py` turns the .blend into `client/models/golem.bin`. Do not edit `dist/`; the build creates it and git ignores it.

## 7. How it works

- **The server decides everything.** It simulates 30 steps a second and sends 15 snapshots a second. The client sends inputs, predicts only its own player's movement, and smooths everyone else. Never trust the client with damage, money or purchases.
- **Movement is shared.** `stepPlayer` in `shared/physics.js` runs on both sides. If the two sides get different colliders or rules, players rubber-band.
- **Two maps in one module.** `useMap('duel' | 'ffa')` swaps exported values in `shared/map.js` (`FFA`, `G`, `ROT`, `points`, `castles`, `ISLES`, `SWORDS` and others). The server runs matches of both kinds in one process, so each Game selects its map before doing anything. Do not copy those values into constants at module load.
- **Castle coordinates.** Use `toWorld(t, across, depth)`, `depthOf(t, x, z)`, `acrossOf(t, x, z)` and `faceOut(t)`. Depth 0 is the outer face of the front wall, negative is towards the battlefield, the second gate is near 48 and the throne near 70. These work on both maps. `toZ`, `toD` and `TEAM_SIGN` are for the two-clan map only.
- **Free for All overrides hooks** of `Game`: `wave`, `goal` (where a unit walks), `structTarget`, `acquire` (whom it attacks), `unitHit`, `sendTo`, `noUpgrade`, `throneDown`, and the getters `siege`, `isleTimes`, `winterAt`, `frost`, `cannonRange`. Put a Free for All change there, not in an `if` inside `game.js`.
- **Minion orders in Free for All:** `u.dest` is the castle a unit was given, `u.meet` means it is still on its way to the middle, `u.wave` is its wave number.
- **Events:** the server calls `emit({ e: 'name', ... })`; the client handles them in `event()` in `main.js`. An event with `to` set reaches only that player id, so never use `to` for anything else (the target castle is `dest`).
- **Units use 14 bytes each.** The server's `unitBuffer()` and `readUnit()` in `client/src/net.js` must match. The last four bytes store current and maximum HP rounded up, each as a little-endian 16-bit integer. The high bit of maximum HP holds the second team bit. Keep HP at or below 32,767, unit counts at or below 255 and type numbers at or below 15.
- **Team colours** are in `TEAM` in `toon.js`: entries 0 and 1 are red and blue, 2 to 5 purple, green, orange and yellow. Use `pal(team)` to pick the right one.
- **Drawing many units:** minions are instanced in `class Crowd` (`chars.js`), with a fixed limit for each kind.
- **Shaders:** two materials with the same `onBeforeCompile` source share one compiled shader. If they should differ, give them different `customProgramCacheKey` values.

### Adding a siege unit or monster
1. `shared/items.js`: an entry in `SIEGE` and/or `SIEGE_FFA`, a number in `UNIT`, and its stats at that index of `UNITS`.
2. `server/game.js`: the name-to-type list in `buy`, the killer names in `killPlayer`, and any special behaviour (or `server/ffa.js` if only there).
3. `client/src/chars.js`: the model, its batch in `Crowd`, its drawing, and its shop icon.
4. `client/src/main.js`: the icon list, the name over the health bar, and its height and footsteps.
5. Tests, `README.md`, and the How to Play text in `ui.js`.

## 8. Run, test, publish

```
npm install
npm run dev                  # builds, then http://localhost:3000
npm test                     # 59 shared rules and 28 Free for All rules
npm run simulate -- 2 5      # five 2v2 bot matches
npm run simulate -- ffa 5    # five Free for All bot matches
```

Pushing to `main` has not been publishing the game by itself, even though `render.yaml` asks for it. To publish: Render dashboard, "clans-of-the-glen", Manual Deploy, Deploy latest commit, and wait about two minutes. Check https://clans-of-the-glen.onrender.com/healthz first: if `rooms` is above 0, people are in a lobby or match. Players refresh the page to get the new version.

## 9. Decisions to keep unless I say otherwise

- Minions barely hurt players. Only players can climb ladders.
- Cannons take at least 30 pickaxe hits, hit one target at a time, warn their owner, and cannot reach the isles in Free for All.
- Isle surges are announced only as they start, never in advance.
- The guide at the start of each match cannot be skipped, sits under the top bars, jumps to the isles when you leave the castle, and does not come back that match.
- In Free for All, every troop and monster goes through the centre first, stays on the roads, and fights enemies it meets (the Iron Giant and Fomorian Giant ignore everyone by design).
- Free for All always has four armies, with all four slots filled before starting, and every player gets 9 warriors and 3 archers a wave.
- The Glen Golem kills everyone in reach before walking on, and rolls into a ball to pass through doors.
- The Cù-Sìth is invisible to rivals and bites hard, with 1500 health, in every mode (asked for on 21 December 2026).
- Characters, art and names are original. Do not add copyrighted characters, music or models.

## 10. Known limits

- Evenly matched Free for All waves mostly wipe each other out in the middle; survivors need a player, upgrades or a monster to break through.
- Bot-only Free for All matches mostly last 30 to 50 minutes, and a rare one passes an hour.
- Free for All draws about 50% more than 2v2, so slow computers may need Low graphics.
- Accounts and saved progress do not exist. Matches live in the server's memory, so a restart ends them.
