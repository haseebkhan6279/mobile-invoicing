export type SortDir = "asc" | "desc";

export function parseSort(
  sort: string | undefined | null,
  dir: string | undefined | null,
  allowed: readonly string[],
  fallback: string,
  fallbackDir: SortDir = "asc",
): { sort: string; dir: SortDir } {
  const nextSort = sort && allowed.includes(sort) ? sort : fallback;
  const nextDir: SortDir =
    dir === "asc" || dir === "desc" ? dir : fallbackDir;
  return { sort: nextSort, dir: nextDir };
}

export function compareValues(a: unknown, b: unknown): number {
  if (a == null && b == null) return 0;
  if (a == null || a === "") return 1;
  if (b == null || b === "") return -1;
  if (typeof a === "number" && typeof b === "number") {
    return a - b;
  }
  return String(a).localeCompare(String(b), undefined, {
    numeric: true,
    sensitivity: "base",
  });
}

export function sortItems<T>(
  items: T[],
  sort: string,
  dir: SortDir,
  getters: Record<string, (item: T) => unknown>,
): T[] {
  const get = getters[sort];
  if (!get) return items;
  const factor = dir === "desc" ? -1 : 1;
  return [...items].sort((left, right) => factor * compareValues(get(left), get(right)));
}
