import Editor from "@monaco-editor/react";
import React from "react";

interface PreviewPanelProps {
  filePath: string;
  content: string;
  truncated?: boolean;
  totalBytes?: number;
  onOpenInEditor: () => void;
  onRevealInExplorer: () => void;
  onLoadFull?: () => void;
}

export function PreviewPanel({
  filePath,
  content,
  truncated = false,
  totalBytes,
  onOpenInEditor,
  onRevealInExplorer,
  onLoadFull
}: PreviewPanelProps): React.JSX.Element {
  const hasFile = filePath.trim().length > 0;

  return (
    <section className="paper-preview">
      <h2>Preview</h2>
      <div className="paper-preview-meta">
        <span>{hasFile ? filePath : "No file selected"}</span>
        {typeof totalBytes === "number" ? (
          <span className="paper-preview-size">{(totalBytes / 1024).toFixed(1)} KB</span>
        ) : null}
      </div>
      <div className="paper-preview-actions">
        <button type="button" onClick={onOpenInEditor} disabled={!hasFile}>
          Open in Editor
        </button>
        <button type="button" onClick={onRevealInExplorer} disabled={!hasFile}>
          Reveal
        </button>
        {truncated && onLoadFull ? (
          <button type="button" onClick={onLoadFull}>
            Load full
          </button>
        ) : null}
      </div>
      <div className="paper-preview-editor">
        <Editor
          language={detectLanguage(filePath)}
          value={content}
          theme="vs-dark"
          options={{
            readOnly: true,
            minimap: { enabled: false },
            fontSize: 12,
            scrollBeyondLastLine: false,
            lineNumbersMinChars: 3,
            wordWrap: "on",
            tabSize: 2
          }}
        />
      </div>
    </section>
  );
}

function detectLanguage(filePath: string): string {
  const lower = filePath.toLowerCase();
  if (lower.endsWith(".ts") || lower.endsWith(".tsx")) {
    return "typescript";
  }
  if (lower.endsWith(".js") || lower.endsWith(".jsx")) {
    return "javascript";
  }
  if (lower.endsWith(".json")) {
    return "json";
  }
  if (lower.endsWith(".py")) {
    return "python";
  }
  if (lower.endsWith(".md")) {
    return "markdown";
  }
  if (lower.endsWith(".java")) {
    return "java";
  }
  return "plaintext";
}
