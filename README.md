# Photograph Photo Editor

An installable, agent-native photo editing skill for the [Photograph](https://github.com/TeddyJubu/photograph) engine. It provides a disciplined, non-destructive workflow for editing photos, supported by a local command-line interface and a curated photo-editing knowledge base.

## Overview

Photograph Photo Editor turns a coding or assistant agent into a careful photo editor. It separates complex edits into bounded passes, requires visual inspection and telemetry checks, and preserves the original image while maintaining portable JSON recipes and `.vignette.json` sidecars.

The skill is designed for agents that can run local tools, inspect image files, and make iterative JSON changes.

## Key features

- **Non-destructive editing** — Never overwrite the original. Changes are written to recipe JSON or portable sidecars.
- **10-pass workflow** — Moves from triage and intent through geometry, tone, color, masking, cleanup, finishing, quality assurance, and output.
- **Visual pass gates** — Requires rendered previews, fit-view and 100% inspection, and rollback when a pass introduces defects.
- **Photograph CLI** — Inspect telemetry, render previews, create masks, match a series, validate recipes, save sidecars, and export images.
- **Curated knowledge base** — Includes 217 entries covering methods, workflows, principles, mistakes, sources, and editing topics.
- **Progressive reference loading** — Loads only the engine, pass, genre, or ethics guidance needed for the current task.
- **Batch support** — Establishes an anchor frame, matches a consistent grade across related images, and verifies each result independently.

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

- `--symlink` — Link the skill to this checkout. This is the default behavior and keeps installations synchronized with repository updates.
- `--copy` — Copy the skill files into the target directory.
- `--photograph-dir <path>` — Specify the Photograph engine checkout when it cannot be discovered automatically.
- `--dry-run` — Preview installation changes without modifying files.
- `--force` — Replace an existing non-symlink installation.
- `--uninstall` — Remove a previous installation.

## Quick start

Inspect an image and create a baseline preview:

```sh
node scripts/photograph_cli.mjs inspect DSC_0042.CR3

node scripts/photograph_cli.mjs render DSC_0042.CR3 \
  --recipe recipe.json \
  --out preview.jpg \
  --clip
```

The recommended workflow is:

1. Inspect the source and establish intent.
2. Render one bounded change from the recipe.
3. Inspect the preview visually and at relevant 100% crops.
4. Keep the change only if it passes the pass gate.
5. Repeat for the next editing domain, using a last-good recipe checkpoint.

Do not stack geometry, tone, masks, retouching, color grading, and finishing into a single blind edit.

## Common CLI tasks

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

Validate and save the recipe, then export:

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

## Knowledge base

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

Photograph is the source of truth for supported engine operations. The skill explicitly distinguishes supported operations from approximations and unsupported external workflows, including HDR merge, focus stacking, panorama stitching, Liquify, generative fill, frequency separation, and CMYK soft proofing.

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
