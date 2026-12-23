/* Chalk Court roster: 24 original people, invented for Blitz Grade.
   c(name, nickname, story, perk, [speed, shot, dunk, defense] from 1 to 5, [jersey, trim, shoes], number). Rival crews share a uniform. */
export const PERKS = { // each one counts on that player's turn
  gear: ['Second Gear', 'Gives you more time to be fast'],
  angle: ['Perfect Angle', 'Tough shots are worth 3'],
  moon: ['Moon Step', 'Turns half of your open shots into slams'],
  wall: ['Brick Wall', 'Blocks the shot even when you answer slowly'],
  pick: ['Pickpocket', 'Steals and slams on a medium answer too'],
  remix: ['Remix', 'Fast answers fill Big Chalk much faster'],
  silk: ['Silk', 'Tough shots almost always drop'],
  brain: ['Show Your Work', 'The whole crew fills Big Chalk faster'],
  glue: ['Glue Hands', 'Grabs a missed tough shot and slams it'],
  old: ['Old School', 'Gives you 4 more seconds'],
};
const c = (n, aka, bio, perk, [spd, sht, dnk, def], kit, num) => ({ n, aka, bio, perk, spd, sht, dnk, def, kit, num });
export const KIDS = {
  zuri: c('Zuri', 'The Blur', 'Raced the school bus to the gate every day for a year. Lost twice. Asked for a rematch.', 'gear', [5,3,3,2], ['#12899a','#f6f1e4','#f0641f'], 3),
  books: c('Books', 'The Protractor', 'Measured the gym floor with a ruler. Knows it leans two degrees left. Shoots accordingly.', 'angle', [2,5,1,3], ['#1f5fa8','#ffe08a','#ffe08a'], 31),
  pogo: c('Pogo', 'Upstairs', 'Got a kite down from the oak tree. Without the ladder. Nobody has seen the ladder since.', 'moon', [3,2,5,3], ['#f0503a','#ffe08a','#ffd25a'], 11),
  tater: c('Tater', 'The Door', 'Holds the cafeteria door for everyone. Holds the lane for no one.', 'wall', [1,2,4,5], ['#33323e','#ff9a2e','#ff9a2e'], 55),
  mika: c('Mika', 'Long Distance', 'Threw a paper ball into the bin from the next classroom. The teacher clapped, then gave detention.', 'angle', [4,4,1,3], ['#2246c9','#8fe6f0','#f4f1ea'], 8),
  cricket: c('Cricket', 'Sticky Fingers', 'Small enough to hide behind a backpack. Has taken the ball from people who still think they have it.', 'pick', [5,2,2,4], ['#8fc41e','#3a1a78','#3a1a78'], 2),
  moss: c('Moss', 'Tomorrow', 'Has never once hurried. Has never once been late.', 'glue', [3,3,3,3], ['#c2561f','#f6e4b8','#5d6b35'], 42),
  juno: c('Juno', 'Slow Song', 'Hums while shooting. If you can name the tune, the ball has already gone in.', 'silk', [3,4,4,1], ['#a5142a','#f7cf68','#e02a36'], 14),
  amara: c('Amara', 'Eclipse', 'Captain of chess club. Sees your shot three moves before you do, then takes it away.', 'wall', [3,3,4,4], ['#cfe3f2','#1b3f86','#1c86d8'], 21),
  rizo: c('Rizo', 'Side B', 'Makes a beat out of the bounce. Defenders start nodding along and forget where they were standing.', 'remix', [4,3,3,1], ['#6a35f0','#5ff0e0','#ff4fa0'], 12),
  nana: c('Nana Lou', 'Since 1961', 'Drove the number nine bus for forty years. Has hit the same bank shot on this block even longer.', 'old', [1,5,1,2], ['#7b2fb0','#ffd25a','#ffffff'], 61),
  fig: c('Mr. Fig', 'Extra Credit', 'Teaches math until 3:15. By 3:20 he is proving it.', 'brain', [2,4,2,3], ['#e0a01e','#26335a','#26335a'], 10),
};
export const MY_CREW = { n: 'Your crew', glow: '#ffc84a' };
const R = (id, court, n, glow, lv, line, kids) => ({ id, court, n, glow, lv, line, kids });
/* Five courts, easiest first. The Brick Yard is home: you play three kids from your own block there. */
export const RIVALS = [
  { ...R('yard', 'The Brick Yard', 'Recess Crew', '#5fd0ff', 0, 'Your own block. Show them why you get picked first.', { books: KIDS.books, pogo: KIDS.pogo, cricket: KIDS.cricket }), home: true },
  R('palm', 'Palm Terrace', 'Hall Monitors', '#46f0d8', 1, 'They have a rule for everything. Except this.', {
    sash: c('Sash', 'By the Book', 'Once gave herself a hall pass, checked it, and sent herself back to class.', 'pick', [3,4,2,3], ['#0e5c4a','#ffc94a','#ffc94a'], 4),
    pike: c('Coach Pike', 'Two More Laps', 'Runs the warm-up. Runs the cool-down. Runs the hallway, somehow, while sitting.', 'wall', [1,2,5,4], ['#0e5c4a','#ffc94a','#ffc94a'], 50),
    hallie: c('Hallie Pass', 'Right Behind You', 'You did not hear her sneakers. Nobody ever does.', 'gear', [4,3,3,3], ['#0e5c4a','#ffc94a','#ffc94a'], 16), }),
  R('roof', 'Rooftop After Dark', 'Night Pigeons', '#ff5fa8', 2, 'They live up here. Nobody asks why.', {
    coo: c('Coo', 'Last Train', 'Knows every rooftop between here and the river, and which ones have the good snacks.', 'remix', [3,4,2,2], ['#2c2466','#9ff5e0','#ff5fa8'], 9),
    ledge: c('Ledge', 'Watch Your Step', 'So tall the elevator says his floor before he gets in.', 'moon', [2,2,5,4], ['#2c2466','#9ff5e0','#ff5fa8'], 44),
    feather: c('Feather', 'No Landing', 'Took a dare in third grade. Won it. Has won the next four hundred too.', 'gear', [4,3,4,3], ['#2c2466','#9ff5e0','#ff5fa8'], 1), }),
  R('pier', 'The Long Pier', 'French Fry Gulls', '#ff6a3d', 3, 'They steal lunch. They steal the ball too.', {
    salty: c('Salty', 'Order Up', 'Runs the fry stand. Will share exactly one fry. You have to ask nicely.', 'pick', [3,4,2,3], ['#ee7a12','#fff4d8','#f3efe2'], 22),
    beak: c('Beak', 'Big Air Bernadette', 'Learned to jump by chasing gulls. The gulls now chase her.', 'moon', [2,2,5,4], ['#ee7a12','#fff4d8','#f3efe2'], 33),
    dune: c('Dune', 'Barefoot Until Friday', 'Showed up for one game in sixth grade. Still thinks it is that game.', 'silk', [4,3,3,3], ['#ee7a12','#fff4d8','#f3efe2'], 7), }),
  R('aurora', 'Snow Day Court', 'The Snow Plows', '#ff4f6e', 4, 'School is closed. The court is not.', {
    flurry: c('Flurry', 'Whiteout', 'Teaches science all day. After school she shoots so many threes the scoreboard keeper brought a chair.', 'angle', [3,5,2,2], ['#5c1a42','#e9f3fb','#7fc4ff'], 30),
    drift: c('Big Drift', 'Road Closed', 'Clears the whole parking lot before breakfast. By hand. For fun.', 'wall', [2,2,5,5], ['#5c1a42','#e9f3fb','#7fc4ff'], 99),
    slush: c('Slush', 'Black Ice', 'Smiles the entire time. That is how you know you are in trouble.', 'pick', [5,3,3,4], ['#5c1a42','#e9f3fb','#7fc4ff'], 13), }),
];
/* Where the ball is in the last painted frame of each dunk, in feet from the player's feet: [x, z] for each of the two dunks. */
export const REACH = {zuri:[1.07,6.64,1.09,6.64], juno:[1.12,7.1,1.14,7.1], amara:[1.07,6.8,1.09,6.8], tater:[1.09,6.87,0.81,7.35], nana:[1.03,5.85,1.05,5.85], books:[1.09,6.78,1.11,6.78], pogo:[1.03,5.97,0.71,6.4], mika:[1.03,6.01,1.05,6.01], cricket:[1.07,6.55,1.09,6.55], moss:[1.11,7.05,1.13,7.05], rizo:[1.08,6.6,1.1,6.6], fig:[1.07,6.56,1.09,6.56], sash:[1.06,6.53,1.08,6.53], pike:[1.07,6.37,0.76,6.8], hallie:[1.07,6.86,1.09,6.86], coo:[1.09,6.6,0.79,7.03], ledge:[1.1,7.08,0.83,7.58], feather:[1.07,6.6,1.09,6.6], salty:[1.08,6.52,0.78,6.97], beak:[1.08,6.82,0.8,7.31], dune:[1.11,7.04,1.13,7.04], flurry:[1.07,6.75,1.09,6.75], drift:[1.1,6.93,0.82,7.41], slush:[1.11,6.77,1.13,6.77]};
// Everyone you can put on your crew. Beat a rival crew and all three will play for you.
export const CAST = { ...KIDS }; RIVALS.forEach((r, i) => { r.ids = Object.keys(r.kids); if (!r.home) for (const [id, k] of Object.entries(r.kids)) { k.from = i; CAST[id] = k; } }); for (const [id, k] of Object.entries(CAST)) k.id = id;
