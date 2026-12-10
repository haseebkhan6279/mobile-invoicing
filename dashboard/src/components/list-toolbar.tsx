import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { SortDir } from "@/lib/list-sort";

export function ListToolbar({
  search,
  countLabel,
  children,
  submitLabel = "Apply",
  preserve,
  sort,
}: {
  search?: {
    name?: string;
    defaultValue?: string;
    placeholder?: string;
  };
  countLabel?: string;
  children?: ReactNode;
  submitLabel?: string;
  /** Kept across Apply (e.g. values not shown as fields). Do not include `page`. */
  preserve?: Record<string, string | undefined | null>;
  sort?: {
    value: string;
    dir: SortDir;
    options: Array<{ value: string; label: string }>;
  };
}) {
  const hasControls = Boolean(search || children || sort);

  if (!hasControls && !countLabel) return null;

  const count = countLabel ? (
    <p className="text-sm text-slate-500 dark:text-slate-400 sm:ml-auto">{countLabel}</p>
  ) : null;

  const preserved = preserve
    ? Object.entries(preserve).map(([name, value]) =>
        value != null && String(value).trim() !== "" ? (
          <input key={name} type="hidden" name={name} value={String(value)} />
        ) : null,
      )
    : null;

  if (!hasControls) {
    return <div className="mb-4 flex flex-wrap items-center gap-2">{count}</div>;
  }

  return (
    <form method="get" className="mb-4 flex flex-wrap items-center gap-2">
      {preserved}
      {search ? (
        <Input
          name={search.name ?? "q"}
          defaultValue={search.defaultValue ?? ""}
          placeholder={search.placeholder ?? "Search…"}
          className="h-10 w-full max-w-xs sm:w-56"
        />
      ) : null}
      {children}
      {sort ? (
        <>
          <Select name="sort" defaultValue={sort.value} className="h-10 w-44">
            {sort.options.map((option) => (
              <option key={option.value} value={option.value}>
                Sort: {option.label}
              </option>
            ))}
          </Select>
          <Select name="dir" defaultValue={sort.dir} className="h-10 w-32">
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </Select>
        </>
      ) : null}
      <button
        type="submit"
        className="h-10 rounded-lg border border-gray-300 bg-white px-4 text-theme-sm font-medium text-gray-700 shadow-theme-xs transition-colors hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-white/[0.03]"
      >
        {submitLabel}
      </button>
      {count}
    </form>
  );
}

export function resultCountLabel(count: number, singular: string, plural = `${singular}s`) {
  const noun = count === 1 ? singular : plural;
  return `${count} ${noun}`;
}
