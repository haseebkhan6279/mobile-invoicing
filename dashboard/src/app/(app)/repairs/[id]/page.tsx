import Link from "next/link";
import { notFound } from "next/navigation";
import { addRepairItems, deleteRepair, removeRepairItem, updateRepair } from "@/actions/repairs";
import { Notice } from "@/components/notice";
import { PageHeader } from "@/components/page-header";
import { RepairCompleteForm, type RepairItemRow, type RepairPart } from "@/components/repair-complete-form";
import { ActionForm } from "@/components/ui/action-form";
import { Card } from "@/components/ui/card";
import { ConfirmSubmitButton } from "@/components/ui/confirm-submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import { Textarea } from "@/components/ui/textarea";
import { getMe } from "@/lib/auth-guard";
import { apiClient, ApiError } from "@/lib/api-client";
import { getLookups } from "@/lib/lookups";
import { formatGbp } from "@/lib/money";
import { can } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";

type RepairDetail = {
  id: string;
  repairNumber: string;
  repairer: string | null;
  notes: string | null;
  createdAt: string;
  items: RepairItemRow[];
};

export default async function RepairDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const me = await getMe();
  const { id } = await params;
  const { ok, error } = await searchParams;
  let repair: RepairDetail;
  try {
    repair = await apiClient.get<RepairDetail>(`/repairs/${id}`, me.apiToken);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
  const [lookups, parts] = await Promise.all([
    getLookups(me.apiToken),
    // An API without the parts list yet still shows the page.
    apiClient.get<RepairPart[]>("/repairs/parts", me.apiToken).catch(() => [] as RepairPart[]),
  ]);
  const canEdit = can(me.permissions, "repairs", "edit");
  const canDelete = can(me.permissions, "repairs", "delete");

  const open = repair.items.filter((i) => i.status === "IN_REPAIR");
  const totalCost = repair.items.reduce((sum, i) => sum + i.costGbp, 0);
  const count = (s: string) => repair.items.filter((i) => i.status === s).length;
  // Parts fitted across the job, totalled by name (e.g. Battery ×5).
  const partTotals = new Map<string, number>();
  for (const p of repair.items.flatMap((i) => i.parts ?? [])) {
    partTotals.set(p.name, (partTotals.get(p.name) ?? 0) + p.quantity);
  }
  const partsFitted =
    [...partTotals].map(([name, qty]) => (qty > 1 ? `${name} ×${qty}` : name)).join(", ") || "—";

  return (
    <div className="space-y-6">
      <PageHeader
        title={repair.repairNumber}
        description={`${repair.repairer || "No repairer set"} · booked in ${formatDate(repair.createdAt)}`}
      />
      <Notice ok={ok} error={error} />
      <div className="no-print">
        <Link
          href={`/repairs/${repair.id}/print`}
          className="inline-flex h-11 items-center rounded-lg border border-gray-300 bg-white px-4 text-theme-sm font-medium text-gray-700 shadow-theme-xs transition-colors hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-white/[0.03]"
        >
          Print repair sheet
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          ["Units", repair.items.length],
          ["Open", open.length],
          ["Repaired / unrepairable", `${count("REPAIRED")} / ${count("UNREPAIRABLE")}`],
          ["Repair cost", formatGbp(totalCost)],
          ["Parts fitted", partsFitted],
        ].map(([label, value]) => (
          <Card key={label}>
            <div className="text-xs text-slate-500 dark:text-slate-400">{label}</div>
            <div className="mt-1 font-medium">{value}</div>
          </Card>
        ))}
      </div>

      <Card>
        <h2 className="mb-4 font-medium">Units</h2>
        <RepairCompleteForm
          repairId={repair.id}
          items={repair.items}
          grades={lookups.grades}
          parts={parts}
          canEdit={canEdit}
        />
        {/* Targets of each row's Remove button (forms can't nest in the bulk form). */}
        {open.map((item) => (
          <form key={item.id} id={`remove-${item.id}`} action={removeRepairItem} hidden>
            <input type="hidden" name="id" value={repair.id} />
            <input type="hidden" name="itemId" value={item.id} />
          </form>
        ))}
      </Card>

      {canEdit ? (
        <Card>
          <h2 className="mb-1 font-medium">Add more units</h2>
          <ActionForm action={addRepairItems} className="space-y-4">
            <input type="hidden" name="id" value={repair.id} />
            <div>
              <Label htmlFor="add-imeis">IMEIs</Label>
              <Textarea
                id="add-imeis"
                name="imeis"
                rows={4}
                className="font-mono"
                required
                placeholder="Scan or paste IMEIs"
              />
            </div>
            <div>
              <Label htmlFor="add-fault">Fault</Label>
              <Input id="add-fault" name="fault" />
            </div>
            <SubmitButton pendingText="Adding…">Add units</SubmitButton>
          </ActionForm>
        </Card>
      ) : null}

      {canEdit ? (
        <Card>
          <h2 className="mb-4 font-medium">Details</h2>
          <form action={updateRepair} className="space-y-4">
            <input type="hidden" name="id" value={repair.id} />
            <div>
              <Label htmlFor="repairer">Repairer / technician</Label>
              <Input id="repairer" name="repairer" defaultValue={repair.repairer ?? ""} />
            </div>
            <div>
              <Label htmlFor="notes">Notes</Label>
              <Textarea id="notes" name="notes" defaultValue={repair.notes ?? ""} />
            </div>
            <SubmitButton pendingText="Saving…">Save</SubmitButton>
          </form>
        </Card>
      ) : repair.notes ? (
        <Card>
          <h2 className="mb-1 font-medium">Notes</h2>
          <p className="whitespace-pre-wrap text-sm">{repair.notes}</p>
        </Card>
      ) : null}

      {canDelete && open.length === repair.items.length ? (
        <Card className="border-red-100 dark:border-red-900/40">
          <h2 className="mb-1 font-medium text-red-700 dark:text-red-400">Delete repair</h2>
          <p className="mb-4 text-sm text-slate-500 dark:text-slate-400">
            Nothing on this repair is finished yet. Deleting it puts every unit back to the status it
            had before booking in.
          </p>
          <form action={deleteRepair}>
            <input type="hidden" name="id" value={repair.id} />
            <ConfirmSubmitButton
              variant="danger"
              pendingText="Deleting…"
              confirmTitle={`Delete repair ${repair.repairNumber}?`}
              confirmMessage="This cannot be undone."
            >
              Delete repair
            </ConfirmSubmitButton>
          </form>
        </Card>
      ) : null}
    </div>
  );
}
