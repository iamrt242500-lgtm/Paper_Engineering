import React from "react";
import { ColumnExplorer } from "../../components/ColumnExplorer";
import { getFilesForGroup, getRawViewGroups } from "./rawViewModel";

interface RawViewExplorerProps {
  files: string[];
  selectedGroup: string;
  selectedFile: string;
  onSelectGroup: (group: string) => void;
  onSelectFile: (filePath: string) => void;
}

export function RawViewExplorer({
  files,
  selectedGroup,
  selectedFile,
  onSelectGroup,
  onSelectFile
}: RawViewExplorerProps): React.JSX.Element {
  const views = ["Feature View", "Raw View"];

  const groups = React.useMemo(() => getRawViewGroups(files), [files]);

  const visibleFiles = React.useMemo(
    () => getFilesForGroup(files, selectedGroup),
    [files, selectedGroup]
  );

  return (
    <ColumnExplorer
      columns={[
        { title: "View", items: views, selectedIndex: 1 },
        {
          title: "Group",
          items: groups,
          selectedIndex: Math.max(groups.indexOf(selectedGroup), 0)
        },
        {
          title: "Files",
          items: visibleFiles,
          selectedIndex: visibleFiles.indexOf(selectedFile)
        }
      ]}
      onSelect={(columnTitle, item) => {
        if (columnTitle === "Group") {
          onSelectGroup(item);
          return;
        }

        if (columnTitle === "Files") {
          onSelectFile(item);
        }
      }}
    />
  );
}
