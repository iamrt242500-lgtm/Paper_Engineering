const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const {
  createDefaultState,
  getStateFilePath,
  loadState,
  normalizeState,
  saveState
} = require("../dist/index.js");

async function createTempWorkspace() {
  return fs.mkdtemp(path.join(os.tmpdir(), "paper-state-"));
}

test("loadState creates default state when state file is missing", async () => {
  const workspaceRoot = await createTempWorkspace();

  const state = await loadState(workspaceRoot);
  assert.equal(state.viewMode, "Raw");
  assert.equal(state.schemaVersion, 1);

  const exists = await fs
    .stat(getStateFilePath(workspaceRoot))
    .then(() => true)
    .catch(() => false);
  assert.equal(exists, true);
});

test("saveState and loadState roundtrip state", async () => {
  const workspaceRoot = await createTempWorkspace();

  const nextState = {
    ...createDefaultState(),
    viewMode: "Feature",
    lastSelected: {
      nodeType: "Feature",
      nodeId: "feature-auth",
      filePath: "src/auth/index.ts"
    },
    uiPrefs: {
      columnWidths: [240, 300, 560]
    }
  };

  await saveState(workspaceRoot, nextState);
  const loaded = await loadState(workspaceRoot);

  assert.equal(loaded.viewMode, "Feature");
  assert.equal(loaded.lastSelected?.nodeId, "feature-auth");
  assert.deepEqual(loaded.uiPrefs?.columnWidths, [240, 300, 560]);
});

test("normalizeState sanitizes payload values", () => {
  const normalized = normalizeState({
    schemaVersion: 999,
    viewMode: "Unknown",
    lastSelected: {
      nodeType: "  Feature  ",
      nodeId: " ",
      filePath: " src/main.ts "
    },
    uiPrefs: {
      columnWidths: [300.9, 0, -10, Number.NaN, 120]
    }
  });

  assert.equal(normalized.schemaVersion, 1);
  assert.equal(normalized.viewMode, "Raw");
  assert.equal(normalized.lastSelected?.nodeType, "Feature");
  assert.equal(normalized.lastSelected?.nodeId, undefined);
  assert.equal(normalized.lastSelected?.filePath, "src/main.ts");
  assert.deepEqual(normalized.uiPrefs?.columnWidths, [300, 1, 1, 120]);
});
