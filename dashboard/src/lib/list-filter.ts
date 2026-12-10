/** Case-insensitive substring match across string fields. */
export function matchesQuery(
  fields: Array<string | number | null | undefined>,
  query: string | undefined,
) {
  const needle = query?.trim().toLowerCase();
  if (!needle) return true;
  return fields.some((field) => String(field ?? "").toLowerCase().includes(needle));
}

export function isFiltered(params: Record<string, string | undefined | null>) {
  return Object.values(params).some((value) => Boolean(value?.toString().trim()));
}
