import * as vscode from "vscode";
import { DEFAULT_EXCLUDE_GLOBS } from "./config";
import { buildGlobUnionExpression, mergeGlobPatterns, sanitizeGlobList } from "./glob";

export interface WorkspaceFileQuery {
  includeGlobs?: string[];
  excludeGlobs?: string[];
}

const DEFAULT_INCLUDE = "**/*";

export async function listWorkspaceFiles(query: WorkspaceFileQuery = {}): Promise<string[]> {
  const includePatterns = sanitizeGlobList(query.includeGlobs);
  const include = includePatterns.length > 0 ? includePatterns : [DEFAULT_INCLUDE];
  const excludePatterns = mergeGlobPatterns(DEFAULT_EXCLUDE_GLOBS, query.excludeGlobs);
  const exclude = buildGlobUnionExpression(excludePatterns);

  const files = new Set<string>();
  for (const includePattern of include) {
    try {
      const uris = await vscode.workspace.findFiles(includePattern, exclude);
      for (const uri of uris) {
        files.add(normalizePath(vscode.workspace.asRelativePath(uri, false)));
      }
    } catch {
      const fallback = buildGlobUnionExpression(DEFAULT_EXCLUDE_GLOBS);
      const uris = await vscode.workspace.findFiles(includePattern, fallback);
      for (const uri of uris) {
        files.add(normalizePath(vscode.workspace.asRelativePath(uri, false)));
      }
    }
  }

  return [...files].sort((left, right) => left.localeCompare(right));
}
function normalizePath(inputPath: string): string {
  return inputPath.replace(/\\/g, "/");
}
