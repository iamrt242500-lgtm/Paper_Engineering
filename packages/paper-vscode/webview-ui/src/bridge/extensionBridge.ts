import {
  type PushIndexStatusMessage,
  type RequestPayloadMap,
  type RequestType,
  type ResponsePayloadMap,
  isPushIndexStatusMessage,
  isResponseMessage
} from "../../../src/shared/protocol";

declare global {
  function acquireVsCodeApi(): {
    postMessage(message: unknown): void;
    getState<TState = unknown>(): TState | undefined;
    setState(state: unknown): void;
  };
}

interface RequestOptions {
  timeoutMs?: number;
}

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class ExtensionBridge {
  private readonly vscodeApi =
    typeof acquireVsCodeApi === "function" ? acquireVsCodeApi() : null;
  private readonly pending = new Map<string, PendingRequest>();
  private readonly pushListeners = new Set<(message: PushIndexStatusMessage) => void>();
  private readonly listener: (event: MessageEvent) => void;

  constructor() {
    this.listener = (event: MessageEvent) => {
      const message = event.data;
      if (isPushIndexStatusMessage(message)) {
        const pushMessage: PushIndexStatusMessage = message;
        for (const listener of this.pushListeners) {
          listener(pushMessage);
        }
        return;
      }

      if (!isResponseMessage(message)) {
        return;
      }

      const pendingRequest = this.pending.get(message.id);
      if (!pendingRequest) {
        return;
      }

      this.pending.delete(message.id);
      clearTimeout(pendingRequest.timer);

      if (message.ok) {
        pendingRequest.resolve(message.payload);
        return;
      }

      pendingRequest.reject(new Error(`${message.error.code}: ${message.error.message}`));
    };

    window.addEventListener("message", this.listener);
  }

  request<T extends RequestType>(
    type: T,
    payload: RequestPayloadMap[T],
    options: RequestOptions = {}
  ): Promise<ResponsePayloadMap[T]> {
    if (!this.vscodeApi) {
      return Promise.reject(new Error("VS Code webview API is unavailable."));
    }

    const requestId = createRequestId();
    const timeoutMs = options.timeoutMs ?? 7000;

    return new Promise<ResponsePayloadMap[T]>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId);
        reject(new Error(`Request timeout: ${type} (${timeoutMs}ms)`));
      }, timeoutMs);

      this.pending.set(requestId, {
        resolve: (value) => resolve(value as ResponsePayloadMap[T]),
        reject,
        timer
      });

      this.vscodeApi.postMessage({
        kind: "request",
        id: requestId,
        type,
        payload
      });
    });
  }

  dispose(): void {
    window.removeEventListener("message", this.listener);
    for (const [, pending] of this.pending) {
      clearTimeout(pending.timer);
      pending.reject(new Error("Bridge disposed before response."));
    }
    this.pending.clear();
    this.pushListeners.clear();
  }

  onPush(listener: (message: PushIndexStatusMessage) => void): () => void {
    this.pushListeners.add(listener);
    return () => {
      this.pushListeners.delete(listener);
    };
  }
}

function createRequestId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
