import * as vscode from "vscode";
import { LruCache } from "./cache/lruCache";
import { normalizeWorkspaceRelativePath, resolveWorkspaceRelativeUri } from "./workspacePath";

const MAX_CACHE_ENTRIES = 20;
const LARGE_FILE_THRESHOLD_BYTES = 1_048_576;
const PARTIAL_LINE_LIMIT = 1200;
const BINARY_SCAN_LIMIT_BYTES = 4096;

export interface FileContentRequest {
  includeFull?: boolean;
}

export interface FileContentResult {
  path: string;
  content: string;
  truncated: boolean;
  totalBytes: number;
}

const contentCache = new LruCache<string, FileContentResult>(MAX_CACHE_ENTRIES);

export async function getFileContent(
  relativePath: string,
  options: FileContentRequest = {}
): Promise<FileContentResult> {
  const normalizedPath = normalizeWorkspaceRelativePath(relativePath);
  const includeFull = options.includeFull ?? false;
  const cacheKey = `${includeFull ? "full" : "partial"}:${normalizedPath}`;

  const cached = contentCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const uri = resolveWorkspaceRelativeUri(normalizedPath);
  const raw = await vscode.workspace.fs.readFile(uri);
  const totalBytes = raw.byteLength;

  const result = buildFileContentResult({
    path: normalizedPath,
    bytes: raw,
    totalBytes,
    includeFull
  });

  contentCache.set(cacheKey, result);
  return result;
}

export function clearFileContentCache(): void {
  contentCache.clear();
}

interface BuildResultInput {
  path: string;
  bytes: Uint8Array;
  totalBytes: number;
  includeFull: boolean;
}

function buildFileContentResult(input: BuildResultInput): FileContentResult {
  const { path, bytes, totalBytes, includeFull } = input;

  if (looksLikeBinary(bytes)) {
    return {
      path,
      content: "// Binary file preview is not supported.",
      truncated: false,
      totalBytes
    };
  }

  const fullText = Buffer.from(bytes).toString("utf8");
  if (!includeFull && totalBytes > LARGE_FILE_THRESHOLD_BYTES) {
    const partial = fullText.split(/\r?\n/).slice(0, PARTIAL_LINE_LIMIT).join("\n");
    return {
      path,
      content:
        `${partial}\n\n` +
        `// [Preview truncated] file size ${(totalBytes / 1024 / 1024).toFixed(2)}MB. ` +
        `Use \"Load full\" in Preview panel.`,
      truncated: true,
      totalBytes
    };
  }

  return {
    path,
    content: fullText,
    truncated: false,
    totalBytes
  };
}

function looksLikeBinary(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.byteLength, BINARY_SCAN_LIMIT_BYTES);
  for (let index = 0; index < limit; index += 1) {
    if (bytes[index] === 0) {
      return true;
    }
  }

  return false;
}
