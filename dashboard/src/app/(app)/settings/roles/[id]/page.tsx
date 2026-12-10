import { deleteRole, updateRole } from "@/actions/roles";
import { Notice } from "@/components/notice";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { ConfirmSubmitButton } from "@/components/ui/confirm-submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import { apiClient } from "@/lib/api-client";
import { requirePermission } from "@/lib/auth-guard";
import { can } from "@/lib/permissions";
import { PermissionMatrix } from "@/components/permission-matrix";
import type { Role } from "@/lib/roles";

export default async function EditRolePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const me = await requirePermission("users");
  const { id } = await params;
  const { ok, error } = await searchParams;
  const role = await apiClient.get<Role>(`/roles/${id}`, me.apiToken);
  const canEdit = can(me.permissions, "users", "edit");
  const matrixLocked = role.isAdmin || !canEdit;

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title={role.name}
        description={`${role.userCount} user${role.userCount === 1 ? "" : "s"} with this role`}
      />
      <Notice ok={ok} error={error} />

      <form action={updateRole} className="space-y-6">
        <input type="hidden" name="id" value={role.id} />
        <input type="hidden" name="isAdmin" value={String(role.isAdmin)} />

        <Card>
          <fieldset disabled={!canEdit} className="grid gap-3 sm:grid-cols-[1fr_2fr]">
            <div>
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" defaultValue={role.name} required />
            </div>
            <div>
              <Label htmlFor="description">Description</Label>
              <Input id="description" name="description" defaultValue={role.description ?? ""} />
            </div>
          </fieldset>
        </Card>

        <Card>
          <h2 className="mb-1 font-medium">Module permissions</h2>
          <p className="mb-4 text-theme-xs text-gray-500 dark:text-gray-400">
            {role.isAdmin
              ? "Admin roles always have full access to every module."
              : "Create, edit or delete also grants view. Unticked modules are hidden from this role."}
          </p>
          <PermissionMatrix value={role.permissions} disabled={matrixLocked} />
        </Card>

        {canEdit ? <SubmitButton pendingText="Saving…">Save role</SubmitButton> : null}
      </form>

      {can(me.permissions, "users", "delete") && !role.isAdmin ? (
        <form action={deleteRole}>
          <input type="hidden" name="id" value={role.id} />
          <ConfirmSubmitButton
            variant="danger"
            pendingText="Deleting…"
            confirmMessage="Roles still assigned to users can't be deleted."
          >
            Delete role
          </ConfirmSubmitButton>
        </form>
      ) : null}
    </div>
  );
}
