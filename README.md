# What If Table

Turn any table into a living simulator. Place everyday objects, tell Gemini
what they represent, move them, and watch the future change.

Built for the Google DeepMind + Cerebral Valley hackathon
*Build the future with the Gemini API* (Dec 31, 2026 – Jan 10, 2027).

## The idea

Flood planning usually needs GIS software and expert vocabulary. Communities
that live with floods have neither, but they do have a table, a spoon, some
coins, a book, and a piece of blue cloth.

What If Table treats those objects as a physical interface:

- **Blue cloth** — the river
- **Spoon** — the dam
- **Coins** — homes
- **Book** — the school and evacuation point

Drag the dam and the flood recomputes instantly. Switch the future branch —
normal, heavy, or extreme rain; dam open or closed — and compare outcomes.
Gemini reads the scene and the simulation result, then explains the
trade-offs in plain language and suggests the next move to try on the table.

## What works in this phase (Phase 1)

- Sample table scene with draggable role tokens (river, dam, five homes, school)
- Watershed flood simulation: priority flood fill over a terrain grid, where
  the dam is a raised barrier and opening it lowers the wall to a spillway
- Future branches: three rain levels × dam open/closed
- Live impact panel: homes flooded, school status, share of table under water
- Gemini runtime integration: `POST /api/compile` sends the scene and
  simulation outcome to the Gemini API and returns a structured reading
  (summary, trade-offs, recommendation)
- Clearly labeled local fallback analysis when no API key is configured, so
  the app is fully testable without credentials
- Camera mode: live `getUserMedia` preview under the role tokens
  (object recognition is the next phase)

## Architecture

```
app/
  page.tsx              Main experience: table, branches, impact, compiler reading
  layout.tsx            Metadata and shell
  globals.css           Design system
  api/compile/route.ts  Gemini API integration with labeled local fallback
components/
  Tabletop.tsx          Draggable tokens, animated water canvas, camera preview
lib/
  types.ts              Scene, simulation, and analysis types
  scene.ts              Sample table layout and role descriptions
  simulation.ts         Terrain, dam barrier, priority flood fill, impact scoring
  analysis.ts           Deterministic local fallback analysis
```

The simulation is deliberately deterministic and runs client-side in
milliseconds, so dragging objects feels physical. Gemini is the reasoning
layer: it interprets roles, explains consequences, and proposes the next
experiment. Neither half fakes the other.

## Run locally

```bash
npm install
cp .env.example .env.local   # optional: add GEMINI_API_KEY
npm run dev
```

Open http://localhost:3000.

Without `GEMINI_API_KEY`, the compiler reading is produced by the built-in
local analyzer and labeled **local fallback** in the UI. With a key from
[Google AI Studio](https://aistudio.google.com), the same panel is compiled
by Gemini at runtime and labeled with the model name.

## Deploy

The app is a standard Next.js project and deploys as-is on Vercel:

1. Import the repository in Vercel.
2. Set `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`) in project settings.
3. Deploy. No other configuration is required.

## Roadmap

- **Phase 2** — Camera object recognition: Gemini identifies the spoon,
  coins, book, and cloth on a real table and tracks them as they move.
- **Phase 3** — Voice role assignment: "the spoon is the dam" compiles the
  scene; Gemini speaks trade-offs proactively when the table changes.
- **Phase 4** — More worlds: wildfire spread, evacuation routes, heat and
  shade, using the same tangible compiler.

## Honest limits

This is an exploration tool for community planning conversations, not an
official flood prediction. Terrain is a stylized sample valley, and outcomes
are comparative — which layout protects more homes — rather than absolute.
