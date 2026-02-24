export const PAPER_GRAPH_SCHEMA_VERSION = 1;

export const NODE_TYPES = ["App", "Feature", "Entity", "Shared", "Infra"] as const;
export type NodeType = (typeof NODE_TYPES)[number];

export interface PaperNode {
  id: string;
  type: NodeType;
  name: string;
  description?: string;
  memberFiles: string[];
}

export interface PaperEdge {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  label?: string;
}

export interface PaperGraph {
  schemaVersion: number;
  nodes: PaperNode[];
  edges: PaperEdge[];
  updatedAt: string;
}

