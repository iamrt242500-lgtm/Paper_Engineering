import React from "react";

interface StatusBarProps {
  message: string;
}

export function StatusBar({ message }: StatusBarProps): React.JSX.Element {
  return <footer className="paper-statusbar">{message}</footer>;
}
