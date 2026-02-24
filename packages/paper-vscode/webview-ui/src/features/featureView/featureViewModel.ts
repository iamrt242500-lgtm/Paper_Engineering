import { type GraphNodePayload, type GraphPayload } from "../../../../src/shared/protocol";

export type FeatureNodeType = "App" | "Feature" | "Entity" | "Shared" | "Infra";

export const FEATURE_NODE_TYPES: FeatureNodeType[] = ["Feature", "Entity", "Shared", "App", "Infra"];

export function parseFeatureNodeType(value: string | undefined): FeatureNodeType | undefined {
  if (!value) {
    return undefined;
  }

  return FEATURE_NODE_TYPES.includes(value as FeatureNodeType) ? (value as FeatureNodeType) : undefined;
}

export function findDefaultNodeId(graph: GraphPayload, nodeType: FeatureNodeType): string {
  return graph.nodes.find((node) => node.type === nodeType)?.id ?? "";
}

export function addFileToNode(graph: GraphPayload, nodeId: string, filePath: string): GraphPayload {
  const nextNodes: GraphNodePayload[] = graph.nodes.map((node) => {
    if (node.id !== nodeId || node.memberFiles.includes(filePath)) {
      return node;
    }

    return {
      ...node,
      memberFiles: [...node.memberFiles, filePath].sort((left, right) => left.localeCompare(right))
    };
  });

  return {
    ...graph,
    nodes: nextNodes,
    updatedAt: new Date().toISOString()
  };
}
