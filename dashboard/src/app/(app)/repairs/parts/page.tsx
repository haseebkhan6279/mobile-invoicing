import { createRepairPart, deleteRepairPart, updateRepairPart } from "@/actions/repairs";
import { Notice } from "@/components/notice";
import { PageHeader } from "@/components/page-header";
import { ActionForm } from "@/components/ui/action-form";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import { getMe } from "@/lib/auth-guard";
import { apiClient } from "@/lib/api-client";
import { can } from "@/lib/permissions";

type Part = { id: string; name: string; costGbp: number; active: boolean; sortOrder: number };

// Repair parts and their standard rates. Picked on the repair finish form, where
// the price can still be changed for a single job.
export default async function RepairPartsPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const me = await getMe();
  const { ok, error } = await searchParams;
  const parts = await apiClient.get<Part[]>("/repairs/parts?all=1", me.apiToken);
  const canEdit = can(me.permissions, "repairs", "edit");

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Repair parts & rates"
        description="Parts offered when finishing a repair (battery, screen, …) and the standard cost of each."
      />
      <Notice ok={ok} error={error} />

      <Card>
        <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {parts.map((part) => (
            <div key={part.id} className="flex flex-wrap items-end gap-3 px-4 py-3">
              {canEdit ? (
                <>
                  <ActionForm
                    action={updateRepairPart}
                    className="grid flex-1 gap-3 sm:grid-cols-[1fr_120px_90px_auto_auto] sm:items-end"
                  >
                    <input type="hidden" name="id" value={part.id} />
                    <div>
                      <Label htmlFor={`name-${part.id}`}>Part</Label>
                      <Input id={`name-${part.id}`} name="name" defaultValue={part.name} required />
                    </div>
                    <div>
                      <Label htmlFor={`cost-${part.id}`}>Rate GBP</Label>
                      <Input
                        id={`cost-${part.id}`}
                        name="costGbp"
                        type="number"
                        step="0.01"
                        min="0"
                        defaultValue={part.costGbp}
                      />
                    </div>
                    <div>
                      <Label htmlFor={`sort-${part.id}`}>Order</Label>
                      <Input id={`sort-${part.id}`} name="sortOrder" type="number" defaultValue={part.sortOrder} />
                    </div>
                    <label className="flex items-center gap-2 pb-2 text-sm">
                      <input type="hidden" name="active" value="0" />
                      <input type="checkbox" name="active" value="1" defaultChecked={part.active} />
                      Active
                    </label>
                    <SubmitButton pendingText="Saving…">Save</SubmitButton>
                  </ActionForm>
                  <form action={deleteRepairPart} className="pb-2">
                    <input type="hidden" name="id" value={part.id} />
                    <button
                      type="submit"
                      className="text-xs font-medium text-slate-400 hover:text-red-600 dark:text-slate-500 dark:hover:text-red-400"
                    >
                      Remove
                    </button>
                  </form>
                </>
              ) : (
                <div className="flex w-full justify-between text-sm">
                  <span>{part.name}</span>
                  <span>£{part.costGbp.toFixed(2)}</span>
                </div>
              )}
            </div>
          ))}
          {!parts.length ? (
            <p className="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">No parts yet.</p>
          ) : null}
        </div>

        {canEdit ? (
          <ActionForm
            action={createRepairPart}
            className="mt-4 grid gap-3 sm:grid-cols-[1fr_120px_auto] sm:items-end"
          >
            <div>
              <Label htmlFor="new-name">New part</Label>
              <Input id="new-name" name="name" placeholder="e.g. Face ID module" required />
            </div>
            <div>
              <Label htmlFor="new-cost">Rate GBP</Label>
              <Input id="new-cost" name="costGbp" type="number" step="0.01" min="0" defaultValue="0" />
            </div>
            <SubmitButton pendingText="Adding…">Add part</SubmitButton>
          </ActionForm>
        ) : null}
      </Card>
    </div>
  );
}
