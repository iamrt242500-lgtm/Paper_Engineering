import path from "node:path";
import * as vscode from "vscode";
import { normalizeWorkspaceRelativePath, resolveWorkspaceRelativeUri } from "../workspacePath";

export interface ImportRelation {
  target: string;
  resolvedPath?: string;
}

const TS_JS_PATTERNS: RegExp[] = [
  /import\s+(?:[^'"`]+\s+from\s+)?["'`]([^"'`]+)["'`]/g,
  /export\s+[^'"`]*\s+from\s+["'`]([^"'`]+)["'`]/g,
  /require\(\s*["'`]([^"'`]+)["'`]\s*\)/g,
  /import\(\s*["'`]([^"'`]+)["'`]\s*\)/g
];

const PY_PATTERNS: RegExp[] = [
  /^\s*import\s+([a-zA-Z0-9_.*]+)/gm,
  /^\s*from\s+([a-zA-Z0-9_.]+)\s+import\s+/gm
];

const JVM_PATTERNS: RegExp[] = [
  /^\s*import\s+([a-zA-Z0-9_.*]+)\s*;?/gm
];

const RELATIVE_IMPORT_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".json", ".py", ".java", ".kt"];
const statCache = new Map<string, boolean>();

export async function extractImports(filePath: string, content: string): Promise<ImportRelation[]> {
  const normalizedPath = normalizeWorkspaceRelativePath(filePath);
  const targets = extractImportTargets(normalizedPath, content);

  const relations: ImportRelation[] = [];
  for (const target of targets) {
    relations.push({
      target,
      resolvedPath: await tryResolveImport(normalizedPath, target)
    });
  }

  return relations.sort((left, right) => left.target.localeCompare(right.target));
}

function extractImportTargets(filePath: string, content: string): string[] {
  const extension = path.posix.extname(filePath).toLowerCase();
  const patterns = getPatternsForExtension(extension);
  const targets = new Set<string>();

  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    let match = pattern.exec(content);
    while (match) {
      const target = match[1]?.trim();
      if (target) {
        targets.add(target);
      }
      match = pattern.exec(content);
    }
  }

  return [...targets];
}

function getPatternsForExtension(extension: string): RegExp[] {
  if ([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"].includes(extension)) {
    return TS_JS_PATTERNS;
  }

  if (extension === ".py") {
    return PY_PATTERNS;
  }

  if (extension === ".java" || extension === ".kt") {
    return JVM_PATTERNS;
  }

  return [...TS_JS_PATTERNS, ...PY_PATTERNS, ...JVM_PATTERNS];
}

async function tryResolveImport(currentFilePath: string, target: string): Promise<string | undefined> {
  if (target.startsWith(".")) {
    return resolveRelativeImport(currentFilePath, target);
  }

  if (/^[a-zA-Z0-9_.]+$/.test(target)) {
    const pythonModuleCandidate = `${target.replace(/\./g, "/")}.py`;
    if (await fileExists(pythonModuleCandidate)) {
      return pythonModuleCandidate;
    }

    const javaClassCandidate = `${target.replace(/\./g, "/")}.java`;
    if (await fileExists(javaClassCandidate)) {
      return javaClassCandidate;
    }

    const kotlinClassCandidate = `${target.replace(/\./g, "/")}.kt`;
    if (await fileExists(kotlinClassCandidate)) {
      return kotlinClassCandidate;
    }
  }

  return undefined;
}

async function resolveRelativeImport(
  currentFilePath: string,
  importTarget: string
): Promise<string | undefined> {
  const currentDir = path.posix.dirname(currentFilePath);
  const base = path.posix.normalize(path.posix.join(currentDir, importTarget));
  const candidates = [
    base,
    ...RELATIVE_IMPORT_EXTENSIONS.map((extension) => `${base}${extension}`),
    ...RELATIVE_IMPORT_EXTENSIONS.map((extension) => path.posix.join(base, `index${extension}`))
  ];

  for (const candidate of candidates) {
    const normalized = normalizeWorkspaceRelativePath(candidate);
    if (normalized === ".." || normalized.startsWith("../")) {
      continue;
    }

    if (await fileExists(normalized)) {
      return normalized;
    }
  }

  return undefined;
}

async function fileExists(relativePath: string): Promise<boolean> {
  const normalized = normalizeWorkspaceRelativePath(relativePath);
  const cached = statCache.get(normalized);
  if (typeof cached === "boolean") {
    return cached;
  }

  try {
    await vscode.workspace.fs.stat(resolveWorkspaceRelativeUri(normalized));
    statCache.set(normalized, true);
    return true;
  } catch {
    statCache.set(normalized, false);
    return false;
  }
}
