import * as vscode from "vscode";
import { getPaperExcludeGlobs } from "./config";
import { listWorkspaceFiles } from "./workspaceFiles";

const PROGRESS_BATCH_SIZE = 40;

export function startWorkspaceIndexing(webview: vscode.Webview): vscode.Disposable {
  const cancellationSource = new vscode.CancellationTokenSource();
  void runIndexing(webview, cancellationSource.token);

  return new vscode.Disposable(() => {
    cancellationSource.cancel();
    cancellationSource.dispose();
  });
}

async function runIndexing(webview: vscode.Webview, token: vscode.CancellationToken): Promise<void> {
  try {
    const files = await listWorkspaceFiles({
      excludeGlobs: getPaperExcludeGlobs()
    });

    if (token.isCancellationRequested) {
      return;
    }

    if (files.length === 0) {
      await postStatus(webview, 100, "Indexing: 100% (no files)");
      return;
    }

    await postStatus(webview, 0, "Indexing: 0%");

    const languageCounts = new Map<string, number>();
    for (let index = 0; index < files.length; index += 1) {
      if (token.isCancellationRequested) {
        return;
      }

      const language = detectLanguage(files[index]);
      languageCounts.set(language, (languageCounts.get(language) ?? 0) + 1);

      const shouldReport = index % PROGRESS_BATCH_SIZE === 0 || index === files.length - 1;
      if (shouldReport) {
        const percent = Math.round(((index + 1) / files.length) * 100);
        await postStatus(webview, percent, `Indexing: ${percent}%`);
        await sleep(0);
      }
    }

    if (!token.isCancellationRequested) {
      await postStatus(webview, 100, `Indexing: 100% (${formatLanguageSummary(languageCounts)})`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Indexing failed";
    await postStatus(webview, 100, `Indexing failed: ${message}`);
  }
}

function detectLanguage(filePath: string): string {
  const lower = filePath.toLowerCase();

  if (lower.endsWith(".ts") || lower.endsWith(".tsx")) {
    return "TypeScript";
  }
  if (lower.endsWith(".js") || lower.endsWith(".jsx")) {
    return "JavaScript";
  }
  if (lower.endsWith(".py")) {
    return "Python";
  }
  if (lower.endsWith(".java") || lower.endsWith(".kt")) {
    return "JVM";
  }

  return "Other";
}

function formatLanguageSummary(counts: Map<string, number>): string {
  const top = [...counts.entries()].sort((left, right) => right[1] - left[1]).slice(0, 3);
  if (top.length === 0) {
    return "no language data";
  }

  return top.map(([name, count]) => `${name} ${count}`).join(", ");
}

async function postStatus(webview: vscode.Webview, percent: number, message: string): Promise<void> {
  try {
    await webview.postMessage({
      kind: "push",
      type: "PUSH_INDEX_STATUS",
      payload: {
        percent,
        message
      }
    });
  } catch {
    // Best-effort push; webview may already be disposed.
  }
}

function sleep(durationMs: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, durationMs));
}
