/**
 * Tank game's deterministic weapon catalogue.
 *
 * damage is the nominal TOTAL damage budget for one shot. The simulator divides
 * that budget between child projectiles/effects. Dimensions are world pixels;
 * spread is degrees, or half the span of an impact salvo. Graphics use kind, iconVariant, color,
 * and projectile/effect dimensions, never external assets or random artwork.
 * Stable IDs are serialized in games and must not be changed casually.
 */
import { FUN_WEAPONS } from './fun-weapons.js';

const DEFAULTS = Object.freeze({
  damage: 60, radius: 24, count: 1, spread: 0, depth: 0, bounces: 0,
  reach: 0, width: 8, height: 0, chain: 0, build: 0,
  craterScale: 1, falloff: 1,
});

const families = [
  ['ballistic', [
    ['pinpoint', 'Pinpoint', 'Tiny, concentrated blast that leaves a small crater.', '#fef08a', {damage: 100, radius: 10, craterScale: .25, falloff: .35}],
    ['cannonball', 'Cannonball', 'Balanced shell with a medium blast and crater.', '#fde047', {damage: 78, radius: 25, craterScale: 1, falloff: 1}],
    ['big-bang', 'Big Bang', 'Broad blast with gentle damage falloff.', '#facc15', {damage: 65, radius: 54, craterScale: .55, falloff: .65}],
    ['crater-maker', 'Crater Maker', 'Deep excavation with a small damaging center.', '#eab308', {damage: 58, radius: 34, craterScale: 1.8, falloff: 1.8}],
    ['surface-slap', 'Surface Slap', 'Wide damage zone with very little digging.', '#f59e0b', {damage: 62, radius: 65, craterScale: .15, falloff: .5}],
    ['pressure-core', 'Pressure Core', 'A fierce central blast that falls off sharply.', '#fb923c', {damage: 96, radius: 40, craterScale: .7, falloff: 2.4}],
  ]],
  ['cluster', [
    ['triple-split', 'Triple Split', 'Splits into three closely grouped shells in the air.', '#fda4af', {damage: 84, radius: 19, count: 3, spread: 12}],
    ['six-pack', 'Six Pack', 'Six shells spread across a medium landing zone.', '#fb7185', {damage: 84, radius: 17, count: 6, spread: 32}],
    ['confetti-cannon', 'Confetti Cannon', 'Twelve small shells blanket a wide landing zone.', '#f43f5e', {damage: 78, radius: 12, count: 12, spread: 68, craterScale: .65}],
    ['tight-bouquet', 'Tight Bouquet', 'Nine small shells stay tightly grouped.', '#e11d48', {damage: 90, radius: 14, count: 9, spread: 8}],
    ['wide-bouquet', 'Wide Bouquet', 'Five large shells scatter in a very wide fan.', '#be123c', {damage: 82, radius: 25, count: 5, spread: 78}],
    ['twin-moons', 'Twin Moons', 'Two large shells split apart with a broad gap.', '#fecdd3', {damage: 88, radius: 32, count: 2, spread: 48, craterScale: 1.3}],
  ]],
  ['burst', [
    ['double-tap', 'Double Tap', 'Two impacts strike close together.', '#fdba74', {damage: 88, radius: 25, count: 2, spread: 8}],
    ['stitcher', 'Stitcher', 'Seven small impacts stitch a narrow line.', '#fb923c', {damage: 86, radius: 12, count: 7, spread: 18}],
    ['ripple-fire', 'Ripple Fire', 'Five medium impacts march across the ground.', '#f97316', {damage: 86, radius: 19, count: 5, spread: 45}],
    ['carpet-burst', 'Carpet Burst', 'Ten small impacts cover a broad strip.', '#ea580c', {damage: 80, radius: 13, count: 10, spread: 80, craterScale: .7}],
    ['triple-thunder', 'Triple Thunder', 'Three large impacts sweep a medium strip.', '#c2410c', {damage: 92, radius: 30, count: 3, spread: 38}],
    ['needle-line', 'Needle Line', 'Twelve tiny impacts form a tight damaging line.', '#ffedd5', {damage: 96, radius: 8, count: 12, spread: 12, craterScale: .3}],
  ]],
  ['bounce', [
    ['single-skip', 'Single Skip', 'Bounces once before detonating.', '#a7f3d0', {damage: 84, radius: 26, bounces: 1}],
    ['double-skip', 'Double Skip', 'Bounces twice before a compact explosion.', '#6ee7b7', {damage: 90, radius: 20, bounces: 2}],
    ['triple-skip', 'Triple Skip', 'Three bounces lead to a broad explosion.', '#34d399', {damage: 77, radius: 39, bounces: 3}],
    ['rubber-comet', 'Rubber Comet', 'Four bounces end in a deep crater.', '#10b981', {damage: 80, radius: 30, bounces: 4, craterScale: 1.5}],
    ['five-alive', 'Five Alive', 'Five bounces end in a tiny concentrated blast.', '#059669', {damage: 98, radius: 13, bounces: 5, craterScale: .4}],
    ['pinball', 'Pinball', 'Six bounces finish with a wide shallow blast.', '#d1fae5', {damage: 72, radius: 48, bounces: 6, craterScale: .3}],
  ]],
  ['roller', [
    ['short-roll', 'Short Roll', 'Rolls a short distance along the terrain, then explodes.', '#bef264', {damage: 90, radius: 23, reach: 55}],
    ['long-roll', 'Long Roll', 'Rolls far along the terrain before a compact explosion.', '#a3e635', {damage: 94, radius: 18, reach: 190}],
    ['breadcrumb-bombs', 'Breadcrumb Bombs', 'Leaves five small blasts along a medium rolling path.', '#84cc16', {damage: 84, radius: 16, count: 5, reach: 125}],
    ['steamroller', 'Steamroller', 'Leaves three large craters along a short rolling path.', '#65a30d', {damage: 88, radius: 29, count: 3, reach: 85, craterScale: 1.4}],
    ['runaway-marble', 'Runaway Marble', 'Leaves nine tiny blasts along a very long rolling path.', '#4d7c0f', {damage: 80, radius: 11, count: 9, reach: 310}],
    ['twin-wheels', 'Twin Wheels', 'Two broad blasts mark the ends of a long rolling path.', '#ecfccb', {damage: 86, radius: 37, count: 2, reach: 240, craterScale: .6}],
  ]],
  ['drill', [
    ['shallow-drill', 'Shallow Drill', 'Burrows just below impact before exploding.', '#93c5fd', {damage: 85, radius: 28, depth: 20}],
    ['deep-drill', 'Deep Drill', 'Burrows deep before a large underground blast.', '#60a5fa', {damage: 84, radius: 42, depth: 90, craterScale: 1.3}],
    ['double-auger', 'Double Auger', 'Two blasts cut down through a medium-depth shaft.', '#3b82f6', {damage: 90, radius: 23, count: 2, depth: 55}],
    ['spiral-drill', 'Spiral Drill', 'Five small blasts excavate a narrow deep shaft.', '#2563eb', {damage: 87, radius: 15, count: 5, depth: 115}],
    ['foundation-breaker', 'Foundation Breaker', 'Three broad blasts undermine the shallow surface.', '#1d4ed8', {damage: 80, radius: 34, count: 3, depth: 38}],
    ['core-sampler', 'Core Sampler', 'Eight tiny blasts bore a very deep narrow hole.', '#dbeafe', {damage: 82, radius: 10, count: 8, depth: 155, craterScale: 1.5}],
  ]],
  ['tunnel', [
    ['mole-run', 'Mole Run', 'Two underground blasts travel a short distance.', '#c4b5fd', {damage: 90, radius: 22, count: 2, depth: 22, reach: 80}],
    ['subway', 'Subway', 'Five blasts carve a long shallow tunnel.', '#a78bfa', {damage: 86, radius: 18, count: 5, depth: 24, reach: 220}],
    ['deep-subway', 'Deep Subway', 'Four large blasts carve a deep medium-length tunnel.', '#8b5cf6', {damage: 84, radius: 31, count: 4, depth: 65, reach: 155}],
    ['worm-trail', 'Worm Trail', 'Ten tiny blasts make a very long narrow tunnel.', '#7c3aed', {damage: 80, radius: 11, count: 10, depth: 32, reach: 340}],
    ['underground-twins', 'Underground Twins', 'Two broad underground blasts spread far apart.', '#6d28d9', {damage: 91, radius: 40, count: 2, depth: 42, reach: 205}],
    ['fault-line', 'Fault Line', 'Seven medium blasts cut a deep, long fault.', '#ede9fe', {damage: 84, radius: 23, count: 7, depth: 90, reach: 280, craterScale: 1.3}],
  ]],
  ['beam', [
    ['laser-pencil', 'Laser Pencil', 'A pinpoint energy orb arcs through the air, then bursts at the landing point.', '#67e8f9', {damage: 94, radius: 8, width: 4, reach: 1100, craterScale: .2}],
    ['light-bar', 'Light Bar', 'A broad glowing payload follows an arc and bursts into a wide flash.', '#22d3ee', {damage: 82, radius: 17, width: 28, reach: 420, craterScale: .4}],
    ['plasma-lance', 'Plasma Lance', 'A spinning plasma charge arcs into a focused hot impact.', '#06b6d4', {damage: 90, radius: 13, width: 12, reach: 850, craterScale: .65}],
    ['flashlight', 'Flashlight', 'A chunky light capsule arcs into a nearby broad flash.', '#0891b2', {damage: 70, radius: 25, width: 58, reach: 235, craterScale: .2}],
    ['cutting-ray', 'Cutting Ray', 'An arcing cutting charge lands and carves a deep trench along the ground.', '#0e7490', {damage: 85, radius: 10, width: 7, reach: 630, craterScale: 1.6}],
    ['sun-column', 'Sun Column', 'A bright ball of sunshine follows an arc and erupts in a wide impact.', '#cffafe', {damage: 78, radius: 22, width: 40, reach: 570, craterScale: .75}],
  ]],
  ['flame', [
    ['pilot-light', 'Pilot Light', 'Three fire impacts form a tight short fan.', '#fecaca', {damage: 94, radius: 17, count: 3, spread: 10, reach: 95, craterScale: .25}],
    ['campfire', 'Campfire', 'Seven fire impacts form a medium short fan.', '#fca5a5', {damage: 86, radius: 20, count: 7, spread: 35, reach: 140, craterScale: .3}],
    ['fire-fan', 'Fire Fan', 'Eleven small fire impacts form a very wide fan.', '#f87171', {damage: 78, radius: 14, count: 11, spread: 90, reach: 170, craterScale: .2}],
    ['dragon-breath', 'Dragon Breath', 'Five large fire impacts reach farther in a narrow fan.', '#ef4444', {damage: 90, radius: 26, count: 5, spread: 20, reach: 275, craterScale: .35}],
    ['ember-shower', 'Ember Shower', 'Fifteen tiny fire impacts cover a wide nearby area.', '#dc2626', {damage: 80, radius: 10, count: 15, spread: 65, reach: 220, craterScale: .15}],
    ['blowtorch', 'Blowtorch', 'Two concentrated fire impacts travel a long, tight path.', '#fee2e2', {damage: 98, radius: 15, count: 2, spread: 4, reach: 330, craterScale: .7}],
  ]],
  ['salvo', [
    ['time-bomb', 'Alarm Slam', 'One ringing blast bursts on contact.', '#f0abfc', {damage: 96, radius: 25, count: 1}],
    ['twin-timers', 'Double Chime', 'Two close blasts ring out together.', '#e879f9', {damage: 94, radius: 23, count: 2, spread: 12}],
    ['minefield', 'Firecracker Row', 'Five firecrackers race out from the landing spot.', '#d946ef', {damage: 86, radius: 20, count: 5, spread: 55}],
    ['slow-bloom', 'Boom Bouquet', 'Three flowers burst open across a broad strip.', '#c026d3', {damage: 90, radius: 33, count: 3, spread: 72}],
    ['popcorn-mines', 'Popcorn Burst', 'Nine kernels pop outwards on impact.', '#a21caf', {damage: 80, radius: 12, count: 9, spread: 100}],
    ['buried-clock', 'Clock Crusher', 'A huge clock smashes into the ground and digs a deep crater.', '#fae8ff', {damage: 88, radius: 40, count: 1, depth: 22, craterScale: 1.5}],
  ]],
  ['builder', [
    ['dirt-dumpling', 'Dirt Dumpling', 'A small impact piles a tall narrow earth mound.', '#d6d3d1', {damage: 54, radius: 18, height: 55, width: 35, build: 1}],
    ['sandbar', 'Sandbar', 'An impact spreads a low, wide mound.', '#a8a29e', {damage: 58, radius: 34, height: 22, width: 130, build: 1}],
    ['hill-drop', 'Hill Drop', 'An impact builds a large rounded hill.', '#78716c', {damage: 65, radius: 43, height: 62, width: 100, build: 1}],
    ['wall-drop', 'Wall Drop', 'An impact builds a very tall narrow mound.', '#57534e', {damage: 55, radius: 20, height: 105, width: 42, build: 1}],
    ['earth-blanket', 'Earth Blanket', 'A broad impact adds a shallow layer of terrain.', '#44403c', {damage: 60, radius: 58, height: 14, width: 210, build: 1}],
    ['mountain-maker', 'Mountain Maker', 'A heavy impact builds a broad, tall mountain.', '#e7e5e4', {damage: 70, radius: 52, height: 90, width: 160, build: 1}],
  ]],
  ['carver', [
    ['posthole', 'Posthole', 'Cuts a narrow deep hole at impact.', '#94a3b8', {damage: 91, radius: 17, width: 16, depth: 105, reach: 24}],
    ['ditch-digger', 'Ditch Digger', 'Cuts a medium-width shallow trench.', '#64748b', {damage: 78, radius: 25, width: 36, depth: 28, reach: 150}],
    ['canyon-cut', 'Canyon Cut', 'Cuts a wide deep trench over a short distance.', '#475569', {damage: 83, radius: 35, width: 70, depth: 80, reach: 90}],
    ['road-grader', 'Road Grader', 'Cuts a very long, shallow channel.', '#334155', {damage: 72, radius: 28, width: 55, depth: 16, reach: 330}],
    ['razor-groove', 'Razor Groove', 'Cuts a very narrow, long, deep channel.', '#1e293b', {damage: 90, radius: 12, width: 12, depth: 60, reach: 245}],
    ['basin-maker', 'Basin Maker', 'Cuts a broad medium-depth basin.', '#cbd5e1', {damage: 76, radius: 44, width: 115, depth: 42, reach: 160}],
  ]],
  ['lightning', [
    ['single-bolt', 'Single Bolt', 'One concentrated lightning strike at impact.', '#c7d2fe', {damage: 98, radius: 19, count: 1, chain: 0, craterScale: .3}],
    ['forked-bolt', 'Forked Bolt', 'Three closely grouped lightning branches.', '#a5b4fc', {damage: 92, radius: 18, count: 3, chain: 1, spread: 18, craterScale: .3}],
    ['storm-front', 'Storm Front', 'Seven lightning strikes cover a broad area.', '#818cf8', {damage: 80, radius: 15, count: 7, chain: 0, spread: 90, craterScale: .35}],
    ['chain-reaction', 'Chain Reaction', 'Two main strikes branch into a longer lightning chain.', '#6366f1', {damage: 86, radius: 20, count: 2, chain: 4, spread: 28, craterScale: .3}],
    ['thunder-grid', 'Thunder Grid', 'Five branching strikes form a medium-width storm.', '#4f46e5', {damage: 84, radius: 23, count: 5, chain: 2, spread: 55, craterScale: .5}],
    ['ground-current', 'Ground Current', 'One main strike sends a long chain across the ground.', '#e0e7ff', {damage: 88, radius: 15, count: 1, chain: 6, spread: 12, reach: 180, craterScale: .2}],
  ]],
  ['wave', [
    ['short-ripple', 'Short Ripple', 'Two ground-following pulses travel a short distance.', '#99f6e4', {damage: 91, radius: 22, count: 2, reach: 70}],
    ['rolling-thunder', 'Rolling Thunder', 'Four broad ground pulses travel a medium distance.', '#5eead4', {damage: 87, radius: 33, count: 4, reach: 180}],
    ['long-wave', 'Long Wave', 'Nine narrow pulses follow the terrain a long way.', '#2dd4bf', {damage: 81, radius: 13, count: 9, reach: 360}],
    ['earthquake', 'Earthquake', 'Six deep-cutting pulses ripple through nearby terrain.', '#14b8a6', {damage: 85, radius: 27, count: 6, reach: 230, craterScale: 1.5}],
    ['soft-swell', 'Soft Swell', 'Three very broad pulses leave only shallow craters.', '#0d9488', {damage: 76, radius: 48, count: 3, reach: 150, craterScale: .25}],
    ['rapid-ripple', 'Rapid Ripple', 'Twelve tiny pulses race across a very long ground path.', '#ccfbf1', {damage: 80, radius: 9, count: 12, reach: 440, craterScale: .45}],
  ]],
];

// Playful originals remain mechanically identical: stable IDs, damage, and saved-game data.
const CLASSIC_REMIX = {
  "cannonball": [
    "Cannon-BONK",
    "A sturdy shell that announces its arrival with an enormous bonk.",
    "toy",
    "💥"
  ],
  "big-bang": [
    "Big Bada-Boom",
    "An enormous noisy blast with wide, gentle damage falloff.",
    "toy",
    "💥"
  ],
  "surface-slap": [
    "Giant High-Five",
    "A giant invisible high-five slaps across the ground without much digging.",
    "toy",
    "✋"
  ],
  "six-pack": [
    "Six Pack of Surprises",
    "Six little surprises scatter over a medium-sized landing area.",
    "toy",
    "🎁"
  ],
  "confetti-cannon": [
    "Confetti Cannon",
    "A dozen tiny shells put on a very loud confetti show.",
    "toy",
    "🎉"
  ],
  "rubber-comet": [
    "Bouncy Doom Ball",
    "A squishy-looking comet bounces four times before it makes a deep crater.",
    "toy",
    "🏀"
  ],
  "five-alive": [
    "Five Bounces of Doom",
    "Five tiny rebounds end with one concentrated pop.",
    "toy",
    "🪀"
  ],
  "breadcrumb-bombs": [
    "Breadcrumb Bombs",
    "A runaway bread roll leaves five crumbly explosions in its wake.",
    "food",
    "🍞"
  ],
  "runaway-marble": [
    "Runaway Marble",
    "A runaway shiny marble sprinkles nine little surprises along its path.",
    "toy",
    "🔵"
  ],
  "spiral-drill": [
    "Crazy Straw Drill",
    "A spinning crazy straw burrows deeply, firing five charges.",
    "school",
    "🥤"
  ],
  "mole-run": [
    "Mole's Day Out",
    "A very busy underground mole leaves two explosive surprises.",
    "backyard",
    "🐾"
  ],
  "subway": [
    "Subway Express",
    "Five booms mark the route of a very enthusiastic underground train.",
    "toy",
    "🚇"
  ],
  "flashlight": [
    "World's Biggest Flashlight",
    "The world's least subtle flashlight lobs a brilliant glowing ball into a broad flash.",
    "science",
    "🔦"
  ],
  "pilot-light": [
    "Birthday Candle",
    "Three birthday-candle flames make a little surprise party.",
    "food",
    "🕯️"
  ],
  "campfire": [
    "Campfire Surprise",
    "Seven flames turn a cozy campfire into an unexpected event.",
    "backyard",
    "🔥"
  ],
  "dragon-breath": [
    "Dragon's Bad Breath",
    "A dragon really should have brushed its teeth before this five-flame blast.",
    "gross",
    "🐉"
  ],
  "popcorn-mines": [
    "Popcorn Burst",
    "Nine tiny charges go pop-pop-pop across a very wide strip.",
    "food",
    "🍿"
  ],
  "dirt-dumpling": [
    "Dirt Dumpling",
    "A large earth dumpling drops in and builds a tall narrow mound.",
    "food",
    "🥟"
  ],
  "sandbar": [
    "Sandcastle Surprise",
    "A generous shovel of sand makes a low wide mound.",
    "backyard",
    "🏖️"
  ],
  "mountain-maker": [
    "Mountain-in-a-Box",
    "Unpack a whole mountain in one extremely impractical delivery.",
    "toy",
    "⛰️"
  ],
  "posthole": [
    "Super Hole Punch",
    "A giant office hole punch digs a narrow deep shaft.",
    "school",
    "🕳️"
  ],
  "road-grader": [
    "Lunch Tray Scraper",
    "An oversized lunch tray scrapes a very long shallow channel.",
    "school",
    "🍽️"
  ],
  "forked-bolt": [
    "Lightning Fork",
    "A giant electric fork sends three lightning branches to dinner.",
    "science",
    "🍴"
  ],
  "ground-current": [
    "Sock Shuffle",
    "The most powerful socks-on-carpet static shock ever.",
    "house",
    "🧦"
  ],
  "soft-swell": [
    "Jelly Belly Wave",
    "Three huge jiggly pulses travel along the ground.",
    "food",
    "🍮"
  ],
  "rapid-ripple": [
    "Wigglequake",
    "A dozen little ripples wiggle rapidly across the ground.",
    "toy",
    "🪱"
  ]
};
const legacy = families.flatMap(([kind, entries]) =>
  entries.map(([id, name, description, color, stats], iconVariant) => {
    const remix = CLASSIC_REMIX[id];
    return Object.freeze({
      ...DEFAULTS, id, name: remix?.[0] || name, description: remix?.[1] || description,
      color, kind, icon: kind, iconVariant, ...stats,
      ...(remix ? {theme: remix[2], symbol: remix[3], playful:true} : {}),
    });
  })
);
// Damage and excavation are separate. Keep the advertised maximum and crater
// of each shell while giving nearby tanks a graded share of the same shot.
const precision = new Set([
  'pinpoint','pressure-core','five-alive','laser-pencil','plasma-lance','cutting-ray',
  'ruler-zap','posthole','razor-groove','hockey-puck-slider','pencil-drill',
  'long-roll','single-bolt','blowtorch','needle-line','core-sampler','double-skip',
  'stapler-double-tap','robot-finger'
]);
const broad = new Set([
  'big-bang','surface-slap','pancake-plop','pillow-puff','mud-pie-mortar','meatball-meteor',
  'triple-skip','pinball','soccer-ball-skip','bowling-ball-blitz','flashlight',
  'toothpaste-tsunami','bubble-ray','sun-column','stink-bomb','buried-clock',
  'earth-blanket','mountain-maker','ice-cream-mountain','slime-slap','hill-drop',
  'basin-maker','vacuum-trench','canyon-cut','deep-drill','ground-current','snot-rocket'
]);
// Stable IDs keep inventories, legacy replays and rematches readable.
const specials={
 'pressure-core':['Black Hole','🕳️','Vortex','Pulls the target into the core, then blasts it out the other side.'],
 'light-bar':['Portal Punch','🌀','Portal','Drops the target through a portal on the other side of the shooter.'],
 'single-skip':['Fetch!','🐕','Fetch','A dog scoops up the tank, shakes it and carries it back toward you.'],
 'twin-moons':['Alien Abduction','🛸','UFO','Twin pods call a saucer to beam the target across the battlefield.'],
 'five-alive':['T-Rex Express','🦖','Dino','A hungry dinosaur swallows a tank and poops it out behind its tail.'],
 'long-roll':['Rocket Pants','🚀','Rocket','A rolling booster attaches to the target and sends it skyward.'],
 'single-bolt':['The Claw','🕹️','Claw','A crane plucks the tank from its perch and drops it near the middle.'],
 'short-ripple':['Seesaw','⚖️','Launch','One end sinks while the far end springs up under the target.'],
 'razor-groove':['Zipper','🤐','Sink','A narrow seam widens as it travels, swallowing tanks on both edges.'],
 'double-skip':['Wrecking Ball','⚓','Swing','Swings the target through a half-circle and hurls it away.'],
 'twin-wheels':['Boomerang','🪃','Return','Rolls out and back. Both passes can score.'],
 'subway':['Trading Places','🔄','Swap','A tunnel links both tanks and swaps their positions on a hit.']
};
// Distances are in battlefield units. Lift and direction are independent of score.
const styles={
 Launch:'big-bang:135 home-run-howitzer:238 jack-in-the-box:112 wall-drop:75 soda-geyser:50 toaster-trouble:85 brick-avalanche:66 hill-drop:80 dirt-dumpling:52 sun-column:35',
 Bounce:'pinball:225 rubber-duck-bounce:150 rubber-comet:174 tennis-ball-barrage:112 soccer-ball-skip:165 dodgeball-deluge:100 pancake-plop:62 triple-skip:126 popcorn-mines:118 bubble-bath-bombs:74',
 Pull:'vacuum-trench:176 magnet-mayhem:190 rake-ripper:74 yo-yo-laser:132 worm-trail:90 spaghetti-storm:55 buried-clock:38',
 Roll:'bowling-ball-blitz:215 steamroller:200 wind-up-racer:158 runaway-marble:136 runaway-suitcase:127 short-roll:78 meatball-meteor:118 pickle-ricochet:95 breadcrumb-bombs:68',
 Slide:'ice-cream-mountain:106 mountain-maker:90 sandbar:76 earth-blanket:58 slime-slap:98 snot-rocket:85 mud-pie-mortar:48 hockey-puck-slider:164 toothpaste-tsunami:140 garden-hose-jet:88',
 Sink:'posthole canyon-cut ditch-digger basin-maker deep-drill double-auger shallow-drill spiral-drill core-sampler foundation-breaker pencil-drill crater-maker mole-run deep-subway underground-twins fault-line cutting-ray',
 Spin:'tornado-in-a-jar:180 confetti-cannon:70 forked-bolt:80 paper-plane-squadron:106',
 Float:'bubble-ray:106 pillow-puff:75 marshmallow-meltdown:57 sock-avalanche:86 soft-swell:45',
 Shove:'surface-slap:142 robot-finger:118 leaf-blower-blast:176 dragon-breath:125 blowtorch:47 fire-fan:80 sprinkler-spray:88 stink-bomb:90 rotten-egg-rain:82 lawn-gnome-drop:55 eraser-sweep:120 road-grader:110',
 Ripple:'burpquake:125 earthquake:95 rolling-thunder:112 long-wave:152 rapid-ripple:78 ground-current:65 thunder-grid:42 storm-front:64 domino-disaster:68 ripple-fire:48',
 Scatter:'triple-split:54 six-pack:62 tight-bouquet:44 wide-bouquet:76 double-tap:32 stitcher:44 carpet-burst:96 triple-thunder:67 cereal-shower:51 minefield:72 slow-bloom:48 time-bomb:86 twin-timers:70 ember-shower:69',
 Pin:'pinpoint laser-pencil plasma-lance ruler-zap needle-line stapler-double-tap backpack-bonk pilot-light campfire flashlight chain-reaction'
};
const motions=new Map();
for(const [kind,ids] of Object.entries(styles))for(const token of ids.split(' ')){
 const [id,distance]=token.split(':');motions.set(id,[kind,Number(distance)||0]);
}
const travel={Dino:188,Fetch:217,UFO:300,Claw:175,Portal:210,Launch:105,Rocket:265,Vortex:148,Swing:160,Return:100,Swap:0,Sink:0};
const contacts=new Set(['pinpoint','laser-pencil','plasma-lance','ruler-zap','backpack-bonk']);
const verbs={
 Pull:'Pulls the tank back toward the blast.',Roll:'Sends the tank tumbling along the ground.',
 Sink:'Collapses the lip beneath a nearby tank.',Spin:'Whirls the tank into the air.',Slide:'Slides the tank downhill.',
 Launch:'Launches the tank in a high arc.',Bounce:'Bounces the tank across the ground.',Shove:'Shoves the tank sideways.',
 Float:'Floats the tank gently away.',Ripple:'Moves the tank in a series of jolts.',Scatter:'Scatters tanks away from the blast.',
 Pin:'Concentrates damage without a big throw.'
};
function payload(w){
 const special=specials[w.id];
 const [motion,distance]=special?[special[2],travel[special[2]]]:motions.get(w.id)||['Kick',0];
 const direct=contacts.has(w.id);
 const splash=direct?0:Math.max(w.splash, motion==='Sink'?58:motion==='Pull'?96:motion==='Scatter'?64:45);
 const description=special?.[3]||[w.description,verbs[motion]].filter(Boolean).join(' ');
 return {...w,motion,distance,direct,splash,splashFalloff:Math.min(w.splashFalloff,.85),
   name:special?.[0]||w.name,symbol:special?.[1]||w.symbol,emblem:special?.[1],description,
   zone:direct?'Direct':splash>=80?'Wide':'Splash'};
}

// A volley rarely lands every pellet. Display the centered damage per impact,
// plus the number of possible hits, using the same rounding as the engine.
export function damageCard(w,hp=false){
 const n=w.kind==='carver'?Math.ceil((w.id==='posthole'?0:Math.min(w.reach,400))/12)+1:
   w.motion==='Return'?2:w.count||1;
 const crit=hp&&['ballistic','cluster','burst','bounce','salvo','roller'].includes(w.kind);
 const hit=x=>crit?Math.ceil(Math.round(x)*1.2):Math.round(x);
 const each=hit(w.damage/n/(w.chain?2:1)),branch=w.chain?hit(w.damage/n/2/w.chain):0;
 const total=n*(each+(w.chain||0)*branch);
 return {each,n,total,branch,formula:w.chain?n+' × ('+each+' + '+w.chain+' × '+branch+')':n>1?n+' × '+each:String(each)};
}

function tune(w) {
  const focus = precision.has(w.id), wide = broad.has(w.id);
  const fan = ['burst','cluster','salvo'].includes(w.kind) && w.count > 1;
  const splash = Math.max(w.radius, focus ? 22 : wide ? 84 : fan ? (w.count >= 7 ? 41 : 52) : w.count > 1 ? 46 : 59);
  const splashFalloff = focus ? w.falloff : Math.min(w.falloff, wide ? .72 : .9);
  return Object.freeze(payload({...w, splash, splashFalloff}));
}
export const ORIGINAL_WEAPON_COUNT = legacy.length;
export const WEAPONS = Object.freeze([
  ...legacy,
  ...FUN_WEAPONS.map(weapon => ({...DEFAULTS, ...weapon, funNew:true})),
].map(tune));

const byId = new Map(WEAPONS.map(weapon => [weapon.id, weapon]));

/** Returns undefined for an unknown ID so invalid saves cannot change weapons. */
export function weaponById(id) {
  return byId.get(id);
}

export const WEAPON_KINDS = Object.freeze(families.map(([kind]) => kind));
