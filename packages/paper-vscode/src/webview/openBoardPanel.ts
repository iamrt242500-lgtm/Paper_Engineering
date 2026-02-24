import * as vscode from "vscode";
import { attachWebviewBridge } from "../bridge/webviewBridge";
import { startWorkspaceIndexing } from "../core/indexer";
import { getWebviewHtml } from "./getWebviewHtml";

let boardPanel: vscode.WebviewPanel | undefined;

export function openBoardPanel(context: vscode.ExtensionContext): void {
  if (boardPanel) {
    boardPanel.reveal(vscode.ViewColumn.One);
    return;
  }

  boardPanel = createBoardPanel(context);
  boardPanel.webview.html = getWebviewHtml(boardPanel.webview, context.extensionUri);

  const bridgeDisposable = attachWebviewBridge(boardPanel);
  const indexerDisposable = startWorkspaceIndexing(boardPanel.webview);
  context.subscriptions.push(bridgeDisposable, indexerDisposable);

  boardPanel.onDidDispose(
    () => {
      bridgeDisposable.dispose();
      indexerDisposable.dispose();
      boardPanel = undefined;
    },
    null,
    context.subscriptions
  );
}

function createBoardPanel(context: vscode.ExtensionContext): vscode.WebviewPanel {
  return vscode.window.createWebviewPanel("paper.board", "Paper Engineering", vscode.ViewColumn.One, {
    enableScripts: true,
    retainContextWhenHidden: true,
    localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, "media")]
  });
}
