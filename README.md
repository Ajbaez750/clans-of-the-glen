# Clans of the Glen

A cel-shaded castle siege in the Scottish Highlands: part war simulator, part MOBA. Two clans, one glen, 1v1 to 4v4, in the browser.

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

`npm test` checks the game rules against the real simulation. `npm run simulate -- 4 3` plays three bot-only 4v4 matches at full speed, for balance work.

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
- **Minions** march at the start and every 30 seconds, three warriors to each archer. They fight enemy minions, and only turn on players who strike them or who come within 3 m (warriors) or 6 m (archers) when no enemy minions are near. They lock onto giants and trolls.
- **Cannons** hit one target at a time, though shots from the back pair also burst: minions first, then players past the moat bridge, anywhere outside the walls. Hurt a player within range of their cannons and the cannons turn on you. Once on a player they stay on them until they die or leave range. Breaking one takes at least 30 pickaxe hits, and its clan is warned. There is one on each corner tower. The back pair covers the courtyard and wakes when the front gate falls. They mend slowly and never come back once destroyed.
- **Ladders** go on the enemy's front wall. Any player can climb them, minions cannot. Nobody can walk, wade or jump round to the sides or back of a castle.
- **Gates** open for their own clan. Enemies always see them shut. A gate struck in the last 3 seconds stays barred.
- **Iron and gold** pile up at your forge. Enemies can raid it. Its four upgrades, bought with pearls: more iron, more gold, a slow trickle of pearls, then faster pearls plus slow runes.
- **The clan chest** beside the merchant's stall stores all four currencies for the whole clan. What is inside is safe when you die. Enemies cannot open it.
- **Kelpie Pearls** rise on the west isle, one every 30 seconds. They buy team blessings, minion upgrades and forge upgrades.
- **Cailleach Runes** rise on the east isle from 10:00, one every 45 seconds. A countdown floats over each isle while you stand on it. They buy rams, catapults and monsters, up to the 36-rune Glen Golem. The golem was modelled in Blender (`tools/export-golem.py` turns the `.blend` into `client/models/golem.bin`). It is a little bigger than a doorway, so it curls into a boulder, rolls through any open gate or throne-room door, flattening whoever is in the way, and stands up again inside.
- **Excalibur** rises in its stone at 30:00, at one of two spots on the cross road; everyone is warned at 29:30. Hold E at the stone for 10 seconds without being hurt to pull it.
- Each isle **surges** at random: ten at once, announced only as it starts.
- Players carry pearls and runes themselves. A killer takes them; killed by anything else, you drop them. The clan chest keeps them safe, and the merchant can spend straight from it.
- You start, and come back after death, in your own throne room.
- Every match opens with a short guide under the progress bars: how to win, the forge, the merchant, the clan chest, the isles. Leaving the castle jumps to the isles, and then it is over for that match.
- **Death** costs you all your gear and supplies except the pickaxe. A player who lands the killing blow takes your iron, gold, pearls and runes; if a minion, monster or cannon killed you, they drop in a bag anyone can pick up for 90 seconds. You return to your throne room with 3 seconds of protection.
- **Winter** sets in at 25:00. Gates and thrones grow more brittle and cannons reload more slowly, so sieges always end.

## Where things live

| Path | What |
| --- | --- |
| `shared/items.js` | Prices, damage, health, isle spawn and surge times. Start here to rebalance |
| `shared/map.js`, `shared/physics.js` | World layout and movement, used by both server and client |
| `server/game.js` | The whole match simulation |
| `server/bot.js` | Computer players |
| `server/index.js` | Web server, lobbies, networking |
| `client/src/` | Rendering, characters, effects, sound, interface |

All models, textures, stained glass and sounds are generated in code. Fonts: Uncial Antiqua and Alegreya Sans (SIL Open Font License).
