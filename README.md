# TopoRun — Slovenian DTK 25 3D Orienteering Simulator

A browser-based first-person 3D orienteering simulator set in the forests and hills between **Radomlje** and **Jasen**, Slovenia—built with real elevation terrain, OpenStreetMap roads & buildings, official DTK 25 map symbols, and zero external game engines or 3D model files.

## Features
- **Interactive DTK 25 Course Planner:** Click directly on the stitched 1:25,000 topographic map to place Start, Controls, and Finish, or pick a built-in course preset.
- **Real Slovenian Landscape:** Real Zoom-14 DEM elevation (Homški hrib, Sv. Katarina, Žiški vrh 482 m, Zagoriški vrh 532 m, Špičji vrh 522 m), wide 2-lane roads with sidewalks, agricultural farm strips, 20 shimmering ponds, animated downhill-flowing rivers, and a 360° Northern Kamnik–Savinja Alps panorama.
- **Authentic Forest & Unmapped Reality:** 5 procedural tree species (spruce, Scots pine, silver birch, beech, oak), swaying meadow grass & wildflowers, fenced/hedged residential yards with collision, thorny powerline corridors, forest-edge undergrowth, and unmapped forestry tracks & valley brooks.
- **Held DTK 25 Map & Magnetic Compass:** Raise your map (`Right-Click` or `M`), rotate/orient it (`Q`/`E`/`T`), set a bearing on the compass bezel (`R`), and punch orange-and-white IOF control flags.
- **Procedural Audio & Lo-Fi Piano:** Dynamic footsteps, forest/field/village/water soundscapes, SI control punch beeps, and toggleable ambient lo-fi piano (`L`).

## How to Play

### Play Online (GitHub Pages)
Open the repository's GitHub Pages link directly in Chrome, Edge, or Firefox—no downloads required.

### Play Locally on Windows
1. Download or clone this repository.
2. Double-click **`Play-TopoRun.bat`** (starts a local server and opens the game in your browser), or open **`index.html`** directly.

## Controls
| Key | Action |
|---|---|
| `WASD` / Arrows + Mouse | Run & look (click viewport to lock mouse, `Esc` to unlock) |
| `Shift` / `Space` | Sprint / Hop |
| `Right-Click` (hold) or `M` | Raise / lower DTK 25 Map & Compass |
| `Q` / `E` / `T` | Rotate map manually / toggle Heading-Up auto-orient |
| `R` / Scroll on compass | Rotate compass bearing bezel |
| `V` | Cycle running speed (`1×`, `2× Fast`, `4× Turbo`) |
| `P` / `G` | Toggle GPS Position Dot / Standard 5s GPS Peek |
| `L` | Toggle ambient lo-fi piano |

## Data Attribution
- Roads, buildings, waterways, ponds, and bridges: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL).
- Elevation terrain: Mapzen / AWS Terrarium public DEM tiles.
- Topographic map base: Slovenian DTK 25 (GURS public geodetic data).
- 3D rendering: [Three.js](https://threejs.org/).
