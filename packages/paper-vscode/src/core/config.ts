import * as vscode from "vscode";
import { sanitizeGlobList } from "./glob";

export const DEFAULT_EXCLUDE_GLOBS = [
  "**/node_modules/**",
  "**/.git/**",
  "**/dist/**",
  "**/build/**"
];

export function getPaperExcludeGlobs(): string[] {
  const configuration = vscode.workspace.getConfiguration("paper");
  const value = configuration.get<unknown>("excludeGlobs", DEFAULT_EXCLUDE_GLOBS);
  const parsed = sanitizeGlobList(value);
  return parsed.length > 0 ? parsed : [...DEFAULT_EXCLUDE_GLOBS];
}
