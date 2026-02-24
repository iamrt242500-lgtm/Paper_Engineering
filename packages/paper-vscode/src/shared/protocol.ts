export const REQUEST_TYPES = [
  "REQ_LIST_WORKSPACE_FILES",
  "REQ_FILE_CONTENT",
  "REQ_RELATIONS",
  "REQ_LOAD_GRAPH",
  "REQ_SAVE_GRAPH",
  "REQ_LOAD_STATE",
  "REQ_SAVE_STATE",
  "CMD_OPEN_IN_EDITOR",
  "CMD_REVEAL_IN_EXPLORER"
] as const;

export type RequestType = (typeof REQUEST_TYPES)[number];

export interface GraphNodePayload {
  id: string;
  type: "App" | "Feature" | "Entity" | "Shared" | "Infra";
  name: string;
  description?: string;
  memberFiles: string[];
}

export interface GraphEdgePayload {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  label?: string;
}

export interface GraphPayload {
  schemaVersion: number;
  nodes: GraphNodePayload[];
  edges: GraphEdgePayload[];
  updatedAt: string;
}

export interface StatePayload {
  viewMode: "Feature" | "Raw";
  lastSelected?: {
    nodeType?: string;
    nodeId?: string;
    filePath?: string;
  };
  uiPrefs?: {
    columnWidths?: number[];
  };
}

export interface RequestPayloadMap {
  REQ_LIST_WORKSPACE_FILES: {
    includeGlobs?: string[];
    excludeGlobs?: string[];
  };
  REQ_FILE_CONTENT: {
    path: string;
    includeFull?: boolean;
  };
  REQ_RELATIONS: {
    path: string;
  };
  REQ_LOAD_GRAPH: {};
  REQ_SAVE_GRAPH: {
    graph: GraphPayload;
  };
  REQ_LOAD_STATE: {};
  REQ_SAVE_STATE: {
    state: StatePayload;
  };
  CMD_OPEN_IN_EDITOR: {
    path: string;
    line?: number;
    column?: number;
  };
  CMD_REVEAL_IN_EXPLORER: {
    path: string;
  };
}

export interface ResponsePayloadMap {
  REQ_LIST_WORKSPACE_FILES: {
    files: string[];
  };
  REQ_FILE_CONTENT: {
    path: string;
    content: string;
    truncated?: boolean;
    totalBytes?: number;
  };
  REQ_RELATIONS: {
    imports: Array<{
      target: string;
      resolvedPath?: string;
    }>;
    usedBy: Array<{
      path: string;
      line?: number;
      preview?: string;
    }>;
  };
  REQ_LOAD_GRAPH: {
    graph: GraphPayload;
  };
  REQ_SAVE_GRAPH: {
    saved: true;
  };
  REQ_LOAD_STATE: {
    state: StatePayload;
  };
  REQ_SAVE_STATE: {
    saved: true;
  };
  CMD_OPEN_IN_EDITOR: {
    opened: true;
  };
  CMD_REVEAL_IN_EXPLORER: {
    revealed: true;
  };
}

export interface ProtocolError {
  code: string;
  message: string;
  details?: unknown;
}

export type RequestMessage = {
  [T in RequestType]: {
    kind: "request";
    id: string;
    type: T;
    payload: RequestPayloadMap[T];
  };
}[RequestType];

export type ResponseMessage =
  | {
      [T in RequestType]: {
        kind: "response";
        id: string;
        type: T;
        ok: true;
        payload: ResponsePayloadMap[T];
      };
    }[RequestType]
  | {
      [T in RequestType]: {
        kind: "response";
        id: string;
        type: T;
        ok: false;
        error: ProtocolError;
      };
    }[RequestType];

export interface PushIndexStatusMessage {
  kind: "push";
  type: "PUSH_INDEX_STATUS";
  payload: {
    percent: number;
    message: string;
  };
}

export type RequestMessageOf<T extends RequestType> = Extract<RequestMessage, { type: T }>;
export type ResponseMessageOf<T extends RequestType> = Extract<ResponseMessage, { type: T }>;

export function isRequestType(value: unknown): value is RequestType {
  return typeof value === "string" && REQUEST_TYPES.includes(value as RequestType);
}

export function isRequestMessage(value: unknown): value is RequestMessage {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Partial<RequestMessage>;
  return (
    candidate.kind === "request" &&
    typeof candidate.id === "string" &&
    isRequestType(candidate.type)
  );
}

export function isResponseMessage(value: unknown): value is ResponseMessage {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Partial<ResponseMessage>;
  if (candidate.kind !== "response" || typeof candidate.id !== "string" || !isRequestType(candidate.type)) {
    return false;
  }

  if (candidate.ok === true) {
    return "payload" in candidate;
  }

  if (candidate.ok === false) {
    return "error" in candidate;
  }

  return false;
}

export function isPushIndexStatusMessage(value: unknown): value is PushIndexStatusMessage {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const candidate = value as Partial<PushIndexStatusMessage>;
  return (
    candidate.kind === "push" &&
    candidate.type === "PUSH_INDEX_STATUS" &&
    typeof candidate.payload === "object" &&
    candidate.payload !== null &&
    typeof (candidate.payload as { message?: unknown }).message === "string" &&
    typeof (candidate.payload as { percent?: unknown }).percent === "number"
  );
}

export function createErrorResponse(message: RequestMessage, error: ProtocolError): ResponseMessage {
  return {
    kind: "response",
    id: message.id,
    type: message.type,
    ok: false,
    error
  };
}
