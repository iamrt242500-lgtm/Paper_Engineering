import { loadGraph, saveGraph } from "@paper/paper-core";
import * as vscode from "vscode";
import { getPaperExcludeGlobs } from "../core/config";
import { LruCache } from "../core/cache/lruCache";
import { getFileContent } from "../core/fileContent";
import { loadPaperState, savePaperState } from "../core/paperState";
import { extractImports } from "../core/relations/imports";
import { findUsedBy } from "../core/relations/usedBy";
import {
  getWorkspaceRootPath as resolveWorkspaceRootPath,
  resolveWorkspaceRelativeUri,
  WorkspacePathError
} from "../core/workspacePath";
import { listWorkspaceFiles } from "../core/workspaceFiles";
import {
  type RequestMessage,
  type RequestMessageOf,
  type RequestPayloadMap,
  type RequestType,
  type ResponseMessage,
  type ResponsePayloadMap,
  isRequestMessage
} from "../shared/protocol";

type RequestHandler<T extends RequestType> = (
  payload: RequestPayloadMap[T]
) => Promise<ResponsePayloadMap[T]> | ResponsePayloadMap[T];

type RequestHandlerMap = {
  [T in RequestType]: RequestHandler<T>;
};

class BridgeError extends Error {
  readonly code: string;
  readonly details?: unknown;

  constructor(code: string, message: string, details?: unknown) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

export function attachWebviewBridge(panel: vscode.WebviewPanel): vscode.Disposable {
  const handlers = createHandlers();

  return panel.webview.onDidReceiveMessage(async (incoming) => {
    if (!isRequestMessage(incoming)) {
      return;
    }

    const response = await handleMessage(incoming, handlers);

    try {
      await panel.webview.postMessage(response);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to post message to webview";
      console.error(`[paper] ${message}`);
    }
  });
}

function createHandlers(): RequestHandlerMap {
  let activeUsedBySearch: vscode.CancellationTokenSource | undefined;
  const relationCacheMaxSize = 30;
  const relationSearchLimit = 40;
  const relationCache = new LruCache<string, ResponsePayloadMap["REQ_RELATIONS"]>(relationCacheMaxSize);

  return {
    REQ_LIST_WORKSPACE_FILES: async (payload) => {
      const configuredExcludes = getPaperExcludeGlobs();
      const files = await listWorkspaceFiles({
        includeGlobs: payload.includeGlobs,
        excludeGlobs: [...configuredExcludes, ...(payload.excludeGlobs ?? [])]
      });
      return { files };
    },
    REQ_FILE_CONTENT: async (payload) => {
      return getFileContent(payload.path, {
        includeFull: payload.includeFull
      });
    },
    REQ_RELATIONS: async (payload) => {
      const cached = relationCache.get(payload.path);
      if (cached) {
        return cached;
      }

      activeUsedBySearch?.cancel();
      activeUsedBySearch?.dispose();
      const usedBySearch = new vscode.CancellationTokenSource();
      activeUsedBySearch = usedBySearch;

      try {
        const content = await getFileContent(payload.path, { includeFull: false });
        const imports = await extractImports(payload.path, content.content);
        const usedBy = await findUsedBy(payload.path, {
          limit: relationSearchLimit,
          cancellationToken: usedBySearch.token
        });

        const response = {
          imports,
          usedBy
        };

        relationCache.set(payload.path, response);
        return response;
      } finally {
        if (activeUsedBySearch === usedBySearch) {
          activeUsedBySearch.dispose();
          activeUsedBySearch = undefined;
        } else {
          usedBySearch.dispose();
        }
      }
    },
    REQ_LOAD_GRAPH: async () => {
      const graph = await loadGraph(getWorkspaceRootPath());
      return { graph };
    },
    REQ_SAVE_GRAPH: async (payload) => {
      await saveGraph(getWorkspaceRootPath(), payload.graph);
      return { saved: true };
    },
    REQ_LOAD_STATE: async () => {
      const state = await loadPaperState(getWorkspaceRootPath());
      return { state };
    },
    REQ_SAVE_STATE: async (payload) => {
      await savePaperState(getWorkspaceRootPath(), payload.state);
      return { saved: true };
    },
    CMD_OPEN_IN_EDITOR: async (payload) => {
      const uri = resolveWorkspacePath(payload.path);
      const document = await vscode.workspace.openTextDocument(uri);
      const editor = await vscode.window.showTextDocument(document, { preview: false });

      if (typeof payload.line === "number") {
        const line = Math.max(payload.line, 1) - 1;
        const column = Math.max(payload.column ?? 1, 1) - 1;
        const position = new vscode.Position(line, column);
        editor.selection = new vscode.Selection(position, position);
        editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.InCenter);
      }

      return { opened: true };
    },
    CMD_REVEAL_IN_EXPLORER: async (payload) => {
      const uri = resolveWorkspacePath(payload.path);
      await vscode.commands.executeCommand("revealInExplorer", uri);
      return { revealed: true };
    }
  };
}

async function handleMessage(message: RequestMessage, handlers: RequestHandlerMap): Promise<ResponseMessage> {
  switch (message.type) {
    case "REQ_LIST_WORKSPACE_FILES":
      return runHandler(message, () => handlers.REQ_LIST_WORKSPACE_FILES(message.payload));
    case "REQ_FILE_CONTENT":
      return runHandler(message, () => handlers.REQ_FILE_CONTENT(message.payload));
    case "REQ_RELATIONS":
      return runHandler(message, () => handlers.REQ_RELATIONS(message.payload));
    case "REQ_LOAD_GRAPH":
      return runHandler(message, () => handlers.REQ_LOAD_GRAPH(message.payload));
    case "REQ_SAVE_GRAPH":
      return runHandler(message, () => handlers.REQ_SAVE_GRAPH(message.payload));
    case "REQ_LOAD_STATE":
      return runHandler(message, () => handlers.REQ_LOAD_STATE(message.payload));
    case "REQ_SAVE_STATE":
      return runHandler(message, () => handlers.REQ_SAVE_STATE(message.payload));
    case "CMD_OPEN_IN_EDITOR":
      return runHandler(message, () => handlers.CMD_OPEN_IN_EDITOR(message.payload));
    case "CMD_REVEAL_IN_EXPLORER":
      return runHandler(message, () => handlers.CMD_REVEAL_IN_EXPLORER(message.payload));
  }
}

async function runHandler<T extends RequestType>(
  message: RequestMessageOf<T>,
  execute: () => Promise<ResponsePayloadMap[T]> | ResponsePayloadMap[T]
): Promise<ResponseMessage> {
  try {
    const payload = await execute();
    return {
      kind: "response",
      id: message.id,
      type: message.type,
      ok: true,
      payload
    } as ResponseMessage;
  } catch (error) {
    return {
      kind: "response",
      id: message.id,
      type: message.type,
      ok: false,
      error: normalizeError(error)
    } as ResponseMessage;
  }
}

function normalizeError(error: unknown): { code: string; message: string; details?: unknown } {
  if (error instanceof BridgeError) {
    return {
      code: error.code,
      message: error.message,
      details: error.details
    };
  }

  if (error instanceof Error) {
    return {
      code: "UNEXPECTED_ERROR",
      message: error.message
    };
  }

  return {
    code: "UNEXPECTED_ERROR",
    message: "Unexpected bridge error"
  };
}

function getWorkspaceRootPath(): string {
  try {
    return resolveWorkspaceRootPath();
  } catch (error) {
    if (error instanceof WorkspacePathError) {
      throw new BridgeError(error.code, error.message);
    }
    throw error;
  }
}

function resolveWorkspacePath(relativePath: string): vscode.Uri {
  try {
    return resolveWorkspaceRelativeUri(relativePath);
  } catch (error) {
    if (error instanceof WorkspacePathError) {
      throw new BridgeError(error.code, error.message);
    }
    throw error;
  }
}
