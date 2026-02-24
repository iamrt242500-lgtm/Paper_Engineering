import React from "react";
import { PreviewPanel } from "./components/PreviewPanel";
import { RelationsPanel } from "./components/RelationsPanel";
import { StatusBar } from "./components/StatusBar";
import { TopBar } from "./components/TopBar";
import { FeatureViewExplorer } from "./features/featureView/FeatureViewExplorer";
import { RawViewExplorer } from "./features/rawView/RawViewExplorer";
import { usePaperBoardController } from "./hooks/usePaperBoardController";

export function App(): React.JSX.Element {
  const controller = usePaperBoardController();

  return (
    <div className="paper-root">
      <TopBar viewMode={controller.viewMode} onChangeViewMode={controller.setViewMode} />
      <main className="paper-main">
        {controller.viewMode === "Raw" ? (
          <RawViewExplorer
            files={controller.files}
            selectedGroup={controller.selectedGroup}
            selectedFile={controller.selectedFile}
            onSelectGroup={controller.setSelectedGroup}
            onSelectFile={controller.setSelectedFile}
          />
        ) : (
          <FeatureViewExplorer
            graph={controller.graph}
            selectedNodeType={controller.selectedNodeType}
            selectedNodeId={controller.selectedNodeId}
            selectedFile={controller.selectedFile}
            onSelectNodeType={controller.setSelectedNodeType}
            onSelectNode={controller.setSelectedNodeId}
            onSelectFile={controller.setSelectedFile}
            onAddFileToNode={controller.onAddFileToNode}
          />
        )}
        <PreviewPanel
          filePath={controller.selectedFile}
          content={controller.previewContent}
          truncated={controller.previewTruncated}
          totalBytes={controller.previewTotalBytes}
          onOpenInEditor={controller.onOpenInEditor}
          onRevealInExplorer={controller.onRevealInExplorer}
          onLoadFull={controller.previewTruncated ? controller.onLoadFullFile : undefined}
        />
        <RelationsPanel
          imports={controller.relations.imports}
          usedBy={controller.relations.usedBy}
          onOpenImport={controller.onOpenImportRelation}
          onOpenUsedBy={controller.onOpenUsedByRelation}
        />
      </main>
      <StatusBar message={controller.statusMessage} />
    </div>
  );
}
