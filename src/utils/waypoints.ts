export function moveWaypoint<T>(items: readonly T[], index: number, offset: 1 | -1): T[] | null {
  const to = index + offset;
  if (index < 0 || to < 0 || index >= items.length || to >= items.length) return null;
  const next = [...items];
  [next[index], next[to]] = [next[to]!, next[index]!];
  return next;
}

export function removeWaypointAt<T>(items: readonly T[], index: number): T[] {
  return items.filter((_, current) => current !== index);
}
