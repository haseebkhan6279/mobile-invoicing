import { createRepair } from "@/actions/repairs";
import { PageHeader } from "@/components/page-header";
import { ActionForm } from "@/components/ui/action-form";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/submit-button";
import { Textarea } from "@/components/ui/textarea";
import { requireUser } from "@/lib/auth-guard";
import { apiClient } from "@/lib/api-client";

type Unit = { id: string; imei: string | null; productName: string; status: string };

export default async function NewRepairPage({
  searchParams,
}: {
  searchParams: Promise<{ unit?: string }>;
}) {
  const { apiToken } = await requireUser();
  const { unit: unitId } = await searchParams;
  // "Send to repair" from a stock unit page pre-fills that unit.
  const unit = unitId ? await apiClient.get<Unit>(`/stock/${unitId}`, apiToken).catch(() => null) : null;

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="Book in repair"
        description="Units move to In repair and can't be sold until they're finished."
      />
      <Card>
        <ActionForm action={createRepair} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="repairer">Repairer / technician</Label>
              <Input id="repairer" name="repairer" placeholder="In-house, or repair shop name" />
            </div>
            <div>
              <Label htmlFor="fault">Fault</Label>
              <Input id="fault" name="fault" placeholder="e.g. Screen, battery, Face ID" />
            </div>
          </div>
          {unit && !unit.imei ? (
            <p className="text-sm">
              <input type="hidden" name="stockUnitIds" value={unit.id} />
              Including <strong>{unit.productName}</strong> (no IMEI).
            </p>
          ) : null}
          <div>
            <Label htmlFor="imeis">IMEIs</Label>
            <Textarea
              id="imeis"
              name="imeis"
              rows={8}
              className="font-mono"
              defaultValue={unit?.imei ?? ""}
              placeholder="Scan or paste IMEIs — one per line, or separated by commas/spaces"
              required={!unit || Boolean(unit.imei)}
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Units must be In stock, Faulty or RMA. The same fault applies to every unit; you can
              change outcomes one by one later.
            </p>
          </div>
          <div>
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" name="notes" rows={2} />
          </div>
          <SubmitButton pendingText="Booking in…">Book in</SubmitButton>
        </ActionForm>
      </Card>
    </div>
  );
}
