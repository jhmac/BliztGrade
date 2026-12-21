# Kingdom Riot art guide (for the art pass)

The game works today with art drawn in code. Painted art replaces it piece by piece: put image files in `public/lane/art/` and list them in `public/lane/art/manifest.json`. Anything not listed keeps its code art, so you can deliver one unit at a time. No code changes are needed.

The loader is `public/lane/sprites.js`. Test any delivery at `/lane/` (and `/lane/?scene=lowend` for a crowded field).

## Rules for every image

- WebP (preferred) or PNG with transparency. Paths in the manifest are relative to `public/lane/art/`, use only letters, numbers, `-`, `_`, `/` and `.`.
- Keep each world under 40 MB in total; aim for far less (a whole world plus units should fit in about 8 MB).
- The game's screen is 1280 × 720. Paint at 2× (2560 × 1440 for backgrounds, double-size sprite frames) and set `scale: 0.5`, so it stays sharp on iPads.
- Your side is **blue** with a **round** marker; the rival is **orange** with a **diamond** marker (colorblind-safe: shape and color both differ). The gold four-pointed star appears on every banner, card and castle.
- Original designs only: no Clash Royale, Warcraft or Supercell art, card frames, purple elixir bars or tower layouts.
- Units and buildings face **right**. The game flips the rival's art; the rival gets its own orange sheet.

## Manifest

```json
{
  "worlds": {
    "bloomhaven":    { "background": "worlds/bloomhaven.webp", "map": "worlds/bloomhaven-map.webp" },
    "glassjungle":   { "background": "worlds/glassjungle.webp" },
    "goldenmonsoon": { "background": "worlds/goldenmonsoon.webp" },
    "sunspire":      { "background": "worlds/sunspire.webp" }
  },
  "units": {
    "beetle": {
      "a": "units/beetle-a.webp", "b": "units/beetle-b.webp",
      "frame": [128, 128], "anchor": [64, 120], "scale": 0.5, "attackMs": 300,
      "anims": { "idle": { "row": 0, "frames": 4, "fps": 6 }, "walk": { "row": 1, "frames": 6, "fps": 10 }, "attack": { "row": 2, "frames": 4 } }
    }
  },
  "castles":    { "a": { "image": "castles/living.webp", "ruin": "castles/living-ruin.webp", "anchor": [260, 470], "scale": 0.5 },
                  "b": { "image": "castles/clockwork.webp", "ruin": "castles/clockwork-ruin.webp", "anchor": [260, 470], "scale": 0.5 } },
  "spires":     { "a": { "image": "spires/spire-a.webp", "ruin": "spires/spire-a-ruin.webp", "anchor": [64, 300], "scale": 0.5 },
                  "b": { "image": "spires/spire-b.webp", "ruin": "spires/spire-b-ruin.webp", "anchor": [64, 300], "scale": 0.5 } },
  "companions": { "a": { "sheet": "companions/lumuff.webp", "frame": [128, 128], "anchor": [64, 124], "scale": 0.5,
                         "anims": { "idle": { "row": 0, "frames": 4, "fps": 5 }, "happy": { "row": 1, "frames": 6, "fps": 12 }, "sad": { "row": 2, "frames": 4, "fps": 6 }, "cheer": { "row": 3, "frames": 6, "fps": 12 } } },
                  "b": { "sheet": "companions/tock.webp", "frame": [128, 128], "anchor": [64, 124], "scale": 0.5, "anims": { "idle": { "row": 0, "frames": 4, "fps": 5 } } } },
  "heroes":     { "kaia": { "portrait": "heroes/kaia.webp" }, "bramble": { "portrait": "heroes/bramble.webp" },
                  "zephyr": { "portrait": "heroes/zephyr.webp" }, "sol": { "portrait": "heroes/sol.webp" } }
}
```

`anchor` is the point in one frame (or the whole image) that sits on the ground: the middle of the feet. `frame` is one frame's size in the sheet. Each animation is one row of frames, left to right.

## Backgrounds (one per world, 2560 × 1440)

Paint the arena **without** castles, spires, units or companions (the game places those). Keep these spots clear and flat, measured on the 1280 × 720 screen (double them at 2×):

| What | Where (1280 × 720) |
| --- | --- |
| Top bridge walkway (units walk at its middle) | y 222 to 262, x 416 to 864 |
| Bottom bridge walkway | y 400 to 440, x 416 to 864 |
| Roads: your castle gate (150, 360) to each bridge; rival gate (1130, 360) to each bridge | about 40 px wide |
| Your castle | centered x 104, ground at y 370 |
| Rival castle | centered x 1176, ground at y 370 |
| Your spires | x 307, ground at y 228 and y 406 |
| Rival spires | x 973, ground at y 228 and y 406 |
| Companions | x 186 and x 1094, ground at y 478 |
| Top bar (covered by health bars and the clock) | y 0 to 78 |
| Bottom bar (covered by the question bar) | y 520 to 720 |

A waterfall or gorge between the bridges looks great; the game animates falling water and weather over it. Worlds: Bloomhaven (blossoms, floating islands, waterfall), Glass Jungle (stained-glass leaves, rainbow waterfall, tree houses), Golden Monsoon (purple dusk, floating pagodas, lanterns, rain), Sunspire Dunes (sand, palms, pyramids, oasis canal). Worlds are looks only; they never change the rules.

### How the camera shows the background

The battle camera (`public/lane/camera.js`) follows the fighting, zooms in up to about 2×, and tilts the painting so the bottom of the screen is nearer than the top. What that means for the art:

- Paint at the full 2560 × 1440. Today's files are 836 × 468 paintings enlarged by software to 2048 × 1147, so they are sharp but short on real detail up close.
- The game mirrors the painting a little way past the left, right and top edges. Avoid faces, writing or half-cut objects right at those edges.
- Keep painting from the same angle as now. The tilt is added by the game, so don't add extra perspective.

### The living-world map (one per world)

`public/lane/living-ground.js` makes the painting move. It reads a second picture, listed as `"map"` next to `"background"`, that says what each part of the painting is. The file is two copies of the scene side by side, each the same shape as the background:

- Left half: red = water (ripples and glints), green = leaves and flowers (sway in the wind), blue = height (tall things lean as the camera moves).
- Right half: white = things that glow (lanterns, crystals, lit windows).

Black means "leave this alone". Soft edges look best. Today's maps were guessed from the colors in each painting, so hand-painted ones will move more precisely. A world with no map, or a device without WebGL, shows the still painting.

## Units (one sheet per side: `-a` blue, `-b` orange)

Rows: idle, walk, attack (more frames are fine). Suggested frame 128 × 128 at 2×; the Elderwood can use 256 × 256.

| Unit | Id | Role | Looks | On-screen height (1×) |
| --- | --- | --- | --- | --- |
| Bramble Beetles | `beetle` | swarm (comes in threes) | armored beetle with a horn | ~30 px |
| Glassleaf Archer | `archer` | ranged | small archer in a glass-leaf cloak with a bow | ~56 px |
| Tick-Tock Rex | `rex` | siege | wind-up dinosaur with a key on its back | ~55 px |
| Elderwood | `elder` | tank | walking tree golem with a leafy crown | ~110 px |
| Koi Dragon | `koi` | flyer | koi-dragon with flowing fins (the game lifts it 38 px) | ~35 px |
| Moss Mender | `mender` | healer | mushroom-capped moss sprite with a glowing staff | ~40 px |

Hit flashes, health bars, the deploy portal and particles are drawn by the game; don't paint them in.

## Castles and spires

Living castle (yours: friendly stone keep with a face, vines, blossoms, blue banners) and clockwork castle (rival: brass, clock face, gears, orange banners). About 240 px wide and 240 px tall on screen. A spire is about 50 × 150 px with a glowing crystal on top. Each needs a ruin version.

## Companions (stage 1)

Lumuff (yours: fluffy lilac fox-cat kit, teal glowing markings, gold star on the forehead) and Tock (rival: clockwork owl). About 50 px tall on screen. Moods: idle, happy (right answer), sad (wrong answer), cheer (a spire falls). Stages 2 to 4 come later with their own sheets.

## Hero portraits

Square, 256 × 256, transparent or with a simple background: Kaia (Answer Shield), Bramble (Double Strike), Zephyr (Time Warp), Sol (Energy Surge). Shown at 62 px in the battle and 40 px in the lobby, so faces must read small.
