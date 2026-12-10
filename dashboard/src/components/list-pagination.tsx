import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { pageHref } from "@/lib/pagination";
import { cn } from "@/lib/utils";

export function ListPagination({
  pathname,
  params,
  page,
  totalPages,
  hasPrev,
  hasNext,
}: {
  pathname: string;
  params: Record<string, string | undefined | null>;
  page: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
}) {
  if (totalPages <= 1) return null;

  const linkClass =
    "inline-flex h-10 items-center gap-1 rounded-lg border border-gray-300 bg-white px-3 text-theme-sm font-medium text-gray-700 shadow-theme-xs transition-colors hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-white/[0.03]";
  const disabledClass =
    "inline-flex h-10 cursor-not-allowed items-center gap-1 rounded-lg border border-gray-200 bg-gray-50 px-3 text-theme-sm font-medium text-gray-400 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-600";

  return (
    <nav
      className="mt-4 flex flex-wrap items-center justify-between gap-3"
      aria-label="Pagination"
    >
      {hasPrev ? (
        <Link href={pageHref(pathname, params, page - 1)} className={linkClass}>
          <ChevronLeft className="h-4 w-4" />
          Previous
        </Link>
      ) : (
        <span className={disabledClass} aria-disabled="true">
          <ChevronLeft className="h-4 w-4" />
          Previous
        </span>
      )}

      <p className={cn("text-sm text-slate-500 dark:text-slate-400")}>
        Page {page} of {totalPages}
      </p>

      {hasNext ? (
        <Link href={pageHref(pathname, params, page + 1)} className={linkClass}>
          Next
          <ChevronRight className="h-4 w-4" />
        </Link>
      ) : (
        <span className={disabledClass} aria-disabled="true">
          Next
          <ChevronRight className="h-4 w-4" />
        </span>
      )}
    </nav>
  );
}
