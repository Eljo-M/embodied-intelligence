# Embodied Intelligence

Technical web documentation and interactive kinematic viewer for **Embodied Intelligence**, an AI-powered 22-DOF humanoid robotic arm in active development at **The City College of New York, Grove School of Engineering** (Mechanical Engineering — Senior Design 2026–2027, New York, NY).

## Stack

- **Build & Framework:** Vite 5, React 18, TypeScript (strict)
- **Styling:** Tailwind CSS 3 + CSS custom properties (`#07090D` obsidian palette, `#5B8EC9` / `#7FAEE3` steel-blue accents)
- **Motion:** Framer Motion (pinned scroll-choreographed hero and typographic parallax)
- **3D Inspection:** Three.js (WebGL2) with offscreen procedural `CanvasTexture` PBR materials
- **Automated QA:** Playwright + `pngjs` (`qa/qa-gate.mjs`)

## Local Setup

```bash
npm install
npm run dev
```

### Verification Commands

```bash
# Strict TypeScript check
npm run typecheck

# Type-check and build production bundle (dist/)
npm run build

# Serve the production bundle locally at http://localhost:4173
npm run preview

# Run the headless viewport, luminance, overflow, and image audit
# (with preview running in a separate terminal)
npm run qa
```

## Updating Content & Assets (`src/data/projectData.ts`)

All project copy, engineering metrics, CAD/FEA asset paths, optional 3D model URLs, roadmap phases, and team roster entries (`TEAM_MEMBERS` / `PROJECT_DATA.team.members`) live in `src/data/projectData.ts`:

- **CAD & FEA plates:** Place updated PNG or JPG exports inside `public/assets/cad/` (or replace `public/assets/hero-arm-studio.jpg` for the hero render) and update the corresponding path, caption, and source metadata in `src/data/projectData.ts`.
- **3D `.glb` models:** Export a SolidWorks assembly as a binary glTF (`.glb`), save it under `public/models/`, and point `PROJECT_DATA.cadViewer.modelUrl` in `src/data/projectData.ts` to `./models/<filename>.glb`. Leave `modelUrl` unset to use the built-in procedural 22-DOF kinematic rig with synthesized PBR surface textures.
- **Validation status & BOM:** Update `PROJECT_DATA.engineeringValidation` (`stages` and `bom`) inside `src/data/projectData.ts` as Spring 2027 fabrication and bench-test instrumentation progress.
- **Team roster:** Edit `TEAM_MEMBERS` in `src/data/projectData.ts` (rendered as names-only architectural typography led by Elsa Cobaj at index `0`).

## Source Asset Filename Note (FEA Plates)

In the original source asset kit, two SolidWorks bevel-gear FEA exports carry swapped descriptive filenames relative to their embedded plot legends:

- `public/assets/cad/18-bevel-gear-fea-fos.png` displays SolidWorks **resultant displacement (`URES`, `0.481 mm` peak)**.
- `public/assets/cad/19-bevel-gear-fea-displacement.png` displays SolidWorks **Factor of Safety (`FOS`, `2.986` min)**.

Both files retain their original kit filenames inside `public/assets/cad/` for provenance, and `src/data/projectData.ts` maps each path to its verified legend and telemetry tab.

## Repository Layout

```text
.
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── tsconfig.json
├── tsconfig.node.json
├── vite.config.ts
├── public/
│   └── assets/
│       ├── ASSET_MANIFEST.json
│       ├── hero-arm-studio.jpg
│       └── cad/
├── qa/
│   └── qa-gate.mjs
└── src/
    ├── index.css
    ├── main.tsx
    └── ...
```
