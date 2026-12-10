export const DEFAULT_PAGE_SIZE = 25;

export function parsePage(value: string | undefined | null) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
}

export function paginate<T>(items: T[], page: number, pageSize = DEFAULT_PAGE_SIZE) {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize) || 1);
  const currentPage = Math.min(Math.max(page, 1), totalPages);
  const startIndex = total === 0 ? 0 : (currentPage - 1) * pageSize;
  const end = Math.min(startIndex + pageSize, total);

  return {
    items: items.slice(startIndex, end),
    total,
    page: currentPage,
    pageSize,
    totalPages,
    start: total === 0 ? 0 : startIndex + 1,
    end,
    hasPrev: currentPage > 1,
    hasNext: currentPage < totalPages,
  };
}

export function pageHref(
  pathname: string,
  params: Record<string, string | undefined | null>,
  page: number,
) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value != null && String(value).trim() !== "") {
      search.set(key, String(value));
    }
  }
  if (page > 1) search.set("page", String(page));
  const qs = search.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

export function rangeCountLabel(
  start: number,
  end: number,
  total: number,
  singular: string,
  plural = `${singular}s`,
) {
  const noun = total === 1 ? singular : plural;
  if (total === 0) return `0 ${plural}`;
  if (start <= 1 && end >= total) return `${total} ${noun}`;
  return `${start}–${end} of ${total} ${noun}`;
}
