import Link from "next/link";

export function EmptyState({
  title,
  description,
  action,
  className = "",
}: {
  title: string;
  description?: string;
  action?: { href: string; label: string };
  className?: string;
}) {
  return (
    <div className={`px-4 py-10 text-center ${className}`}>
      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{title}</p>
      {description ? (
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>
      ) : null}
      {action ? (
        <Link
          href={action.href}
          className="mt-4 inline-flex h-10 items-center rounded-lg bg-brand-500 px-4 text-theme-sm font-medium text-white shadow-theme-xs transition-colors hover:bg-brand-600"
        >
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}

export function emptyCopy(opts: {
  noun: string;
  filtered?: boolean;
  filteredHint?: string;
}): { title: string; description?: string } {
  if (opts.filtered) {
    return {
      title: `No ${opts.noun} match`,
      description: opts.filteredHint ?? "Try a different search or clear filters.",
    };
  }
  return {
    title: `No ${opts.noun} yet`,
    description: undefined,
  };
}
