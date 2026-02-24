import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  NODE_TYPES,
  PAPER_GRAPH_SCHEMA_VERSION,
  type NodeType,
  type PaperEdge,
  type PaperGraph,
  type PaperNode
} from "./types";

const PAPER_DIR = ".paper";
const GRAPH_FILE = "graph.json";

export function createEmptyGraph(): PaperGraph {
  return {
    schemaVersion: PAPER_GRAPH_SCHEMA_VERSION,
    nodes: [],
    edges: [],
    updatedAt: new Date().toISOString()
  };
}

export async function loadGraph(workspaceRoot: string): Promise<PaperGraph> {
  const graphPath = getGraphFilePath(workspaceRoot);

  try {
    const raw = await readFile(graphPath, "utf8");
    return normalizeGraph(JSON.parse(raw));
  } catch (error) {
    if (!isMissingFileError(error)) {
      throw error;
    }

    const empty = createEmptyGraph();
    await saveGraph(workspaceRoot, empty);
    return empty;
  }
}

export async function saveGraph(workspaceRoot: string, graph: PaperGraph): Promise<void> {
  const graphPath = getGraphFilePath(workspaceRoot);
  const normalized = normalizeGraph(graph);
  const next: PaperGraph = {
    ...normalized,
    updatedAt: new Date().toISOString()
  };

  await mkdir(path.dirname(graphPath), { recursive: true });
  await writeFile(graphPath, JSON.stringify(next, null, 2), "utf8");
}

export function getNodesByType(graph: PaperGraph, type: NodeType): PaperNode[] {
  return graph.nodes.filter((node) => node.type === type);
}

export function getNodeMembers(graph: PaperGraph, nodeId: string): string[] {
  const node = graph.nodes.find((item) => item.id === nodeId);
  return node ? [...node.memberFiles] : [];
}

export function upsertNode(graph: PaperGraph, node: PaperNode): PaperGraph {
  const normalizedGraph = normalizeGraph(graph);
  const normalizedNode = normalizeNode(node);

  if (!normalizedNode.id) {
    return normalizedGraph;
  }

  const index = normalizedGraph.nodes.findIndex((item) => item.id === normalizedNode.id);
  const nextNodes = [...normalizedGraph.nodes];

  if (index === -1) {
    nextNodes.push(normalizedNode);
  } else {
    nextNodes[index] = normalizedNode;
  }

  return withUpdatedTimestamp({
    ...normalizedGraph,
    nodes: nextNodes
  });
}

export function removeNode(graph: PaperGraph, nodeId: string): PaperGraph {
  const normalizedGraph = normalizeGraph(graph);
  return withUpdatedTimestamp({
    ...normalizedGraph,
    nodes: normalizedGraph.nodes.filter((node) => node.id !== nodeId),
    edges: normalizedGraph.edges.filter((edge) => edge.fromNodeId !== nodeId && edge.toNodeId !== nodeId)
  });
}

export function addMemberFile(graph: PaperGraph, nodeId: string, filePath: string): PaperGraph {
  const normalizedGraph = normalizeGraph(graph);
  const normalizedFilePath = normalizeText(filePath);
  if (!normalizedFilePath) {
    return normalizedGraph;
  }

  return withUpdatedTimestamp({
    ...normalizedGraph,
    nodes: normalizedGraph.nodes.map((node) => {
      if (node.id !== nodeId || node.memberFiles.includes(normalizedFilePath)) {
        return node;
      }

      return {
        ...node,
        memberFiles: normalizeStringArray([...node.memberFiles, normalizedFilePath])
      };
    })
  });
}

export function removeMemberFile(graph: PaperGraph, nodeId: string, filePath: string): PaperGraph {
  const normalizedGraph = normalizeGraph(graph);
  const normalizedFilePath = normalizeText(filePath);

  return withUpdatedTimestamp({
    ...normalizedGraph,
    nodes: normalizedGraph.nodes.map((node) => {
      if (node.id !== nodeId || !normalizedFilePath) {
        return node;
      }

      return {
        ...node,
        memberFiles: node.memberFiles.filter((member) => member !== normalizedFilePath)
      };
    })
  });
}

export function addEdge(graph: PaperGraph, edge: PaperEdge): PaperGraph {
  const normalizedGraph = normalizeGraph(graph);
  const normalizedEdge = normalizeEdge(edge);

  if (!normalizedEdge.id || !normalizedEdge.fromNodeId || !normalizedEdge.toNodeId) {
    return normalizedGraph;
  }

  if (normalizedGraph.edges.some((item) => item.id === normalizedEdge.id)) {
    return normalizedGraph;
  }

  return withUpdatedTimestamp({
    ...normalizedGraph,
    edges: [...normalizedGraph.edges, normalizedEdge]
  });
}

export function removeEdge(graph: PaperGraph, edgeId: string): PaperGraph {
  const normalizedGraph = normalizeGraph(graph);
  return withUpdatedTimestamp({
    ...normalizedGraph,
    edges: normalizedGraph.edges.filter((edge) => edge.id !== edgeId)
  });
}

export function getGraphFilePath(workspaceRoot: string): string {
  return path.join(workspaceRoot, PAPER_DIR, GRAPH_FILE);
}

export function normalizeGraph(value: unknown): PaperGraph {
  if (!isRecord(value)) {
    return createEmptyGraph();
  }

  const schemaVersion =
    typeof value.schemaVersion === "number" && value.schemaVersion === PAPER_GRAPH_SCHEMA_VERSION
      ? value.schemaVersion
      : PAPER_GRAPH_SCHEMA_VERSION;

  const nodes = normalizeNodes(value.nodes);
  const edges = normalizeEdges(value.edges);

  return {
    schemaVersion,
    nodes,
    edges,
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : new Date().toISOString()
  };
}

function normalizeNodes(value: unknown): PaperNode[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const byId = new Map<string, PaperNode>();
  for (const item of value) {
    const normalized = normalizeNode(item);
    if (!normalized.id) {
      continue;
    }

    byId.set(normalized.id, normalized);
  }

  return [...byId.values()].sort((left, right) => left.id.localeCompare(right.id));
}

function normalizeEdges(value: unknown): PaperEdge[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const byId = new Map<string, PaperEdge>();
  for (const item of value) {
    const normalized = normalizeEdge(item);
    if (!normalized.id || !normalized.fromNodeId || !normalized.toNodeId) {
      continue;
    }

    byId.set(normalized.id, normalized);
  }

  return [...byId.values()].sort((left, right) => left.id.localeCompare(right.id));
}

function normalizeNode(value: unknown): PaperNode {
  if (!isRecord(value)) {
    return {
      id: "",
      type: "Feature",
      name: "",
      memberFiles: []
    };
  }

  const id = normalizeText(value.id);
  const name = normalizeText(value.name);

  return {
    id,
    type: isNodeType(value.type) ? value.type : "Feature",
    name: name || id,
    description: normalizeText(value.description) || undefined,
    memberFiles: normalizeStringArray(value.memberFiles)
  };
}

function normalizeEdge(value: unknown): PaperEdge {
  if (!isRecord(value)) {
    return {
      id: "",
      fromNodeId: "",
      toNodeId: ""
    };
  }

  return {
    id: normalizeText(value.id),
    fromNodeId: normalizeText(value.fromNodeId),
    toNodeId: normalizeText(value.toNodeId),
    label: normalizeText(value.label) || undefined
  };
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return [...new Set(value.map((item) => normalizeText(item)).filter((item) => item.length > 0))].sort(
    (left, right) => left.localeCompare(right)
  );
}

function normalizeText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function withUpdatedTimestamp(graph: PaperGraph): PaperGraph {
  return {
    ...graph,
    updatedAt: new Date().toISOString()
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isNodeType(value: unknown): value is NodeType {
  return typeof value === "string" && NODE_TYPES.includes(value as NodeType);
}

function isMissingFileError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "ENOENT"
  );
}
