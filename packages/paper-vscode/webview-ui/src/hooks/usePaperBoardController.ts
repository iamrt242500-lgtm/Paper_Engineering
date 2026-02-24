import React from "react";
import { type GraphPayload, type ResponsePayloadMap } from "../../../src/shared/protocol";
import { ExtensionBridge } from "../bridge/extensionBridge";
import {
  addFileToNode,
  findDefaultNodeId,
  parseFeatureNodeType,
  type FeatureNodeType
} from "../features/featureView/featureViewModel";

const emptyGraph: GraphPayload = {
  schemaVersion: 1,
  nodes: [],
  edges: [],
  updatedAt: new Date(0).toISOString()
};

const emptyRelations: ResponsePayloadMap["REQ_RELATIONS"] = {
  imports: [],
  usedBy: []
};

interface Setters {
  setViewMode: React.Dispatch<React.SetStateAction<"Feature" | "Raw">>;
  setSelectedGroup: React.Dispatch<React.SetStateAction<string>>;
  setSelectedFile: React.Dispatch<React.SetStateAction<string>>;
  setSelectedNodeType: React.Dispatch<React.SetStateAction<FeatureNodeType>>;
  setSelectedNodeId: React.Dispatch<React.SetStateAction<string>>;
}

interface State {
  viewMode: "Feature" | "Raw";
  statusMessage: string;
  graph: GraphPayload;
  selectedNodeType: FeatureNodeType;
  selectedNodeId: string;
  files: string[];
  selectedGroup: string;
  selectedFile: string;
  previewContent: string;
  previewTruncated: boolean;
  previewTotalBytes?: number;
  relations: ResponsePayloadMap["REQ_RELATIONS"];
}

interface Actions {
  onAddFileToNode: () => Promise<void>;
  onOpenInEditor: () => Promise<void>;
  onRevealInExplorer: () => Promise<void>;
  onLoadFullFile: () => Promise<void>;
  onOpenImportRelation: (
    item: ResponsePayloadMap["REQ_RELATIONS"]["imports"][number]
  ) => Promise<void>;
  onOpenUsedByRelation: (
    item: ResponsePayloadMap["REQ_RELATIONS"]["usedBy"][number]
  ) => Promise<void>;
}

export interface PaperBoardController extends State, Setters, Actions {}

export function usePaperBoardController(): PaperBoardController {
  const [viewMode, setViewMode] = React.useState<"Feature" | "Raw">("Raw");
  const [statusMessage, setStatusMessage] = React.useState("Connecting...");
  const [graph, setGraph] = React.useState<GraphPayload>(emptyGraph);
  const [selectedNodeType, setSelectedNodeType] = React.useState<FeatureNodeType>("Feature");
  const [selectedNodeId, setSelectedNodeId] = React.useState("");
  const [files, setFiles] = React.useState<string[]>([]);
  const [selectedGroup, setSelectedGroup] = React.useState("");
  const [selectedFile, setSelectedFile] = React.useState("");
  const [previewContent, setPreviewContent] = React.useState("// Select a file to preview.");
  const [previewTruncated, setPreviewTruncated] = React.useState(false);
  const [previewTotalBytes, setPreviewTotalBytes] = React.useState<number | undefined>(undefined);
  const [relations, setRelations] = React.useState<ResponsePayloadMap["REQ_RELATIONS"]>(emptyRelations);

  const bridgeRef = React.useRef<ExtensionBridge | null>(null);
  if (!bridgeRef.current) {
    bridgeRef.current = new ExtensionBridge();
  }

  const withBridge = React.useCallback(async (task: (bridge: ExtensionBridge) => Promise<void>): Promise<void> => {
    const bridge = bridgeRef.current;
    if (!bridge) {
      return;
    }

    await task(bridge);
  }, []);

  const setErrorStatus = React.useCallback((fallback: string, error: unknown) => {
    const message = error instanceof Error ? error.message : fallback;
    setStatusMessage(`Error: ${message}`);
  }, []);

  React.useEffect(() => {
    const bridge = bridgeRef.current;
    if (!bridge) {
      return undefined;
    }

    const removePushListener = bridge.onPush((message) => {
      setStatusMessage(message.payload.message);
    });

    let cancelled = false;

    async function loadInitialData(): Promise<void> {
      try {
        setStatusMessage("Loading state, graph, and workspace files...");
        const [fileResponse, graphResponse, stateResponse] = await Promise.all([
          bridge.request("REQ_LIST_WORKSPACE_FILES", {}, { timeoutMs: 10000 }),
          bridge.request("REQ_LOAD_GRAPH", {}, { timeoutMs: 7000 }),
          bridge.request("REQ_LOAD_STATE", {}, { timeoutMs: 7000 })
        ]);

        if (cancelled) {
          return;
        }

        setViewMode(stateResponse.state.viewMode);
        const restoredNodeType = parseFeatureNodeType(stateResponse.state.lastSelected?.nodeType) ?? "Feature";
        setSelectedNodeType(restoredNodeType);

        setGraph(graphResponse.graph);
        const defaultNodeId = findDefaultNodeId(graphResponse.graph, restoredNodeType);
        setSelectedNodeId(stateResponse.state.lastSelected?.nodeId ?? defaultNodeId);

        if (fileResponse.files.length > 0) {
          setFiles(fileResponse.files);

          const preferredFile = stateResponse.state.lastSelected?.filePath;
          const selected =
            preferredFile && fileResponse.files.includes(preferredFile)
              ? preferredFile
              : fileResponse.files[0];

          setSelectedGroup(selected.split("/")[0] ?? "");
          setSelectedFile(selected);
        } else {
          setFiles([]);
          setSelectedGroup("");
          setSelectedFile("");
          setPreviewContent("// No files found in this workspace.");
          setPreviewTruncated(false);
          setPreviewTotalBytes(undefined);
          setRelations(emptyRelations);
        }

        setStatusMessage(`Loaded ${fileResponse.files.length} files`);
      } catch (error) {
        if (cancelled) {
          return;
        }

        const message = error instanceof Error ? error.message : "Failed to connect bridge";
        setStatusMessage(`Error: ${message}`);
      }
    }

    void loadInitialData();

    return () => {
      cancelled = true;
      removePushListener();
      bridge.dispose();
      bridgeRef.current = null;
    };
  }, []);

  React.useEffect(() => {
    const nextNodeId = findDefaultNodeId(graph, selectedNodeType);
    if (!nextNodeId) {
      if (selectedNodeId) {
        setSelectedNodeId("");
      }
      return;
    }

    const stillValid = graph.nodes.some((node) => node.type === selectedNodeType && node.id === selectedNodeId);
    if (!stillValid) {
      setSelectedNodeId(nextNodeId);
    }
  }, [graph, selectedNodeId, selectedNodeType]);

  React.useEffect(() => {
    const bridge = bridgeRef.current;
    if (!bridge) {
      return;
    }

    const timeout = window.setTimeout(() => {
      void bridge
        .request(
          "REQ_SAVE_STATE",
          {
            state: {
              viewMode,
              lastSelected: {
                nodeType: selectedNodeType,
                nodeId: selectedNodeId,
                filePath: selectedFile
              }
            }
          },
          { timeoutMs: 7000 }
        )
        .catch(() => {
          // State persistence is best-effort.
        });
    }, 250);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [selectedFile, selectedNodeId, selectedNodeType, viewMode]);

  React.useEffect(() => {
    if (!selectedGroup) {
      return;
    }

    const matchesGroup = selectedFile === selectedGroup || selectedFile.startsWith(`${selectedGroup}/`);
    if (matchesGroup) {
      return;
    }

    const firstGroupFile = files.find((file) => file === selectedGroup || file.startsWith(`${selectedGroup}/`));
    if (firstGroupFile) {
      setSelectedFile(firstGroupFile);
    }
  }, [files, selectedFile, selectedGroup]);

  React.useEffect(() => {
    const bridge = bridgeRef.current;
    if (!bridge || !selectedFile) {
      return;
    }

    let cancelled = false;

    async function loadFile(): Promise<void> {
      try {
        const [fileResponse, relationResponse] = await Promise.all([
          bridge.request("REQ_FILE_CONTENT", { path: selectedFile }, { timeoutMs: 10000 }),
          bridge.request("REQ_RELATIONS", { path: selectedFile }, { timeoutMs: 7000 })
        ]);

        if (cancelled) {
          return;
        }

        setPreviewContent(fileResponse.content);
        setPreviewTruncated(fileResponse.truncated ?? false);
        setPreviewTotalBytes(fileResponse.totalBytes);
        setRelations(relationResponse);
      } catch (error) {
        if (cancelled) {
          return;
        }

        const message = error instanceof Error ? error.message : "Failed to load file";
        setPreviewContent(`// ${message}`);
        setPreviewTruncated(false);
        setPreviewTotalBytes(undefined);
        setRelations(emptyRelations);
      }
    }

    const timeout = window.setTimeout(() => {
      void loadFile();
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [selectedFile]);

  const onAddFileToNode = React.useCallback(async () => {
    if (!selectedNodeId || !selectedFile) {
      setStatusMessage("Select a node and file first.");
      return;
    }

    const nextGraph = addFileToNode(graph, selectedNodeId, selectedFile);
    setGraph(nextGraph);

    try {
      await withBridge(async (bridge) => {
        await bridge.request("REQ_SAVE_GRAPH", { graph: nextGraph }, { timeoutMs: 7000 });
      });
      setStatusMessage(`Saved graph for node: ${selectedNodeId}`);
    } catch (error) {
      setErrorStatus("Failed to save graph", error);
    }
  }, [graph, selectedFile, selectedNodeId, setErrorStatus, withBridge]);

  const onOpenInEditor = React.useCallback(async () => {
    if (!selectedFile) {
      setStatusMessage("Select a file first.");
      return;
    }

    try {
      await withBridge(async (bridge) => {
        await bridge.request("CMD_OPEN_IN_EDITOR", { path: selectedFile }, { timeoutMs: 7000 });
      });
    } catch (error) {
      setErrorStatus("Failed to open editor", error);
    }
  }, [selectedFile, setErrorStatus, withBridge]);

  const onRevealInExplorer = React.useCallback(async () => {
    if (!selectedFile) {
      setStatusMessage("Select a file first.");
      return;
    }

    try {
      await withBridge(async (bridge) => {
        await bridge.request("CMD_REVEAL_IN_EXPLORER", { path: selectedFile }, { timeoutMs: 7000 });
      });
    } catch (error) {
      setErrorStatus("Failed to reveal file", error);
    }
  }, [selectedFile, setErrorStatus, withBridge]);

  const onLoadFullFile = React.useCallback(async () => {
    if (!selectedFile) {
      setStatusMessage("Select a file first.");
      return;
    }

    try {
      await withBridge(async (bridge) => {
        const fullResponse = await bridge.request(
          "REQ_FILE_CONTENT",
          { path: selectedFile, includeFull: true },
          { timeoutMs: 15000 }
        );

        setPreviewContent(fullResponse.content);
        setPreviewTruncated(fullResponse.truncated ?? false);
        setPreviewTotalBytes(fullResponse.totalBytes);
      });

      setStatusMessage(`Loaded full file: ${selectedFile}`);
    } catch (error) {
      setErrorStatus("Failed to load full file", error);
    }
  }, [selectedFile, setErrorStatus, withBridge]);

  const onOpenImportRelation = React.useCallback(
    async (item: ResponsePayloadMap["REQ_RELATIONS"]["imports"][number]) => {
      if (!item.resolvedPath) {
        setStatusMessage(`Unresolved import: ${item.target}`);
        return;
      }

      try {
        await withBridge(async (bridge) => {
          await bridge.request("CMD_OPEN_IN_EDITOR", { path: item.resolvedPath }, { timeoutMs: 7000 });
        });
      } catch (error) {
        setErrorStatus("Failed to open import", error);
      }
    },
    [setErrorStatus, withBridge]
  );

  const onOpenUsedByRelation = React.useCallback(
    async (item: ResponsePayloadMap["REQ_RELATIONS"]["usedBy"][number]) => {
      try {
        await withBridge(async (bridge) => {
          await bridge.request("CMD_OPEN_IN_EDITOR", { path: item.path, line: item.line }, { timeoutMs: 7000 });
        });
      } catch (error) {
        setErrorStatus("Failed to open reference", error);
      }
    },
    [setErrorStatus, withBridge]
  );

  return {
    viewMode,
    statusMessage,
    graph,
    selectedNodeType,
    selectedNodeId,
    files,
    selectedGroup,
    selectedFile,
    previewContent,
    previewTruncated,
    previewTotalBytes,
    relations,
    setViewMode,
    setSelectedGroup,
    setSelectedFile,
    setSelectedNodeType,
    setSelectedNodeId,
    onAddFileToNode,
    onOpenInEditor,
    onRevealInExplorer,
    onLoadFullFile,
    onOpenImportRelation,
    onOpenUsedByRelation
  };
}
