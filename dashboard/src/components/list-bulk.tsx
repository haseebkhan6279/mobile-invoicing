"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

type BulkContextValue = {
  selected: Set<string>;
  pageIds: string[];
  toggle: (id: string) => void;
  toggleAll: () => void;
  clear: () => void;
  allSelected: boolean;
  someSelected: boolean;
};

const BulkContext = createContext<BulkContextValue | null>(null);

function useBulk() {
  const ctx = useContext(BulkContext);
  if (!ctx) throw new Error("Bulk components must be used inside ListBulkProvider");
  return ctx;
}

export function ListBulkProvider({
  ids,
  children,
}: {
  ids: string[];
  children: ReactNode;
}) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const pageKey = ids.join(",");

  useEffect(() => {
    setSelected(new Set());
  }, [pageKey]);

  const toggle = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleAll = useCallback(() => {
    setSelected((prev) => {
      const allOnPage = ids.length > 0 && ids.every((id) => prev.has(id));
      if (allOnPage) {
        const next = new Set(prev);
        for (const id of ids) next.delete(id);
        return next;
      }
      const next = new Set(prev);
      for (const id of ids) next.add(id);
      return next;
    });
  }, [ids]);

  const clear = useCallback(() => setSelected(new Set()), []);

  const allSelected = ids.length > 0 && ids.every((id) => selected.has(id));
  const someSelected = ids.some((id) => selected.has(id));

  const value = useMemo(
    () => ({
      selected,
      pageIds: ids,
      toggle,
      toggleAll,
      clear,
      allSelected,
      someSelected,
    }),
    [selected, ids, toggle, toggleAll, clear, allSelected, someSelected],
  );

  return <BulkContext.Provider value={value}>{children}</BulkContext.Provider>;
}

const checkboxClass =
  "h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500/30 dark:border-gray-600 dark:bg-gray-900";

export function BulkSelectAll({ className }: { className?: string }) {
  const { allSelected, someSelected, toggleAll, pageIds } = useBulk();
  return (
    <input
      type="checkbox"
      className={cn(checkboxClass, className)}
      checked={allSelected}
      ref={(el) => {
        if (el) el.indeterminate = someSelected && !allSelected;
      }}
      onChange={toggleAll}
      disabled={!pageIds.length}
      aria-label="Select all on this page"
      onClick={(event) => event.stopPropagation()}
    />
  );
}

export function BulkCheckbox({ id, className }: { id: string; className?: string }) {
  const { selected, toggle } = useBulk();
  return (
    <input
      type="checkbox"
      className={cn(checkboxClass, className)}
      checked={selected.has(id)}
      onChange={() => toggle(id)}
      aria-label="Select row"
      onClick={(event) => event.stopPropagation()}
    />
  );
}

export function BulkActionBar({
  children,
  noun = "item",
}: {
  children: ReactNode;
  noun?: string;
}) {
  const { selected, clear } = useBulk();
  const count = selected.size;
  if (!count) return null;

  const label = count === 1 ? noun : `${noun}s`;

  return (
    <div className="sticky bottom-20 z-20 mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-brand-200 bg-brand-50/95 p-3 shadow-theme-md backdrop-blur lg:bottom-4 dark:border-brand-800 dark:bg-gray-900/95">
      <p className="text-theme-sm font-medium text-brand-700 dark:text-brand-400">
        {count} {label} selected
      </p>
      <button
        type="button"
        onClick={clear}
        className="text-theme-sm text-gray-500 underline-offset-2 hover:underline dark:text-gray-400"
      >
        Clear
      </button>
      <div className="flex flex-wrap items-center gap-2 sm:ml-auto">{children}</div>
    </div>
  );
}

/** Renders one hidden `ids` input per selected row inside a bulk action form. */
export function BulkSelectedInputs() {
  const { selected } = useBulk();
  return (
    <>
      {[...selected].map((id) => (
        <input key={id} type="hidden" name="ids" value={id} />
      ))}
    </>
  );
}
