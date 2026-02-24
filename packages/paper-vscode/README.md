# Paper Engineering (VS Code extension)

Paper Engineering is a workspace exploration extension with:
- Raw View for grouped workspace file browsing
- Feature View backed by `.paper/graph.json`
- Preview panel with Monaco read-only rendering
- Relations panel (`imports` / `used_by`)

## What It Does

- Opens a board webview via `Paper Engineering: Open Board`
- Lists workspace files with configurable exclude globs
- Loads/saves feature graph and UI state in `.paper`
- Shows lightweight import and reference relations

## How to run

1. From repo root: `npm install`
2. Build all packages: `npm run build`
3. Open `packages/paper-vscode` in VS Code
4. Press `F5` to launch Extension Development Host
5. Run command: `Paper Engineering: Open Board`

## How `.paper` works

- `.paper/graph.json`
  - Stores feature graph nodes/edges.
  - Updated when you add files to nodes in Feature View.
- `.paper/state.json`
  - Stores last view mode and selections.
  - Restored when webview opens again.

## Settings

- `paper.excludeGlobs` (array)
  - Default: `**/node_modules/**`, `**/.git/**`, `**/dist/**`, `**/build/**`
  - Affects workspace file listing and indexing.

## Known limitations (v0.1)

- No network calls are used in this version.
- Relations are MVP quality and rely on lightweight heuristics.
- `used_by` search is capped for responsiveness.
- Feature graph editing is intentionally minimal in this version.
