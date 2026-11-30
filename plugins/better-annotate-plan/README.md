# omp-better-annotate-plan

Annotate any line of a plan omp shows for review. omp's terminal plan review notes the line at the top of its scroll; this plugin opens omp's own annotate view on the plan instead, where a cursor picks the line.

## Install

Requires [Bun](https://bun.sh) and omp 19.2 or later. Install from the `omp-jeremy` marketplace:

```sh
omp plugin marketplace add kodlian/omp-jeremy
omp plugin install better-annotate-plan@omp-jeremy
```

Restart omp. It replaces the `plan-review` plugin: uninstall that one first (`omp plugin uninstall plan-review@omp-jeremy`).

### Local development

The plugin lives in `plugins/better-annotate-plan` and shares `packages/integrations` through a Bun workspace:

```sh
bun install --ignore-scripts
bun run build
omp plugin link plugins/better-annotate-plan
```

`bun run build` bundles `dist/extension.js`; commit it, since marketplace installs don't build.

## Usage

When omp opens a plan review, the annotate view opens over it, full screen, on the plan's text:

| Key | Does |
|---|---|
| `↑` / `↓` (or `k` / `j`) | move the cursor a line |
| `Shift+↑` / `Shift+↓` | move it 5 lines |
| `PgUp` / `PgDn`, `g` / `G` | a page, the top, the bottom |
| `a` | note the cursor's line |
| `e`, `u` | edit a note, undo |
| `Tab`, then **Paste annotations into prompt** | finish: with this plugin the notes go to the review's **Refine plan**, not the prompt |
| `Esc` | leave without sending: omp's review is underneath, to approve or use as usual |

Refine gets the notes worded as omp's review words them, each quoting its line under the plan section it sits in. The view shows the plan's raw lines rather than its rendered markdown. Under [Tern](https://stencil.so/tern), omp's own review already takes comments on any selection, so the plugin stays out of the way.

## How it works

It uses omp's published extension API only: `plan_review_requested` opens `ctx.annotations.open` on the plan, and `ctx.resolvePlanReview(…, "refine", { feedback })` sends the notes.

## Development

```sh
bun test
```
