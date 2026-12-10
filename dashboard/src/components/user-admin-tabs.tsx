import Link from "next/link";
import { cn } from "@/lib/utils";

export function UserAdminTabs({ active }: { active: "users" | "roles" }) {
  const tab = (key: "users" | "roles", label: string) => (
    <Link
      href={`/settings/${key}`}
      className={cn(
        "rounded-lg px-3 py-2 text-theme-sm font-medium",
        active === key
          ? "bg-brand-50 text-brand-500 dark:bg-brand-500/[0.12] dark:text-brand-400"
          : "text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/[0.03]",
      )}
    >
      {label}
    </Link>
  );
  return (
    <div className="mb-6 flex gap-2">
      {tab("users", "Users")}
      {tab("roles", "Roles & permissions")}
    </div>
  );
}
