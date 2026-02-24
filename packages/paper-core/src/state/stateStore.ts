import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { PAPER_STATE_SCHEMA_VERSION, type PaperState } from "./types";

const PAPER_DIR = ".paper";
const STATE_FILE = "state.json";

export function createDefaultState(): PaperState {
  return {
    schemaVersion: PAPER_STATE_SCHEMA_VERSION,
    viewMode: "Raw",
    updatedAt: new Date().toISOString()
  };
}

export async function loadState(workspaceRoot: string): Promise<PaperState> {
  const statePath = getStateFilePath(workspaceRoot);
  try {
    const raw = await readFile(statePath, "utf8");
    return normalizeState(JSON.parse(raw));
  } catch (error) {
    if (!isMissingFileError(error)) {
      throw error;
    }

    const fallback = createDefaultState();
    await saveState(workspaceRoot, fallback);
    return fallback;
  }
}

export async function saveState(workspaceRoot: string, state: PaperState): Promise<void> {
  const statePath = getStateFilePath(workspaceRoot);
  const normalized = withUpdatedTimestamp(normalizeState(state));

  await mkdir(path.dirname(statePath), { recursive: true });
  await writeFile(statePath, JSON.stringify(normalized, null, 2), "utf8");
}

export function getStateFilePath(workspaceRoot: string): string {
  return path.join(workspaceRoot, PAPER_DIR, STATE_FILE);
}

export function normalizeState(value: unknown): PaperState {
  if (!isRecord(value)) {
    return createDefaultState();
  }

  return {
    schemaVersion:
      typeof value.schemaVersion === "number" && value.schemaVersion === PAPER_STATE_SCHEMA_VERSION
        ? value.schemaVersion
        : PAPER_STATE_SCHEMA_VERSION,
    viewMode: value.viewMode === "Feature" ? "Feature" : "Raw",
    lastSelected: normalizeLastSelected(value.lastSelected),
    uiPrefs: normalizeUiPrefs(value.uiPrefs),
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : new Date().toISOString()
  };
}

function normalizeLastSelected(value: unknown): PaperState["lastSelected"] {
  if (!isRecord(value)) {
    return undefined;
  }

  const nodeType = normalizeText(value.nodeType);
  const nodeId = normalizeText(value.nodeId);
  const filePath = normalizeText(value.filePath);

  if (!nodeType && !nodeId && !filePath) {
    return undefined;
  }

  return {
    ...(nodeType ? { nodeType } : {}),
    ...(nodeId ? { nodeId } : {}),
    ...(filePath ? { filePath } : {})
  };
}

function normalizeUiPrefs(value: unknown): PaperState["uiPrefs"] {
  if (!isRecord(value)) {
    return undefined;
  }

  const columnWidths = Array.isArray(value.columnWidths)
    ? value.columnWidths
        .filter((item): item is number => typeof item === "number" && Number.isFinite(item))
        .map((item) => Math.max(1, Math.floor(item)))
    : undefined;

  if (!columnWidths || columnWidths.length === 0) {
    return undefined;
  }

  return {
    columnWidths
  };
}

function withUpdatedTimestamp(state: PaperState): PaperState {
  return {
    ...state,
    updatedAt: new Date().toISOString()
  };
}

function normalizeText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isMissingFileError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "ENOENT"
  );
}
