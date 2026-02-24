import React from "react";
import { type ResponsePayloadMap } from "../../../src/shared/protocol";

type ImportRelation = ResponsePayloadMap["REQ_RELATIONS"]["imports"][number];
type UsedByRelation = ResponsePayloadMap["REQ_RELATIONS"]["usedBy"][number];

interface RelationsPanelProps {
  imports: ImportRelation[];
  usedBy: UsedByRelation[];
  onOpenImport: (item: ImportRelation) => void;
  onOpenUsedBy: (item: UsedByRelation) => void;
}

export function RelationsPanel({
  imports,
  usedBy,
  onOpenImport,
  onOpenUsedBy
}: RelationsPanelProps): React.JSX.Element {
  return (
    <section className="paper-relations">
      <h2>Relations</h2>
      <div className="paper-relations-group">
        <h3>Imports</h3>
        {imports.length === 0 ? (
          <div className="paper-empty-state">No imports found</div>
        ) : (
          <ul>
            {imports.map((item) => (
              <li
                key={`${item.target}:${item.resolvedPath ?? ""}`}
                role="button"
                tabIndex={0}
                onClick={() => onOpenImport(item)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    onOpenImport(item);
                  }
                }}
              >
                <span>{item.target}</span>
                {item.resolvedPath ? <span className="paper-relation-meta">{item.resolvedPath}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="paper-relations-group">
        <h3>Used by</h3>
        {usedBy.length === 0 ? (
          <div className="paper-empty-state">No references found</div>
        ) : (
          <ul>
            {usedBy.map((item) => (
              <li
                key={`${item.path}:${item.line ?? 0}`}
                role="button"
                tabIndex={0}
                onClick={() => onOpenUsedBy(item)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    onOpenUsedBy(item);
                  }
                }}
              >
                <span>
                  {item.path}
                  {item.line ? `:${item.line}` : ""}
                </span>
                {item.preview ? <span className="paper-relation-meta">{item.preview}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
