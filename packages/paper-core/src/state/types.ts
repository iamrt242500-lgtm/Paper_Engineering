export const PAPER_STATE_SCHEMA_VERSION = 1;

export interface PaperState {
  schemaVersion: number;
  viewMode: "Feature" | "Raw";
  lastSelected?: {
    nodeType?: string;
    nodeId?: string;
    filePath?: string;
  };
  uiPrefs?: {
    columnWidths?: number[];
  };
  updatedAt: string;
}

