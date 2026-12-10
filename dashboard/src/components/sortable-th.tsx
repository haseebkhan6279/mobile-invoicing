import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { pageHref } from "@/lib/pagination";
import type { SortDir } from "@/lib/list-sort";
import { cn } from "@/lib/utils";
import { Th } from "@/components/ui/table";

export function SortableTh({
  label,
  column,
  pathname,
  params,
  activeSort,
  activeDir,
  className,
}: {
  label: string;
  column: string;
  pathname: string;
  params: Record<string, string | undefined | null>;
  activeSort: string;
  activeDir: SortDir;
  className?: string;
}) {
  const active = activeSort === column;
  const nextDir: SortDir = active && activeDir === "asc" ? "desc" : "asc";
  const href = pageHref(
    pathname,
    { ...params, sort: column, dir: active ? nextDir : "asc" },
    1,
  );

  const Icon = !active ? ArrowUpDown : activeDir === "asc" ? ArrowUp : ArrowDown;

  return (
    <Th className={className}>
      <Link
        href={href}
        className={cn(
          "inline-flex items-center gap-1 transition-colors hover:text-gray-800 dark:hover:text-white/90",
          active && "text-gray-800 dark:text-white/90",
        )}
        aria-sort={active ? (activeDir === "asc" ? "ascending" : "descending") : "none"}
      >
        {label}
        <Icon className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
      </Link>
    </Th>
  );
}
