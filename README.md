# Blitz Grade

A 16-bit football study game. Every play is a question.

- **Solo season**: pick an SEC or Big Ten team, climb the Top 25 and win the playoff against the computer. It saves on the device.
- **Friends league**: friends play each other live, each on their own iPad. Both players get the same question. A right answer wins the play. If both are right, the faster player wins, and the bigger the time gap, the bigger the play.
- **Practice**: between league games, play the computer as your next opponent's team. It doesn't count in the standings, but it feeds your scouting report.

## Deploy to Render

1. Push this folder to a GitHub repo.
2. In Render, choose **New → Blueprint** and pick the repo. `render.yaml` creates the free web service and a free Postgres database and links them.
3. Leave `ANTHROPIC_API_KEY` blank, or paste a key so the app can read photos and PDFs of study material.
4. Open the service URL. That's the link you share.

Render's free plan has two catches:
- **The free database expires 30 days after it's created.** After that you get 14 days to upgrade it to a paid plan before Render deletes it, and each workspace can have only one free database.
- **The free web service sleeps after 15 minutes without visitors.** The next visit takes about a minute to wake it up.

## Adding the week's study material

Tap **+ Add study material** on the home screen, or **+ Add this week's work** inside a league. There are three ways to add it:

- **Upload**: choose files, or take a photo on an iPad. Works with photos, screenshots, PDFs and .txt files.
- **Drag and drop**: drop files onto the box.
- **Copy and paste**: paste text, or a screenshot, into the text box.

The app turns the material into questions: terms, multiple choice, true/false and put-in-order. You check them, remove anything wrong, and save. Each upload becomes a subject the kids can turn on.

- **In a solo season**: subjects are picked on the season setup screen.
- **In a league**: uploads made inside the league are shared with everyone in it, and the commissioner turns subjects on or off for league games. Practice games use the league's subjects.

**Photos and PDFs need an Anthropic API key.** Get one at console.anthropic.com, then set `ANTHROPIC_API_KEY` in the service's Environment on Render. Each upload is one Claude request. The cost depends on how many pages you send, so check Anthropic's pricing page. The model defaults to `claude-sonnet-5-5`; set `CLAUDE_MODEL` to use another. Uploads are limited to 30 per hour from one network.

Without a key, pasted vocabulary still works, one term per line, like:

```
Product - the result of multiplying numbers
Quotient: the answer to a division problem
```

## League features

- **Live head-to-head games**: both players get the same question. Being right wins the play, and being faster makes it bigger.
- **Watch live games**: league members can watch any live game. Watchers see each question only after the play, so they can't feed answers.
- **Live scores** on the league page.
- **Who's online**, plus **exhibition challenges**: friendly games that don't count. A challenge expires after 15 minutes.
- **Subjects per half** (commissioner setting): either a random turned-on subject every play, or each player picks one subject in the lobby: the home player's pick is the 1st half, the away player's the 2nd, overtime mixes both.
- **Quick chat**: preset messages only ("Nice play!", "GG"…). There's no free typing.
- **Pause on disconnect**: the game waits up to 5 minutes, then the player who stayed wins. When both players are back, the next question is fresh.
- **Box score** for every game: accuracy, average speed of right answers, touchdowns, best streak and the biggest play.
- **League leaders** and **Player of the Week**.
- **Standings**: win %, head-to-head tiebreaker, then point difference, plus win/loss streaks.
- **Playoffs**: top 2, 4 or 8, seeded, with a bracket.
- **My Player**: each kid picks a nickname, skin tone, jersey number, visor, cleats, sleeves and a touchdown celebration. Their player shows up in their games and next to their name everywhere. Nicknames pass a kid-safe word filter.
- **Commissioner tools**: league name, clock, game length and playoff size; remove a player before the schedule is made; reset the schedule; move any game, or **Play now**; remove study material.
- **Add my games to calendar** (.ics with a 15-minute reminder), **Play on another device** link, **Remove from this device**.

## Code map

- `server.js`: starts everything.
- `src/league.js`: standings, schedule, playoffs, forfeits.
- `src/game.js`: live games (plays, timing, pausing, watchers, chat).
- `src/routes.js`: league API.
- `src/packs.js`: study uploads.
- `src/store.js`: database.
- `src/util.js`: helpers and the name filter.
- `public/questions.js`: all questions, shared by the server and the browser.
- `public/js/`: `core.js` (pixel engine, sound, avatars), `solo.js`, `league.js`, `upload.js`, `main.js` (buttons and start-up).
- `public/css/app.css`: styles.

Buttons use `data-a="action"`, and each file adds its handlers to the `ACT` table.

## Kingdom Riot (second game, working title)

A lane-battle game at `/lane/`. Right answers earn energy; after each right answer you pick a unit and a bridge (or save the energy). Units march and fight on their own; knock down the rival's castle, or do more tower damage by the end of 3 minutes.

- `public/lane/rules.js`: every number to tune (energy, timers, units, towers, bot). The game's name is `GAME_NAME` here.
- `src/lane-sim.js`: the battle itself (pure logic, 20 steps a second, no sockets).
- `src/lane.js`: Socket.IO namespace `/lane`, sign-in ticket, reconnect.
- `src/answer.js`: the shared answer engine (right or wrong, how fast, streaks, adaptive difficulty).
- `public/lane/`: the battle screen (`main.js`), painted art (`art.js`) and sound (`sound.js`). No build step and nothing to download.

- `public/lane/sprites.js` + `public/lane/art/manifest.json`: drop-in slots for painted art. Anything listed replaces the code art; see `docs/lane-art.md` for sizes and file names.

Test scenes: `/lane/?scene=deploy`, `overtime`, `lowend`, `victory`, `review`. `window.__LANES__.state` shows live state for automated checks (never the answer). `node tools/lane-e2e.js http://localhost:3000` plays a battle in a real browser if Playwright is installed.

## Chalk Court (third game)

3-on-3 playground basketball at `/court/`, against the computer, played inside thick palette-knife paint. You never steer anyone: every possession is one question, and your answer picks the play. On your ball, a fast right answer is a slam or deep three (3), a medium one is an open shot (2), a slow one is a tough shot that may miss, and a wrong one is a turnover. On theirs, fast is a steal and slam (2), medium is a block, slow means they might score, and wrong means they probably do. Your three players take turns, and each one's stats and perk change the clock and the odds. It uses the same subjects, uploaded packs, question levels and XP as the football game. The game, its characters, crews, courts, art and music are original to Blitz Grade.

- `public/court/roster.js`: the 24 characters (story, stats, perk, jersey) and the five courts with their rival crews. Beating a crew lets you play as its members. The Brick Yard comes first and is played against three kids from your own block. The `REACH` line is written by `tools/paint/reach.mjs`.
- `public/court/game.js`: rules, questions, plays and screens. `plan()` turns an answer into a play, and each play is a short script (`playSlam`, `playStrip`, and so on). Tune the clock and odds in `T` and the rivals in `RV` at the top. `pose()` picks which painting of a player to show, and `boom()`, `flick()` and `kick()` throw the paint.
- `public/court/stage.js`: draws it all with plain WebGL2, no libraries. Players are flipbooks of finished paintings. Splatter is live: strokes are laid on a hidden canvas as color and thickness, then lit from the side so the ridges catch the light. Each court's splash colors are in `COURTS`.
- `public/court/people/`: per player, a card picture, four or five pages of painted moves (about 2 MB) and a small index. Only the players in the current game are downloaded.
- `public/court/art/`: the five courts, their hoops, the knife strokes and the menu pieces.
- `tools/paint/`: the painter that made every picture. See its README to change a player, a move or a court, or to add one. The bodies start from the MakeHuman base mesh and shape targets, which are CC0 (public domain).
- `public/court/vendor/`: the Archivo font (OFL).

## How a league works

1. One person taps **Friends league → Create a league**. They become the commissioner.
2. They share the invite link (or the 5-letter code). Friends sign in, then join with a nickname and a team. Other players never see anyone's email or real name.
3. Once everyone is in, the commissioner picks the first game day, the kickoff time, the game days and the number of rounds. The app makes a round-robin schedule. With an odd number of players, one player sits out each round.
4. The field opens 30 minutes before kickoff, and the game starts when both players tap **I'm ready**.
5. Anyone not there 10 minutes after kickoff forfeits. If neither shows, it's a loss for both. The player who did show can still play the computer for practice.
6. After the rounds, the top 2, 4 or 8 (the commissioner picks) play a seeded bracket. Playoff games use a shorter clock: quarterfinals 3 seconds less, semifinals 5 less, the championship 8 less.
7. The commissioner can move any unplayed game, or tap **Play now** if both kids are ready early.

## Head-to-head scoring

| Offense | Defense | Result |
|---|---|---|
| Right | Wrong | Big gain (a deep bomb can score) |
| Wrong | Right | Big defensive play: stuff, sack, or an interception on a deep bomb |
| Both wrong | | No gain |
| Both right, offense faster | | Gain grows with the time gap: under 1 s small, 1–3 s medium, over 3 s big |
| Both right, defense faster | | Stop or loss, sized the same way |

The defense can call a blitz before the snap. If the defense wins the play, the result is 50% bigger, and if the offense wins, the gain is 50% bigger.

The server picks every question and decides every play. Each iPad times its own player from the moment the question appears on its screen, so a slow connection doesn't cost anyone time.

## Question level and player levels

- **Question level**: Rookie, Varsity or All-American. Rookie makes every play one tier easier and adds 5 seconds; All-American makes every play one tier harder and takes 3 seconds off. Players pick their own for solo and practice games (start screen or season setup). In a league, the commissioner picks one for league games, so both players always get the same question.
- **Player levels**: every finished game earns XP: 10 per right answer (×1.25 on Varsity, ×1.5 on All-American), 25 for finishing and 25 more for a win. Levels go from Walk-On to Hall of Famer, each needing 150 XP more than the last. The start screen shows the level, the XP bar and the study streak (days in a row with a finished game). XP is kept per signed-in account; league games are counted by the server, solo and practice games by the device. Rules are in `public/progress.js`.

## Built-in subjects

These work with no uploads, in solo seasons and leagues:

- **Math** (percents, fractions and decimals) in `public/questions.js`
- **Math: integers and order of operations** and **Geography: U.S. states and capitals**, with fresh questions every time, in `public/starter.js`
- **Grammar** (parts of speech), **English** (figurative language and story terms), **Science** (cells and ecosystems) and **Social Studies** (U.S. government), as fixed question packs in `public/starter.js`

To add a built-in pack, add it to `PACKS` in `public/starter.js` in the same shape as an upload. `npm test` checks that every item makes a fair question.

## Adding built-in subjects in code

Most subjects come from uploads (above). To build a subject into the code instead, edit `public/questions.js`:

1. Write generators like the math ones in `G_`. Each returns a question object (`kind: 'mc'` for multiple choice, `'ord'` for put-in-order, `'cmp'` for compare).
2. Add it to `SUBJECTS` with three tiers: `easy` (runs), `med` (passes) and `hard` (deep bombs).
3. Leagues pick from `settings.subjects`, and the server already accepts any subject listed in `SUBJECTS`.

## Run it locally

```
npm install
npm start
```

## Tests

```
npm test
```

The tests start a real server on a spare port with a throwaway data file, then check the question bank, study uploads, sign-in rules, delete-my-data, and a live head-to-head game between two simulated iPads.

Then open http://localhost:3000 in two browser windows to play yourself.

## Sign-in (Clerk)

Everyone signs in (Google, Apple or email) through Clerk before playing. Other players only ever see a nickname, team and player look. A signed-in user gets their leagues back on any device. Parents should create accounts for players under 13.

1. In the Clerk dashboard, create an application with email sign-in.
2. In Render, add `CLERK_PUBLISHABLE_KEY` (starts with `pk_`) and `CLERK_SECRET_KEY` (starts with `sk_`) to the blitz-grade service.

Until both are set, the live site refuses to create or join leagues and to add study material. Running locally without them, everything is open, for testing.
A signed-in user gets their leagues (and commissioner controls) back on any device.

The keys starting `pk_test_` are a Clerk **development** instance: it shows a "Development mode" badge and is meant for testing. For real players, create a Clerk production instance, which needs a domain you own (for example `blitzgrade.com`), and use its `pk_live_` and `sk_live_` keys.

## Privacy and deleting data

- `/privacy` is the privacy policy. Fill in the date, the operator name and the contact email before launch.
- **Account → Delete my Blitz Grade data** removes the account from every league. Before a schedule exists the player is removed; after, they stay in past scores as "Former player" so the standings still add up.
- Uploading and saving study material needs a signed-in account, with at most 20 uploads a day per account, so nobody else can spend the Anthropic key.
