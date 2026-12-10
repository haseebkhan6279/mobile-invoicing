import Link from "next/link";
import { createUser } from "@/actions/users";
import { Notice } from "@/components/notice";
import { PageHeader } from "@/components/page-header";
import { UserAdminTabs } from "@/components/user-admin-tabs";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/ui/submit-button";
import { apiClient } from "@/lib/api-client";
import { requirePermission } from "@/lib/auth-guard";
import { can } from "@/lib/permissions";
import type { Role, UserRow } from "@/lib/roles";

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const me = await requirePermission("users");
  const { ok, error } = await searchParams;
  const [users, roles] = await Promise.all([
    apiClient.get<UserRow[]>("/users", me.apiToken),
    apiClient.get<Role[]>("/roles", me.apiToken),
  ]);

  return (
    <div className="max-w-4xl">
      <PageHeader title="Users & roles" description="Who can sign in, and what each role can do." />
      <UserAdminTabs active="users" />
      <Notice ok={ok} error={error} />

      <Card>
        <div className="divide-y divide-gray-100 rounded-lg border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
          {users.map((u) => (
            <Link
              key={u.id}
              href={`/settings/users/${u.id}`}
              className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-white/[0.03]"
            >
              <div className="min-w-0">
                <div className="truncate font-medium text-gray-800 dark:text-white/90">
                  {u.name}
                  {u.id === me.id ? <span className="ml-2 text-theme-xs text-gray-400">(you)</span> : null}
                </div>
                <div className="truncate text-theme-xs text-gray-500 dark:text-gray-400">{u.email}</div>
              </div>
              {u.role ? (
                <Badge tone={u.role.isAdmin ? "violet" : "blue"}>{u.role.name}</Badge>
              ) : (
                <Badge tone="amber">No role</Badge>
              )}
            </Link>
          ))}
        </div>

        {can(me.permissions, "users", "create") ? (
          <form action={createUser} className="mt-6 grid gap-3 sm:grid-cols-2">
            <h2 className="font-medium sm:col-span-2">Add user</h2>
            <div>
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" required />
            </div>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" required />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input id="password" name="password" type="password" minLength={8} required />
            </div>
            <div>
              <Label htmlFor="roleId">Role</Label>
              <Select id="roleId" name="roleId" defaultValue="">
                <option value="">No role (no access)</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="sm:col-span-2">
              <SubmitButton pendingText="Adding…">Add user</SubmitButton>
            </div>
          </form>
        ) : null}
      </Card>
    </div>
  );
}
