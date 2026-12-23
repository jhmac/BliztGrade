# The Chalk Court painter

Everything you see in the game was painted by these scripts: bodies are built and lit, then thousands of knife strokes with real thickness are laid on top and lit from the side.

| To change | Edit | Then run |
| --- | --- | --- |
| Jersey, trim, shoes, number, hair, gear | `team.py` (and the same colors in `public/court/roster.js`) | `build.sh players ID`, `build.sh cards ID` |
| Build or face | `bodies.py`, `face.py` | delete `work/ID.pkl`, then the two above |
| How a move looks | `moves.py` | `build.sh players` (about 2 minutes each) |
| A court's scene or floor art | `places.py` | `build.sh courts` |
| A court's hoop | `ST` in `rims.py` | `build.sh courts` |
| Menu swipes and splatter strokes | `bits.py` | `build.sh bits` |

After repainting players, add 1 to `PAINT` in `public/court/stage.js` so browsers fetch the new pictures.

How it fits together: `athl.py` poses and lights a body, `figure.py` paints it, `impasto.py` and `knife.c` are the paint itself, `place.py` paints scenery (the `L` in each `paint()` call is the stroke length in feet: farther things use longer strokes and get softened after), and `build_player.py` packs a player's 141 paintings into pages.

Bodies start from the MakeHuman base mesh and shape targets (CC0). `gear.pkl.xz` is our own older gear shapes, which `build.py` still loads. Lettering is Archivo (OFL).
