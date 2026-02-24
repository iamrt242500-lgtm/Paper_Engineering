import path from "node:path";
import * as vscode from "vscode";
import { getPaperExcludeGlobs } from "../config";
import { buildGlobUnionExpression } from "../glob";

export interface UsedByResult {
  path: string;
  line: number;
  preview?: string;
}

export interface UsedByQueryOptions {
  limit?: number;
  cancellationToken?: vscode.CancellationToken;
}

interface TextSearchResultLike {
  uri: vscode.Uri;
  ranges:
    | {
        start: { line: number };
      }
    | Array<{
        start: { line: number };
      }>;
  preview: {
    text: string;
  };
}

interface WorkspaceTextSearchApi {
  findTextInFiles: (
    query: {
      pattern: string;
      isRegExp?: boolean;
      isCaseSensitive?: boolean;
    },
    options: {
      include?: string;
      exclude?: string;
    },
    callback: (result: TextSearchResultLike) => void,
    token?: vscode.CancellationToken
  ) => Thenable<void>;
}

const DEFAULT_LIMIT = 40;

export async function findUsedBy(
  filePath: string,
  options: UsedByQueryOptions = {}
): Promise<UsedByResult[]> {
  const normalizedSourcePath = normalizePath(filePath);
  const queryCandidates = buildQueryCandidates(normalizedSourcePath);
  if (queryCandidates.length === 0 || !vscode.workspace.workspaceFolders?.length) {
    return [];
  }

  const limit = normalizeLimit(options.limit);
  const source = new vscode.CancellationTokenSource();
  const externalCancellation = options.cancellationToken?.onCancellationRequested(() => {
    source.cancel();
  });

  try {
    const searchApi = getWorkspaceTextSearchApi();
    if (searchApi) {
      return await findUsingWorkspaceTextSearch(searchApi, normalizedSourcePath, queryCandidates, limit, source);
    }

    return await findUsingWorkspaceScan(normalizedSourcePath, queryCandidates, limit, source);
  } finally {
    externalCancellation?.dispose();
    source.dispose();
  }
}

async function findUsingWorkspaceTextSearch(
  searchApi: WorkspaceTextSearchApi,
  sourcePath: string,
  queryCandidates: string[],
  limit: number,
  source: vscode.CancellationTokenSource
): Promise<UsedByResult[]> {
  const collected = new Map<string, UsedByResult>();

  for (const query of queryCandidates) {
    if (source.token.isCancellationRequested || collected.size >= limit) {
      break;
    }

    await searchApi.findTextInFiles(
      {
        pattern: query,
        isRegExp: false,
        isCaseSensitive: false
      },
      {
        include: "**/*",
        exclude: buildGlobUnionExpression(getPaperExcludeGlobs())
      },
      (result) => {
        collectTextSearchResult(collected, result, sourcePath, limit, source);
      },
      source.token
    );
  }

  return [...collected.values()].slice(0, limit);
}

async function findUsingWorkspaceScan(
  sourcePath: string,
  queryCandidates: string[],
  limit: number,
  source: vscode.CancellationTokenSource
): Promise<UsedByResult[]> {
  const querySet = queryCandidates.map((query) => query.toLowerCase());
  const exclude = buildGlobUnionExpression(getPaperExcludeGlobs());
  const uris = await vscode.workspace.findFiles("**/*", exclude);
  const collected = new Map<string, UsedByResult>();

  for (let index = 0; index < uris.length; index += 1) {
    if (source.token.isCancellationRequested || collected.size >= limit) {
      break;
    }

    const uri = uris[index];
    const relativePath = normalizePath(vscode.workspace.asRelativePath(uri, false));
    if (relativePath === sourcePath) {
      continue;
    }

    const content = await readTextFile(uri);
    if (!content) {
      continue;
    }

    const lines = content.split(/\r?\n/);
    for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
      const line = lines[lineIndex];
      const lower = line.toLowerCase();
      if (!querySet.some((query) => lower.includes(query))) {
        continue;
      }

      const key = `${relativePath}:${lineIndex + 1}`;
      collected.set(key, {
        path: relativePath,
        line: lineIndex + 1,
        preview: line.trim() || undefined
      });

      break;
    }

    if (index % 30 === 0) {
      await sleep(0);
    }
  }

  return [...collected.values()].slice(0, limit);
}

function collectTextSearchResult(
  collected: Map<string, UsedByResult>,
  result: TextSearchResultLike,
  sourcePath: string,
  limit: number,
  source: vscode.CancellationTokenSource
): void {
  if (source.token.isCancellationRequested || collected.size >= limit) {
    source.cancel();
    return;
  }

  const relativePath = normalizePath(vscode.workspace.asRelativePath(result.uri, false));
  if (relativePath === sourcePath) {
    return;
  }

  const line = toResultLine(result);
  const dedupeKey = `${relativePath}:${line}`;
  if (collected.has(dedupeKey)) {
    return;
  }

  collected.set(dedupeKey, {
    path: relativePath,
    line,
    preview: toPreviewText(result)
  });

  if (collected.size >= limit) {
    source.cancel();
  }
}

function buildQueryCandidates(filePath: string): string[] {
  const baseName = path.posix.basename(filePath);
  const stem = baseName.slice(0, baseName.length - path.posix.extname(baseName).length) || baseName;

  const queries = [stem, baseName]
    .map((query) => query.trim())
    .filter((query) => query.length >= 2);

  return [...new Set(queries)];
}

function toResultLine(result: TextSearchResultLike): number {
  const firstRange = Array.isArray(result.ranges) ? result.ranges[0] : result.ranges;
  if (!firstRange) {
    return 1;
  }

  return firstRange.start.line + 1;
}

function toPreviewText(result: TextSearchResultLike): string | undefined {
  const trimmed = result.preview.text.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function normalizeLimit(value: number | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return DEFAULT_LIMIT;
  }

  return Math.max(1, Math.floor(value));
}

function normalizePath(value: string): string {
  return value.replace(/\\/g, "/");
}

function getWorkspaceTextSearchApi(): WorkspaceTextSearchApi | undefined {
  const workspaceApi = vscode.workspace as unknown as Partial<WorkspaceTextSearchApi>;
  if (typeof workspaceApi.findTextInFiles !== "function") {
    return undefined;
  }

  return workspaceApi as WorkspaceTextSearchApi;
}

async function readTextFile(uri: vscode.Uri): Promise<string | undefined> {
  try {
    const bytes = await vscode.workspace.fs.readFile(uri);
    return Buffer.from(bytes).toString("utf8");
  } catch {
    return undefined;
  }
}

function sleep(durationMs: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, durationMs));
}
