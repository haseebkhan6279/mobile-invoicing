"use client";

import { Suspense, useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, TriangleAlert, X } from "lucide-react";

type ToastTone = "ok" | "error";
type Toast = { id: string; tone: ToastTone; message: string };

let toasts: Toast[] = [];
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function pushToast(tone: ToastTone, message: string) {
  const trimmed = message.trim();
  if (!trimmed) return;
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  toasts = [...toasts, { id, tone, message: trimmed }];
  emit();
  window.setTimeout(() => dismissToast(id), 4500);
}

export function dismissToast(id: string) {
  toasts = toasts.filter((toast) => toast.id !== id);
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return toasts;
}

function useToasts() {
  return useSyncExternalStore(subscribe, getSnapshot, () => [] as Toast[]);
}

export function Toaster() {
  const items = useToasts();
  if (!items.length) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4 sm:items-end sm:pr-6"
      aria-live="polite"
    >
      {items.map((toast) => {
        const Icon = toast.tone === "error" ? TriangleAlert : CheckCircle2;
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border p-3 shadow-theme-lg ${
              toast.tone === "error"
                ? "border-red-200 bg-white text-red-700 dark:border-red-500/30 dark:bg-gray-900 dark:text-red-400"
                : "border-emerald-200 bg-white text-emerald-700 dark:border-emerald-500/30 dark:bg-gray-900 dark:text-emerald-400"
            }`}
            role="status"
          >
            <Icon className="mt-0.5 h-5 w-5 shrink-0" />
            <p className="flex-1 text-theme-sm">{toast.message}</p>
            <button
              type="button"
              aria-label="Dismiss"
              className="rounded-md p-1 text-current/60 hover:bg-black/5 hover:text-current dark:hover:bg-white/10"
              onClick={() => dismissToast(toast.id)}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

function FlashToasterInner() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    const ok = searchParams.get("ok");
    const error = searchParams.get("error");
    if (!ok && !error) return;

    const key = `${pathname}?${searchParams.toString()}`;
    if (handled.current === key) return;
    handled.current = key;

    if (ok) pushToast("ok", ok);
    if (error) pushToast("error", error);

    const next = new URLSearchParams(searchParams.toString());
    next.delete("ok");
    next.delete("error");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [pathname, router, searchParams]);

  return null;
}

export function FlashToaster() {
  return (
    <Suspense fallback={null}>
      <FlashToasterInner />
    </Suspense>
  );
}
