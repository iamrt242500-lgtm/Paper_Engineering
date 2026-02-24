import React from "react";

interface TopBarProps {
  viewMode: "Feature" | "Raw";
  onChangeViewMode: (viewMode: "Feature" | "Raw") => void;
}

export function TopBar({ viewMode, onChangeViewMode }: TopBarProps): React.JSX.Element {
  return (
    <header className="paper-topbar">
      <div className="paper-brand">
        <div className="paper-brand-icon">P</div>
        <span>Paper Engineering</span>
      </div>
      <div className="paper-actions">
        <button
          type="button"
          className={viewMode === "Feature" ? "active" : undefined}
          onClick={() => onChangeViewMode("Feature")}
        >
          Feature
        </button>
        <button
          type="button"
          className={viewMode === "Raw" ? "active" : undefined}
          onClick={() => onChangeViewMode("Raw")}
        >
          Raw
        </button>
      </div>
    </header>
  );
}
