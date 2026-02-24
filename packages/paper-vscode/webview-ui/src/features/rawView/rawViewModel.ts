export function getRawViewGroups(files: string[]): string[] {
  const topLevel = new Set<string>();

  for (const file of files) {
    const group = file.split("/")[0] ?? "root";
    topLevel.add(group);
  }

  return [...topLevel].sort((left, right) => left.localeCompare(right));
}

export function getFilesForGroup(files: string[], selectedGroup: string): string[] {
  if (!selectedGroup) {
    return files;
  }

  return files.filter((file) => file === selectedGroup || file.startsWith(`${selectedGroup}/`));
}
