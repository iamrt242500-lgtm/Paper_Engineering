const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const {
  addEdge,
  addMemberFile,
  createEmptyGraph,
  getGraphFilePath,
  getNodeMembers,
  getNodesByType,
  loadGraph,
  normalizeGraph,
  removeEdge,
  removeMemberFile,
  removeNode,
  saveGraph,
  upsertNode
} = require("../dist/index.js");

async function createTempWorkspace() {
  return fs.mkdtemp(path.join(os.tmpdir(), "paper-graph-"));
}

test("loadGraph creates empty graph when graph file is missing", async () => {
  const workspaceRoot = await createTempWorkspace();

  const graph = await loadGraph(workspaceRoot);
  assert.equal(graph.schemaVersion, 1);
  assert.deepEqual(graph.nodes, []);
  assert.deepEqual(graph.edges, []);

  const exists = await fs
    .stat(getGraphFilePath(workspaceRoot))
    .then(() => true)
    .catch(() => false);
  assert.equal(exists, true);
});

test("saveGraph and loadGraph roundtrip graph", async () => {
  const workspaceRoot = await createTempWorkspace();
  const initial = {
    schemaVersion: 1,
    nodes: [{ id: "feature-auth", type: "Feature", name: "Auth", memberFiles: ["src/auth.ts"] }],
    edges: [{ id: "edge-auth-app", fromNodeId: "feature-auth", toNodeId: "app-main" }],
    updatedAt: new Date().toISOString()
  };

  await saveGraph(workspaceRoot, initial);
  const loaded = await loadGraph(workspaceRoot);

  assert.equal(loaded.schemaVersion, 1);
  assert.equal(loaded.nodes.length, 1);
  assert.equal(loaded.nodes[0].id, "feature-auth");
  assert.equal(loaded.edges.length, 1);
  assert.equal(loaded.edges[0].id, "edge-auth-app");
});

test("graph helper APIs modify nodes and edges", () => {
  let graph = createEmptyGraph();

  graph = upsertNode(graph, {
    id: "feature-api",
    type: "Feature",
    name: "API",
    memberFiles: []
  });
  graph = addMemberFile(graph, "feature-api", "src/api/index.ts");
  graph = addMemberFile(graph, "feature-api", "src/api/routes.ts");
  graph = addEdge(graph, {
    id: "edge-api-shared",
    fromNodeId: "feature-api",
    toNodeId: "shared-core",
    label: "depends_on"
  });

  assert.equal(getNodesByType(graph, "Feature").length, 1);
  assert.deepEqual(getNodeMembers(graph, "feature-api"), ["src/api/index.ts", "src/api/routes.ts"]);
  assert.equal(graph.edges.length, 1);

  graph = removeMemberFile(graph, "feature-api", "src/api/routes.ts");
  assert.deepEqual(getNodeMembers(graph, "feature-api"), ["src/api/index.ts"]);

  graph = removeEdge(graph, "edge-api-shared");
  assert.equal(graph.edges.length, 0);

  graph = removeNode(graph, "feature-api");
  assert.equal(graph.nodes.length, 0);
});

test("normalizeGraph removes invalid records and deduplicates by id", () => {
  const graph = normalizeGraph({
    schemaVersion: 999,
    nodes: [
      { id: " feature-auth ", type: "Feature", name: "Auth", memberFiles: ["src/a.ts", "src/a.ts", "  "] },
      { id: "", type: "Feature", name: "Invalid", memberFiles: ["x"] },
      { id: "feature-auth", type: "Feature", name: "Auth v2", memberFiles: ["src/b.ts"] }
    ],
    edges: [
      { id: "edge-1", fromNodeId: "feature-auth", toNodeId: "feature-auth" },
      { id: "edge-1", fromNodeId: "feature-auth", toNodeId: "missing-node" },
      { id: "", fromNodeId: "feature-auth", toNodeId: "feature-auth" }
    ]
  });

  assert.equal(graph.schemaVersion, 1);
  assert.equal(graph.nodes.length, 1);
  assert.equal(graph.nodes[0].id, "feature-auth");
  assert.deepEqual(graph.nodes[0].memberFiles, ["src/b.ts"]);
  assert.equal(graph.edges.length, 1);
  assert.equal(graph.edges[0].id, "edge-1");
});
