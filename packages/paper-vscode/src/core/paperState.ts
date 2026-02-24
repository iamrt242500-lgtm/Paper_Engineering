import { createDefaultState, loadState, saveState } from "@paper/paper-core";
import { type StatePayload } from "../shared/protocol";

export async function loadPaperState(workspaceRoot: string): Promise<StatePayload> {
  const state = await loadState(workspaceRoot);
  return {
    viewMode: state.viewMode,
    lastSelected: state.lastSelected,
    uiPrefs: state.uiPrefs
  };
}

export async function savePaperState(workspaceRoot: string, state: StatePayload): Promise<void> {
  await saveState(workspaceRoot, {
    ...createDefaultState(),
    viewMode: state.viewMode,
    lastSelected: state.lastSelected,
    uiPrefs: state.uiPrefs
  });
}
