import { deleteUser, updateUser } from "@/actions/users";
import { Notice } from "@/components/notice";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { ConfirmSubmitButton } from "@/components/ui/confirm-submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/ui/submit-button";
import { apiClient } from "@/lib/api-client";
import { requirePermission } from "@/lib/auth-guard";
import { can } from "@/lib/permissions";
import type { Role, UserRow } from "@/lib/roles";

export default async function EditUserPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const me = await requirePermission("users");
  const { id } = await params;
  const { ok, error } = await searchParams;
  const [user, roles] = await Promise.all([
    apiClient.get<UserRow>(`/users/${id}`, me.apiToken),
    apiClient.get<Role[]>("/roles", me.apiToken),
  ]);
  const isSelf = user.id === me.id;
  const canEdit = can(me.permissions, "users", "edit");

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title={user.name} description={user.email} />
      <Notice ok={ok} error={error} />

      <Card>
        <form action={updateUser} className="grid gap-4">
          <input type="hidden" name="id" value={user.id} />
          <fieldset disabled={!canEdit} className="grid gap-4">
            <div>
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" defaultValue={user.name} required />
            </div>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" defaultValue={user.email} required />
            </div>
            <div>
              <Label htmlFor="roleId">Role</Label>
              {/* A disabled select isn't submitted, so your own role is simply left unchanged. */}
              <Select id="roleId" name="roleId" defaultValue={user.role?.id ?? ""} disabled={isSelf}>
                <option value="">No role (no access)</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
              {isSelf ? (
                <p className="mt-1 text-theme-xs text-gray-500">You can&apos;t change your own role.</p>
              ) : null}
            </div>
            <div>
              <Label htmlFor="password">New password</Label>
              <Input id="password" name="password" type="password" minLength={8} placeholder="Leave blank to keep" />
            </div>
          </fieldset>
          {canEdit ? (
            <div>
              <SubmitButton pendingText="Saving…">Save</SubmitButton>
            </div>
          ) : null}
        </form>
      </Card>

      {can(me.permissions, "users", "delete") && !isSelf ? (
        <form action={deleteUser}>
          <input type="hidden" name="id" value={user.id} />
          <ConfirmSubmitButton
            variant="danger"
            pendingText="Deleting…"
            confirmMessage={`${user.name} will no longer be able to sign in.`}
          >
            Delete user
          </ConfirmSubmitButton>
        </form>
      ) : null}
    </div>
  );
}
