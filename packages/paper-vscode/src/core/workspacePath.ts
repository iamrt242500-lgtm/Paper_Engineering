import path from "node:path";
import * as vscode from "vscode";

type WorkspacePathErrorCode = "NO_WORKSPACE" | "INVALID_PATH";

export class WorkspacePathError extends Error {
  readonly code: WorkspacePathErrorCode;

  constructor(code: WorkspacePathErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

export function getPrimaryWorkspaceFolder(): vscode.WorkspaceFolder {
  const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
  if (!workspaceFolder) {
    throw new WorkspacePathError("NO_WORKSPACE", "No workspace folder is open.");
  }

  return workspaceFolder;
}

export function getWorkspaceRootPath(): string {
  return getPrimaryWorkspaceFolder().uri.fsPath;
}

export function normalizeWorkspaceRelativePath(inputPath: string): string {
  return path.posix.normalize(inputPath.replace(/\\/g, "/")).replace(/^\/+/, "");
}

export function resolveWorkspaceRelativeUri(relativePath: string): vscode.Uri {
  const workspaceFolder = getPrimaryWorkspaceFolder();
  const normalized = normalizeWorkspaceRelativePath(relativePath);

  if (normalized === ".." || normalized.startsWith("../")) {
    throw new WorkspacePathError("INVALID_PATH", `Path is outside workspace: ${relativePath}`);
  }

  return vscode.Uri.joinPath(workspaceFolder.uri, normalized);
}
