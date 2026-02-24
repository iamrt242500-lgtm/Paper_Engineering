import * as vscode from "vscode";
import { openBoardPanel } from "./webview/openBoardPanel";

export function activate(context: vscode.ExtensionContext): void {
  const openBoard = vscode.commands.registerCommand("paper.openBoard", () => {
    try {
      openBoardPanel(context);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to open Paper Engineering board";
      void vscode.window.showErrorMessage(`Paper Engineering: ${message}`);
    }
  });

  context.subscriptions.push(openBoard);
  console.log("Paper Engineering extension activated");
}

export function deactivate(): void {}
