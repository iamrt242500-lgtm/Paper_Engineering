import React from "react";
import { type GraphPayload } from "../../../../src/shared/protocol";
import { FEATURE_NODE_TYPES, type FeatureNodeType } from "./featureViewModel";


interface FeatureViewExplorerProps {
  graph: GraphPayload;
  selectedNodeType: FeatureNodeType;
  selectedNodeId: string;
  selectedFile: string;
  onSelectNodeType: (nodeType: FeatureNodeType) => void;
  onSelectNode: (nodeId: string) => void;
  onSelectFile: (filePath: string) => void;
  onAddFileToNode: () => void;
}

export function FeatureViewExplorer({
  graph,
  selectedNodeType,
  selectedNodeId,
  selectedFile,
  onSelectNodeType,
  onSelectNode,
  onSelectFile,
  onAddFileToNode
}: FeatureViewExplorerProps): React.JSX.Element {
  const nodes = React.useMemo(
    () => graph.nodes.filter((node) => node.type === selectedNodeType),
    [graph.nodes, selectedNodeType]
  );

  const selectedNode = React.useMemo(
    () => nodes.find((node) => node.id === selectedNodeId),
    [nodes, selectedNodeId]
  );

  const memberFiles = selectedNode?.memberFiles ?? [];

  return (
    <section className="paper-column-explorer paper-column-explorer-feature">
      <section className="paper-column">
        <h2>View</h2>
        <ul>
          <li className="active">Feature View</li>
          <li>Raw View</li>
        </ul>
      </section>

      <section className="paper-column">
        <h2>Node Type</h2>
        <ul>
          {FEATURE_NODE_TYPES.map((nodeType) => (
            <ListItem
              key={nodeType}
              active={selectedNodeType === nodeType}
              label={nodeType}
              onClick={() => onSelectNodeType(nodeType)}
            />
          ))}
        </ul>
      </section>

      <section className="paper-column">
        <h2>Nodes</h2>
        {nodes.length === 0 ? (
          <div className="paper-empty-state">No nodes in {selectedNodeType}</div>
        ) : (
          <ul>
            {nodes.map((node) => (
              <ListItem
                key={node.id}
                active={selectedNodeId === node.id}
                label={node.name || node.id}
                onClick={() => onSelectNode(node.id)}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="paper-column">
        <h2>Node Files</h2>
        <div className="paper-column-actions">
          <button type="button" onClick={onAddFileToNode} disabled={!selectedNodeId || !selectedFile}>
            Add file to node
          </button>
        </div>
        {selectedNode ? (
          memberFiles.length > 0 ? (
            <ul>
              {memberFiles.map((filePath) => (
                <ListItem
                  key={filePath}
                  active={selectedFile === filePath}
                  label={filePath}
                  onClick={() => onSelectFile(filePath)}
                />
              ))}
            </ul>
          ) : (
            <div className="paper-empty-state">No files in this node</div>
          )
        ) : (
          <div className="paper-empty-state">Select a node first</div>
        )}
      </section>
    </section>
  );
}

interface ListItemProps {
  active: boolean;
  label: string;
  onClick: () => void;
}

function ListItem({ active, label, onClick }: ListItemProps): React.JSX.Element {
  return (
    <li
      className={active ? "active" : undefined}
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          onClick();
        }
      }}
    >
      {label}
    </li>
  );
}
