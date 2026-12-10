import Link from "next/link";
import { createRole } from "@/actions/roles";
import { Notice } from "@/components/notice";
import { PageHeader } from "@/components/page-header";
import { UserAdminTabs } from "@/components/user-admin-tabs";
import { PermissionMatrix } from "@/components/permission-matrix";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import { apiClient } from "@/lib/api-client";
import { requirePermission } from "@/lib/auth-guard";
import { can, PERMISSION_MODULES } from "@/lib/permissions";
import type { Role } from "@/lib/roles";

export default async function RolesPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const me = await requirePermission("users");
  const { ok, error } = await searchParams;
  const roles = await apiClient.get<Role[]>("/roles", me.apiToken);

  return (
    <div className="max-w-4xl">
      <PageHeader title="Users & roles" description="Who can sign in, and what each role can do." />
      <UserAdminTabs active="roles" />
      <Notice ok={ok} error={error} />

      <Card>
        <div className="divide-y divide-gray-100 rounded-lg border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
          {roles.map((r) => {
            const modules = PERMISSION_MODULES.filter((m) => r.permissions[m.key]?.view);
            return (
              <Link
                key={r.id}
                href={`/settings/roles/${r.id}`}
                className="block px-4 py-3 hover:bg-gray-50 dark:hover:bg-white/[0.03]"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium text-gray-800 dark:text-white/90">{r.name}</span>
                  <span className="text-theme-xs text-gray-500">
                    {r.userCount} user{r.userCount === 1 ? "" : "s"}
                  </span>
                </div>
                {r.description ? (
                  <p className="mt-0.5 text-theme-xs text-gray-500 dark:text-gray-400">{r.description}</p>
                ) : null}
                <div className="mt-2 flex flex-wrap gap-1">
                  {r.isAdmin ? (
                    <Badge tone="violet">Full access</Badge>
                  ) : modules.length ? (
                    modules.map((m) => <Badge key={m.key}>{m.label}</Badge>)
                  ) : (
                    <Badge tone="amber">No modules</Badge>
                  )}
                </div>
              </Link>
            );
          })}
        </div>

        {can(me.permissions, "users", "create") ? (
          <form action={createRole} className="mt-6 space-y-4">
            <h2 className="font-medium">Add role</h2>
            <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
            <div>
              <Label htmlFor="name">Role name</Label>
              <Input id="name" name="name" placeholder="Sales" required />
            </div>
            <div>
              <Label htmlFor="description">Description</Label>
              <Input id="description" name="description" placeholder="Creates invoices, views stock" />
            </div>
</div>
            <div>
              <p className="mb-1 text-theme-sm font-medium text-gray-700 dark:text-gray-300">Permissions</p>
              <p className="mb-2 text-theme-xs text-gray-500 dark:text-gray-400">
                Tick what this role can do in each module. Create, edit or delete also grants view.
              </p>
              <PermissionMatrix />
            </div>
            <SubmitButton pendingText="Adding…">Add role</SubmitButton>
          </form>
        ) : null}
      </Card>
    </div>
  );
}
