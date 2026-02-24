import React from "react";

interface ColumnData {
  title: string;
  items: string[];
  selectedIndex?: number;
}

interface ColumnExplorerProps {
  columns: ColumnData[];
  onSelect?: (columnTitle: string, item: string) => void;
}

export function ColumnExplorer({ columns, onSelect }: ColumnExplorerProps): React.JSX.Element {
  return (
    <section className="paper-column-explorer">
      {columns.map((column) => (
        <section className="paper-column" key={column.title}>
          <h2>{column.title}</h2>
          <ul>
            {column.items.map((item, index) => (
              <li
                key={item}
                className={index === column.selectedIndex ? "active" : undefined}
                role="button"
                tabIndex={0}
                onClick={() => onSelect?.(column.title, item)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    onSelect?.(column.title, item);
                  }
                }}
              >
                {item}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
