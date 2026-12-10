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
import { Columns3 } from "lucide-react";
import { cn } from "@/lib/utils";

export type ColumnOption = {
  id: string;
  label: string;
  /** Always shown; cannot be toggled off */
  locked?: boolean;
  defaultHidden?: boolean;
};

type ColumnVisibilityContextValue = {
  isVisible: (id: string) => boolean;
  toggle: (id: string) => void;
  columns: ColumnOption[];
  reset: () => void;
};

const ColumnVisibilityContext = createContext<ColumnVisibilityContextValue | null>(null);

function useColumnVisibility() {
  const ctx = useContext(ColumnVisibilityContext);
  if (!ctx) {
    throw new Error("Column visibility components require ColumnVisibilityProvider");
  }
  return ctx;
}

function defaultHiddenSet(columns: ColumnOption[]) {
  return new Set(columns.filter((column) => column.defaultHidden && !column.locked).map((c) => c.id));
}

function loadHidden(storageKey: string, columns: ColumnOption[]) {
  if (typeof window === "undefined") return defaultHiddenSet(columns);
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return defaultHiddenSet(columns);
    const parsed = JSON.parse(raw) as string[];
    if (!Array.isArray(parsed)) return defaultHiddenSet(columns);
    const allowed = new Set(columns.filter((c) => !c.locked).map((c) => c.id));
    return new Set(parsed.filter((id) => allowed.has(id)));
  } catch {
    return defaultHiddenSet(columns);
  }
}

export function ColumnVisibilityProvider({
  storageKey,
  columns,
  children,
}: {
  storageKey: string;
  columns: ColumnOption[];
  children: ReactNode;
}) {
  const [hidden, setHidden] = useState<Set<string>>(() => defaultHiddenSet(columns));
  const [ready, setReady] = useState(false);

  const signature = columns
    .map((column) => `${column.id}:${column.locked ? 1 : 0}:${column.defaultHidden ? 1 : 0}`)
    .join("|");

  useEffect(() => {
    setHidden(loadHidden(storageKey, columns));
    setReady(true);
  }, [storageKey, signature, columns]);

  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem(storageKey, JSON.stringify([...hidden]));
  }, [hidden, ready, storageKey]);

  const isVisible = useCallback(
    (id: string) => {
      const column = columns.find((item) => item.id === id);
      if (column?.locked) return true;
      return !hidden.has(id);
    },
    [columns, hidden],
  );

  const toggle = useCallback(
    (id: string) => {
      const column = columns.find((item) => item.id === id);
      if (!column || column.locked) return;
      setHidden((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
    },
    [columns],
  );

  const reset = useCallback(() => setHidden(defaultHiddenSet(columns)), [columns]);

  const value = useMemo(
    () => ({ isVisible, toggle, columns, reset }),
    [isVisible, toggle, columns, reset],
  );

  return (
    <ColumnVisibilityContext.Provider value={value}>{children}</ColumnVisibilityContext.Provider>
  );
}

export function ColumnMenu({ className }: { className?: string }) {
  const { columns, isVisible, toggle, reset } = useColumnVisibility();
  const [open, setOpen] = useState(false);

  return (
    <div className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-10 items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 text-theme-sm font-medium text-gray-700 shadow-theme-xs transition-colors hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-white/[0.03]"
        aria-expanded={open}
        aria-haspopup="true"
      >
        <Columns3 className="h-4 w-4" />
        Columns
      </button>
      {open ? (
        <>
          <button
            type="button"
            className="fixed inset-0 z-20 cursor-default"
            aria-label="Close columns menu"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 z-30 mt-2 w-56 rounded-xl border border-gray-200 bg-white p-2 shadow-theme-lg dark:border-gray-800 dark:bg-gray-900">
            <p className="px-2 py-1.5 text-theme-xs font-medium uppercase tracking-wide text-gray-400">
              Show columns
            </p>
            <ul className="max-h-64 space-y-0.5 overflow-y-auto">
              {columns.map((column) => (
                <li key={column.id}>
                  <label
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-theme-sm text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-white/[0.03]",
                      column.locked && "cursor-default opacity-70",
                    )}
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500/30 dark:border-gray-600"
                      checked={isVisible(column.id)}
                      disabled={column.locked}
                      onChange={() => toggle(column.id)}
                    />
                    {column.label}
                    {column.locked ? (
                      <span className="ml-auto text-theme-xs text-gray-400">Required</span>
                    ) : null}
                  </label>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => {
                reset();
                setOpen(false);
              }}
              className="mt-1 w-full rounded-lg px-2 py-1.5 text-left text-theme-sm text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-500/10"
            >
              Reset to default
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

export function Visible({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  const { isVisible } = useColumnVisibility();
  if (!isVisible(id)) return null;
  return children;
}
