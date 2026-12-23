# Photograph Photo Editor

**An agent-native photo editing system for photographers**, built around the [Photograph](https://github.com/TeddyJubu/photograph) engine. It gives coding and AI agents a professional, repeatable workflow for editing real photographs while keeping photographers in control of intent, image integrity, and final delivery.

## Built for photographers

Photograph Photo Editor combines an agent's ability to inspect files and execute tools with a structured, photographer-oriented editing process. It supports work from RAW capture to final export without relying on blind, one-shot transformations.

The workflow is especially useful for:

- Portrait, wedding, editorial, product, landscape, wildlife, street, and documentary photography
- Consistent color and tonal treatment across a photo series
- Controlled retouching that preserves identity and natural detail
- Repeatable client, portfolio, print, social, and proof exports
- Ethically sensitive edits where consent, disclosure, and documentary integrity matter

## What agent-native means

An agent can operate the complete editing loop locally:

1. Inspect the image and understand its intended use.
2. Establish a bounded editing objective.
3. Apply a change through a Photograph recipe.
4. Render a preview and examine visual results and telemetry.
5. Inspect fit-view and 100% crops.
6. Keep, retry, or roll back the change.
7. Continue only to the next relevant editing domain.

This gives photographers an agent-assisted editing assistant rather than an autonomous slider generator. Every pass remains tied to the photographer's intent and can be reviewed before it advances.

## Key features

- **Photographer-led direction** — The agent starts with use, audience, protected elements, and final-delivery requirements.
- **Agent-native workflow** — Agents can inspect, edit, render, compare, validate, and export images through a local CLI.
- **Non-destructive editing** — Original files are preserved; changes live in recipe JSON and portable `.vignette.json` sidecars.
- **Professional 10-pass process** — Covers intent and ethics, geometry, tone, white balance, local masking, retouching, color grading, finishing, holistic QA, and export.
- **Visual pass gates** — Requires rendered previews, fit-view and 100% review, and rollback when a pass introduces defects.
- **Series consistency** — Establish one anchor frame and match related images without assuming every frame is identical.
- **Curated photography knowledge** — Includes 217 entries covering exposure, color, retouching, masking, output, looks, workflows, aesthetics, and common mistakes.
- **Progressive reference loading** — Loads only the engine, pass, genre, or ethics guidance needed for the current task.

## Requirements

- A compatible agent environment, such as Antigravity, Claude, Codex, or a workspace with `.agents/skills/`
- `bash` for the installer
- `node` for `photograph_cli.mjs`
- `python3` for knowledge-base utilities
- A local Photograph engine checkout for rendering and export, unless the CLI can discover one automatically

## Installation

Clone this repository, enter it, and run:

```sh
./scripts/install.sh
```

The default target is Antigravity at `~/.gemini/config/skills/`.

Supported targets:

```sh
./scripts/install.sh --target antigravity
./scripts/install.sh --target workspace
./scripts/install.sh --target claude
./scripts/install.sh --target codex
./scripts/install.sh --target agents
./scripts/install.sh --target all
./scripts/install.sh --target /path/to/custom/skills-directory
```

Installation modes:

- `--symlink` — Link the skill to this checkout. This keeps installations synchronized with repository updates.
- `--copy` — Copy the skill files into the target directory.
- `--photograph-dir <path>` — Specify the Photograph engine checkout when it cannot be discovered automatically.
- `--dry-run` — Preview installation changes without modifying files.
- `--force` — Replace an existing non-symlink installation.
- `--uninstall` — Remove a previous installation.

## Quick start

Inspect a photograph and create a baseline preview:

```sh
node scripts/photograph_cli.mjs inspect DSC_0042.CR3

node scripts/photograph_cli.mjs render DSC_0042.CR3 \
  --recipe recipe.json \
  --out preview.jpg \
  --clip
```

The recommended workflow is:

1. Define the photograph's purpose and protected elements.
2. Inspect the source and establish a one-sentence editing intent.
3. Render one bounded change from the recipe.
4. Inspect the result visually at fit view and 100% where detail matters.
5. Keep, retry, or roll back the change.
6. Continue with the next relevant editing domain.

Do not stack geometry, tone, masks, retouching, color grading, and finishing into a single blind edit.

## Common photographer workflows

Create an automatically detected sky mask:

```sh
node scripts/photograph_cli.mjs auto-mask DSC_0042.CR3 \
  --recipe recipe.json \
  --kind sky \
  --refine \
  --name Sky \
  --out-recipe recipe.json \
  --overlay-out sky.png
```

Render a before/after comparison:

```sh
node scripts/photograph_cli.mjs render DSC_0042.CR3 \
  --recipe recipe.json \
  --out ba.jpg \
  --pair
```

Match a series to an anchor frame:

```sh
node scripts/photograph_cli.mjs match-vibe anchor.jpg DSC_0043.CR3 \
  --recipe recipe-0043.json \
  --out-recipe recipe-0043.json
```

Validate and save the recipe, then export for delivery:

```sh
node scripts/photograph_cli.mjs validate recipe.json
node scripts/photograph_cli.mjs save-sidecar DSC_0042.CR3 \
  --recipe recipe.json \
  --force

node scripts/photograph_cli.mjs export DSC_0042.CR3 \
  --recipe recipe.json \
  --out DSC_0042-post.jpg \
  --fmt jpg \
  --q 92 \
  --sharp 2 \
  --target post
```

Append `--photograph-dir <dir>` to commands when the Photograph repository is not discoverable.

A browser session is reused automatically when possible:

```sh
node scripts/photograph_cli.mjs session status
node scripts/photograph_cli.mjs session stop
```

Use `--no-session` to disable persistent browser session reuse.

## Photography knowledge base

Query the bundled SQLite knowledge base from the terminal:

```sh
python3 scripts/query_kb.py entry E-186 E-217
python3 scripts/query_kb.py search "figure ground separation"
python3 scripts/query_kb.py pass 4
python3 scripts/query_kb.py mistakes --pass 6
python3 scripts/query_kb.py topics
python3 scripts/query_kb.py gaps
python3 scripts/query_kb.py stats --json
```

The knowledge base contains 217 entries across exposure and tone, color correction and grading, portrait retouching, masking and compositing, sharpening and output, film and creative looks, professional workflows, and aesthetic principles.

## Workflow and reference documentation

- [`SKILL.md`](./SKILL.md) — Core operating principles, pass-gate rules, editing guardrails, and the CLI contract
- [`references/photograph-engine.md`](./references/photograph-engine.md) — Engine pipeline, Recipe v2 schema, parameters, masks, spots, geometry, and export
- [`references/pass-playbook.md`](./references/pass-playbook.md) — Shared pass guidance and links to individual pass playbooks
- [`references/genre-workflows.md`](./references/genre-workflows.md) — Workflow guidance for portrait, landscape, street, night, product, food, real estate, wedding, wildlife, and film work
- [`references/aesthetics-and-ethics.md`](./references/aesthetics-and-ethics.md) — Aesthetic checks, consent and disclosure, capability boundaries, and documented research gaps
- [`references/database-index.md`](./references/database-index.md) — Searchable index of knowledge-base entries

## Editing boundaries

Photograph is the source of truth for supported engine operations. The skill distinguishes supported operations from approximations and unsupported external workflows, including HDR merge, focus stacking, panorama stitching, Liquify, generative fill, frequency separation, and CMYK soft proofing.

The original photograph is never re-encoded or overwritten. All edits remain in recipe JSON and sidecar state.

## Repository structure

```text
photograph-photo-editor/
├── SKILL.md
├── README.md
├── LICENSE
├── references/
│   ├── photograph-engine.md
│   ├── pass-playbook.md
│   ├── passes/
│   ├── genre-workflows.md
│   ├── genres/
│   ├── aesthetics-and-ethics.md
│   └── database-index.md
├── scripts/
│   ├── photograph_cli.mjs
│   ├── install.sh
│   ├── query_kb.py
│   ├── build_database_index.py
│   └── lib/
└── resources/
    └── photo-editing-database.sqlite
```

## License

This project is licensed under the [MIT License](./LICENSE).
