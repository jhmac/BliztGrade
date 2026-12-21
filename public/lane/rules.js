/* Kingdom Riot rules: every number you might want to tune lives here.
   Works in the browser (window.LANE_RULES) and in Node (require).
   Distances are in "steps": the battlefield runs from 0 (your castle) to 100 (the rival's castle).
   Times are in seconds unless the name ends in _MS. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.LANE_RULES = factory(); })(typeof self !== 'undefined' ? self : this, function () {
  const RULES = {
    // Working title. Change it here and every screen follows.
    GAME_NAME: 'Kingdom Riot',
    WORLD: 'bloomhaven',

    // Match clock
    MATCH_SEC: 180,          // 3 minutes
    OVERTIME_SEC: 60,        // played only when tied, with double energy
    TICK_HZ: 20,             // server simulation steps per second
    COUNTDOWN_SEC: 3,        // "3, 2, 1, Riot!" before the first question

    // Energy
    ENERGY_MAX: 10,
    ENERGY_START: 4,
    ENERGY_CORRECT: 3,       // a right answer
    ENERGY_FAST_BONUS: 1,    // extra if answered in the first third of the time limit
    FAST_FRACTION: 1 / 3,
    ENERGY_WRONG: 0,         // a wrong answer (or running out of time) earns nothing...
    LOCKOUT_SEC: 2,          // ...and locks you out for 2 seconds while the right answer shows
    // Guessing is not a strategy: a wrong answer in the first third of the time (a likely guess)
    // pauses 3 seconds more, and 2 more for each quick miss in a row, up to 10 in all.
    // An honest slow miss only ever costs the 2 seconds above. Set these to 0 to turn them off.
    LOCKOUT_GUESS_EXTRA_SEC: 3,
    LOCKOUT_GUESS_STREAK_SEC: 2,
    LOCKOUT_MAX_SEC: 10,
    TRICKLE_EVERY_SEC: 6,    // +1 energy on its own every 6 seconds, so nobody gets stuck
    OVERTIME_ENERGY_MULT: 2,

    // Questions
    QUESTION_SEC: 15,        // time limit for one question
    DEPLOY_WINDOW_SEC: 6,    // after a right answer: time to pick a unit and a route before the next question
    NEXT_QUESTION_DELAY_MS: 350,
    ANSWER_LAG_MS: 1500,     // network allowance when checking how fast an answer came
    // Adaptive difficulty: look at the last few answers
    ADAPT_WINDOW: 5,
    ADAPT_UP: 0.8,           // at or above 80% right -> harder questions
    ADAPT_DOWN: 0.5,         // at or below 50% right -> easier questions

    // Battlefield
    LANES: ['top', 'center', 'bottom'],
    SPAWN_AT: 10,             // where your units appear (steps from your castle)
    SPIRE_AT: 18,            // route spires (one per lane)
    CASTLE_AT: 2,
    SPRINT: [33, 67],        // marked roads give both teams a speed boost here
    SPIRE: { hp: 1400, dmg: 45, rate: 0.9, range: 15 },
    CASTLE: { hp: 2600, dmg: 60, rate: 1.1, range: 14 },
    // A castle's arrows only start once one of its spires is down, or it is hit itself
    CASTLE_WAKES_ON_SPIRE_LOSS: true,

    // Units. cost = energy. count = how many appear. speed = steps per second.
    // hits: 'any' fights everything, 'buildings' walks past units to hit spires and castles.
    // bonus: extra damage against a role. resist: damage taken from a role is multiplied by this.
    UNITS: {
      beetle: {
        name: 'Bramble Beetles', short: 'Beetles ×6', role: 'swarm', cost: 2, count: 6,
        hp: 48, dmg: 12, rate: 0.8, range: 2.5, speed: 7.5, hits: 'any', bonus: { tank: 2.2 },
        tip: 'Six beetles in two ranks. Great at chewing down big Elderwoods.',
      },
      archer: {
        name: 'Glassleaf Archer', short: 'Archers ×3', role: 'ranged', cost: 3, count: 3,
        hp: 40, dmg: 12, rate: 1.0, range: 14, speed: 6, hits: 'any', bonus: { siege: 2.2, flyer: 2 },
        tip: 'Three archers shoot from far away, even at flyers. Stops Tick-Tock Rex and Koi Dragons.',
      },
      rex: {
        name: 'Tick-Tock Rex', short: 'Rex', role: 'siege', cost: 4, count: 1,
        hp: 430, dmg: 95, rate: 1.4, range: 3, speed: 8, hits: 'buildings', bonus: {},
        tip: 'Wind-up dino that charges straight at spires and castles.',
      },
      elder: {
        name: 'Elderwood', short: 'Elderwood', role: 'tank', cost: 5, count: 1,
        hp: 1150, dmg: 70, rate: 1.6, range: 3.5, speed: 4, hits: 'any', splash: 4, bonus: {}, resist: { ranged: 0.5 },
        tip: 'A walking tree. Stomps groups of beetles. Arrows bounce off its bark.',
      },
      // Flies over the road. Only archers, spires, castles and other flyers can hit it.
      koi: {
        name: 'Koi Dragon', short: 'Koi', role: 'flyer', cost: 4, count: 1, flying: true,
        hp: 320, dmg: 42, rate: 1.0, range: 3, speed: 7, hits: 'any', bonus: { ranged: 2, healer: 2 },
        tip: 'Flies over everything. Dives on archers and menders. Archers shoot it down.',
      },
      // Stays behind the front line and heals friends nearby. Does no damage.
      mender: {
        name: 'Moss Mender', short: 'Mender', role: 'healer', cost: 3, count: 1,
        hp: 170, dmg: 0, rate: 1.2, range: 0, speed: 5.5, hits: 'none', heal: 32, healRange: 8, keepBack: 5, bonus: {},
        tip: 'Heals friends near it. Keep it behind a big unit. Koi Dragons hunt it.',
      },
    },
    // Pick 4 of these before a battle (never more than 4 cards on screen)
    DECK: ['beetle', 'archer', 'rex', 'elder'],
    DECK_SIZE: 4,

    // Heroes: pick one before the battle. Its power charges after 3 right answers in a row.
    HERO_CHARGE_STREAK: 3,
    HEROES: {
      kaia:   { name: 'Kaia',   power: 'shield', powerName: 'Answer Shield', tip: 'Your next wrong answer is forgiven: no pause, streak kept.' },
      bramble:{ name: 'Bramble', power: 'double', powerName: 'Double Strike', tip: 'Your next right answer counts twice.' },
      zephyr: { name: 'Zephyr', power: 'warp',   powerName: 'Time Warp',     tip: '+5 seconds on every question for 20 seconds.' },
      sol:    { name: 'Sol',    power: 'surge',  powerName: 'Energy Surge',  tip: '+4 energy right now.' },
    },
    WARP_EXTRA_SEC: 5,
    WARP_LASTS_SEC: 20,
    SURGE_ENERGY: 4,

    // Companion: rides beside your castle. Grows from study streaks and mastered topics (milestone 4),
    // never from purchases. Each stage is mostly looks plus one tiny passive.
    COMPANION_STAGES: [
      { stage: 1, name: 'Kit', towerHp: 0 },
      { stage: 2, name: 'Cub', towerHp: 0.05 },
      { stage: 3, name: 'Guardian', towerHp: 0.08 },
      { stage: 4, name: 'Legend', towerHp: 0.1 },
    ],

    // Each world marks its sprint routes. Questions are independent of the field.
    WORLDS: {
      bloomhaven:    { name: 'Bloomhaven', fast: ['center'] },
      glassjungle:   { name: 'Glass Jungle', fast: ['top'] },
      goldenmonsoon: { name: 'Golden Monsoon', fast: ['bottom'] },
      sunspire:      { name: 'Sunspire Dunes', fast: ['top', 'bottom'] },
    },
    MAX_UNITS_PER_SIDE: 40,

    // Practice bot. accuracy = chance of a right answer. think = seconds to answer (min, max).
    BOT: {
      easy:   { name: 'Sprout Bot',   accuracy: 0.6,  think: [6, 11] },
      normal: { name: 'Clockwork Bot', accuracy: 0.72, think: [4.5, 9] },
      hard:   { name: 'Gearmaster Bot', accuracy: 0.85, think: [3, 7] },
    },

    // Disconnects
    RECONNECT_SEC: 30,

    // Trophies shown on the win screen (practice only for now: nothing is saved)
    TROPHIES: { win: 30, draw: 10, loss: 5, perSpire: 5 },
  };
  RULES.TOTAL_HP = RULES.CASTLE.hp + RULES.LANES.length * RULES.SPIRE.hp;
  return RULES;
});
