/** Cannon health. Pickaxe tiers take 60, 48, 39 and 30 hits; no pickaxe may ever need fewer than 30. */
export const CANNON_HP = 6000, MIN_PICK_HITS = 30;
// Currencies: fe = iron, au = gold (both personal, from the forge);
// pe = Kelpie Pearls, ru = Cailleach Runes (carried by whoever picks them up, from the isles).
export const CUR = {
  fe: { name: 'Iron', color: '#c3ccd6' }, au: { name: 'Gold', color: '#ffcc4a' },
  pe: { name: 'Kelpie Pearls', color: '#6fe6ff' }, ru: { name: 'Cailleach Runes', color: '#c79bff' },
};
export const WEAPONS = [
  { id: 'sword0', name: 'Squire Sword', dmg: 22, cd: 0.55, range: 2.9, arc: 0.35 },
  { id: 'sword1', name: 'Highland Broadsword', dmg: 31, cd: 0.52, range: 3.0, arc: 0.3, cost: { fe: 45 }, desc: 'Quick, honest steel.' },
  { id: 'axe', name: 'Lochaber Axe', dmg: 44, cd: 0.78, range: 3.6, arc: 0.1, cost: { fe: 95 }, desc: 'Long reach and a wide cleave.' },
  { id: 'claymore', name: 'Claymore', dmg: 62, cd: 0.85, range: 3.7, arc: 0.1, cost: { fe: 180 }, desc: 'Great two-hand blade. Heavy swings.' },
  { id: 'excalibur', name: 'Excalibur', dmg: 135, cd: 0.5, range: 4.4, arc: -0.2, legendary: true, desc: 'Pulled from the stone. Leap with right click, crash down, cleave everything. Lost if you fall.' },
  { id: 'warhammer', name: "Thane's Warhammer", dmg: 88, cd: 0.92, range: 3.8, arc: 0, cost: { au: 70 }, desc: 'The strongest weapon gold can buy. Slow, wide, crushing blows.' },
];
export const SHIELDS = [
  { id: 'shield0', name: 'Wooden Targe', block: 0.5 },
  { id: 'shield1', name: 'Studded Targe', block: 0.68, cost: { fe: 55 }, desc: 'Blocks 68% of frontal damage.' },
  { id: 'shield2', name: "Knight's Heater", block: 0.85, cost: { fe: 140 }, desc: 'Blocks 85% of frontal damage.' },
];
export const ARMORS = [
  { id: 'armor0', name: 'Linen & Plaid', red: 0 },
  { id: 'armor1', name: 'Leather Jack', red: 0.14, cost: { fe: 50 }, desc: 'Take 14% less damage.' },
  { id: 'armor2', name: 'Chainmail Hauberk', red: 0.27, cost: { fe: 120 }, desc: 'Take 27% less damage.' },
  { id: 'armor3', name: "Knight's Plate", red: 0.4, cost: { fe: 250 }, desc: 'Take 40% less damage.' },
  { id: 'armor4', name: 'Heavy Armor', red: 0.52, cost: { au: 80 }, desc: 'Take 52% less damage. The thickest plate in the glen.' },
];
export const RANGED = [
  null,
  { id: 'bow', name: 'Hunting Bow', dmg: 24, cd: 0.95, speed: 46, ammo: 12, cost: { au: 10 }, desc: 'Comes with 12 arrows.' },
  { id: 'longbow', name: 'Longbow', dmg: 40, cd: 1.15, speed: 60, ammo: 12, cost: { au: 26 }, desc: 'Flatter and deadlier. 12 arrows.' },
  { id: 'ballista', name: 'Hand Ballista', dmg: 45, cannon: 340, cd: 2.6, speed: 55, ammo: 2, cost: { au: 48 }, desc: 'Built to crack cannon turrets. Comes with 2 bolts.' },
];
export const PICKS = [
  null,
  { id: 'pick1', name: 'Iron Pickaxe', gate: 48, cannon: 100, cost: { fe: 60 }, desc: 'Breaks gates and cannons. Yours for good, even after death.' },
  { id: 'pick2', name: 'Steel Pickaxe', gate: 72, cannon: 125, cost: { au: 22 }, desc: 'Permanent. +50% against gates, +25% against cannons.' },
  { id: 'pick3', name: 'Pearl-tempered Pickaxe', gate: 105, cannon: 155, cost: { pe: 8 }, desc: 'Permanent. Double against gates, +55% against cannons.' },
  { id: 'pick4', name: 'Rune-forged Pickaxe', gate: 150, cannon: 200, cost: { ru: 8 }, desc: 'Permanent. Triple against gates, double against cannons.' },
];
export const CONSUM = {
  arrows: { name: 'Arrows ×8', give: 8, cost: { au: 2 }, desc: 'For bow or longbow.' },
  bolts: { name: 'Ballista Bolts ×2', give: 2, cost: { au: 9 }, desc: 'Dear, but cannons hate them.' },
  bomb: { name: 'Powder Keg', give: 1, max: 5, cost: { au: 7 }, desc: 'Throw it. Blasts people, barricades and gates.' },
  wall: { name: 'Wooden Barricade', give: 1, max: 5, cost: { au: 4 }, desc: 'Cover against arrows. Place in front of you.' },
  ladder: { name: 'Siege Ladder', give: 1, max: 2, cost: { au: 14 }, desc: 'Place against the enemy front wall. Any player can climb it, friend or foe. Minions cannot.' },
  haggis: { name: 'Haggis', give: 1, max: 5, cost: { fe: 18 }, desc: 'Eat to restore 60 health.' },
};
export const TEAMUP = {
  armor: { name: 'Blessed Mail', cost: [4, 7, 11], cur: 'pe', desc: 'All players take 8% less damage per level.' },
  damage: { name: 'Kelpie-honed Edges', cost: [4, 7, 11], cur: 'pe', desc: 'All player weapons deal +12% damage per level.' },
  hearth: { name: 'Hearth Blessing', cost: [3, 5, 8], cur: 'pe', desc: 'Teammates heal +4 health/s per level inside the castle.' },
  pillar: { name: 'Gate-tower Archers', cost: [3, 5, 8], cur: 'pe', desc: 'One more archer on each of the two gate towers.' },
  forge: { name: 'Bellows of the Deep', cost: [4, 8, 12, 16], cur: 'pe', desc: 'Your forge is at its best: more iron and gold, plus pearls and runes.', levels: [
    'Level 1: your forge makes 80% more iron.', 'Level 2: your forge makes twice the gold.', 'Level 3: your forge also makes a pearl every 40 seconds.', 'Level 4: a pearl every 20 seconds, and a rune every 60 seconds.'] },
  mdmg: { name: 'Sharpened Spears', cost: [3, 5, 8], cur: 'pe', desc: 'Minions deal +20% damage per level.' },
  mhp: { name: 'Clan Mail', cost: [3, 5, 8], cur: 'pe', desc: 'Minions gain +20% health per level.' },
  mwave: { name: 'Muster the Clan', cost: [4, 7, 11], cur: 'pe', desc: 'Each wave brings +2 warriors (and an archer on levels 2 and 3).' },
};
/** What each forge level does: iron and gold are multipliers, pearl and rune are seconds apiece (0 = none), cap is how many can lie waiting. */
export const FORGE = { iron: [1, 1.8, 1.8, 1.8, 1.8], gold: [1, 1, 2, 2, 2], pearl: [0, 0, 0, 40, 20], rune: [0, 0, 0, 0, 60], cap: { fe: 140, au: 30, pe: 10, ru: 6 } };
export const SIEGE = {
  ram: { name: 'Battering Ram', cost: { ru: 8 }, desc: 'Rams both gates, then the throne.' },
  catapult: { name: 'Catapult', cost: { ru: 10 }, desc: 'Fires from outside, then moves through each gate to attack the next target.' },
  irongiant: { name: 'Iron Giant', cost: { fe: 500 }, desc: 'A walking furnace in riveted plate. Ignores everyone, shrugs off arrows, hammers down gates and then the throne.' },
  hound: { name: 'Cù-Sìth', cost: { ru: 5 }, monster: true, desc: 'Unseen by rival players, who cannot hurt it either. Tears through their warriors and archers to clear the road for yours, then gnaws at gate and throne. Only troops can kill it.' },
  troll: { name: 'Glen Troll', cost: { ru: 15 }, monster: true, desc: 'Ground-shaking splash blows that stun. Charges nearby players, clears minions, then gates.' },
  giant: { name: 'Fomorian Giant', cost: { ru: 24 }, monster: true, desc: 'Enormous, with 10000 HP. Ignores everyone, punches gates down with brass knuckles, ducks through the doorways and punches the throne.' },
  golem: { name: 'Glen Golem', cost: { ru: 36 }, monster: true, desc: 'A walking hillside. Very slow, very tough. Its blows crush all around it, and it rolls through broken gates like a boulder.' },
};
/** What the merchant of a free for all sells instead: gold for the siege engines. The Iron Giant and the unseen Cù-Sìth are the same everywhere. */
export const SIEGE_FFA = {
  ram: { ...SIEGE.ram, cost: { au: 100 } },
  catapult: { ...SIEGE.catapult, cost: { au: 150 } },
  irongiant: SIEGE.irongiant,
  hound: SIEGE.hound,
  troll: SIEGE.troll, giant: SIEGE.giant, golem: SIEGE.golem,
};
/** The unseen Cù-Sìth, in every mode. Its health and bite never change over a match. gate: what one bite does to a gate or throne. */
export const GHOST = { hp: 1500, bite: 100, cleave: 0.4, reach: 2.2, cd: 0.8, sight: 26, gate: 12 };
export const UNIT = { WARRIOR: 0, ARCHER: 1, GIANT: 2, TROLL: 3, HOUND: 4, RAM: 5, CATAPULT: 6, GUARD: 7, GOLEM: 8, IRON: 9 };
/** Playtests offer the troops and siege equipment from their own map. */
const freeOrders = (siege) => ({
  ...Object.fromEntries(Object.entries(siege).map(([item, o]) => ['free-' + item, { item, name: o.name, icon: item }])),
  'free-warrior': { type: UNIT.WARRIOR, name: 'Warrior', icon: 'mwave' },
  'free-archer': { type: UNIT.ARCHER, name: 'Archer', icon: 'bow' },
  'free-pillar': { item: 'pillar', name: TEAMUP.pillar.name, icon: 'pillar' },
});
export const FFA_TEST_UNITS = freeOrders(SIEGE_FFA), VERSUS_TEST_UNITS = freeOrders(SIEGE);
export const TEST_TROOP_LIMIT = 40;
export const UNITS = [
  { hp: 100, r: 0.45, h: 1.8, speed: 3.6, dmg: 10, cd: 1.15, range: 1.9, gate: 4 },
  { hp: 70, r: 0.45, h: 1.8, speed: 3.6, dmg: 9, cd: 1.7, range: 15, gate: 2 },
  { hp: 10000, r: 1.5, h: 6.4, speed: 2.5, dmg: 0, cd: 3.2, range: 3.2, gate: 330 },
  { hp: 3500, r: 1.2, h: 4.6, speed: 2.9, dmg: 128, cd: 3.4, range: 3.6, gate: 255, splash: 7 },
  { hp: 1500, r: 0.8, h: 2.0, speed: 7.2, dmg: 100, cd: 0.8, range: 2.4, gate: 12 }, // the Cù-Sìth: GHOST holds its real bite and gate damage
  { hp: 1700, r: 1.6, h: 2.8, speed: 2.4, dmg: 0, cd: 3.6, range: 4.6, gate: 210 },
  { hp: 900, r: 1.6, h: 2.6, speed: 2.2, dmg: 0, cd: 6.5, range: 48, gate: 190 },
  { hp: 80, r: 0.45, h: 1.8, speed: 0, dmg: 9, cd: 1.6, range: 27, gate: 0 },
  { hp: 13000, r: 2.2, h: 7.4, speed: 1.3, dmg: 190, cd: 7.5, range: 4, gate: 1150, splash: 7.5 },
  { hp: 3400, r: 1.4, h: 5.8, speed: 2.3, dmg: 0, cd: 3.4, range: 3.2, gate: 260 },
];
/** Glen Troll: it charges any rival player who comes within sight metres, and each blow stuns the warriors, archers and players it lands on for stun seconds. */
export const TROLL_RAGE = { sight: 17, stun: 1 };
/** The golem is bigger than a doorway: near one that stands open it curls up (fold seconds), rolls through (speed), and unfolds. Anyone under it is flattened. */
/** Golem: seconds between blows while anyone is left in reach (it stands its ground until they are dead), and that reach. */
export const CRUSH = { cd: 3.2, reach: 6.5 };
/** Each Fomorian giant punch takes this share of a gate's full health (winter frost still adds to it). */
export const GIANT_GATE = 0.07;
/** Depth bands round the front and throne-room doorways where the Fomorian giant ducks to fit through. */
export const DUCK = [[-4, 8], [42, 54]];
export const ROLL = { fold: 1, speed: 4.6, dmg: 70, r: 3.1, doors: [[-5.4, 9.4], [40.6, 55.4]] };
/** Excalibur: when its stone rises (seconds), how long before that everyone is warned, and how long the sword takes to pull. */
export const SWORD = { at: 1800, warn: 30, pull: 10, reach: 2.9 };
/** Minute at which winter sets in and sieges start getting easier, so every war ends. */
export const WINTER = 25;
export const PLAYER_HP = 150;
/** Warriors and archers barely scratch players, however upgraded they are. */
export const MINION_VS_PLAYER = 1.5;
/** Treasure isles: one pearl or rune every `every` seconds from `from` on, plus surges that come at random and without warning. */
export const GENS = [
  { side: 0, from: 0, every: 30, cur: 'pe', word: 'pearl', isle: 'west' },
  { side: 1, from: 600, every: 45, cur: 'ru', word: 'rune', isle: 'east' },
];
/** Free for all: runes start at 5:00 instead of 10:00. */
export const GENS_FFA = [GENS[0], { ...GENS[1], from: 300 }];
/** Seconds until an isle's next regular spawn at match time t. */
export const nextSpawn = (ev, t) => (t < ev.from ? ev.from - t : ev.every - ((t - ev.from) % ev.every));
export const SURGE = { count: 10, over: 14, first: [60, 240], gap: [150, 330] };
