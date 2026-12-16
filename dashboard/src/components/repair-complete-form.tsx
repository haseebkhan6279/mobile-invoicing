"use client";

import Link from "next/link";
import { useState } from "react";
import { completeRepairItems } from "@/actions/repairs";
import { StatusBadge } from "@/components/status-badge";
import { ActionForm } from "@/components/ui/action-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/ui/submit-button";
import { formatGbp } from "@/lib/money";

export type RepairItemRow = {
  id: string;
  status: string;
  fault: string | null;
  costGbp: number;
  gradeBefore: string;
  gradeAfter: string | null;
  stockUnit: { id: string; imei: string | null; productName: string; color: string; costGbp: number };
};

// Ticked open units get one outcome, one per-unit cost and (optionally) a new grade.
export function RepairCompleteForm({
  repairId,
  items,
  grades,
  canEdit,
}: {
  repairId: string;
  items: RepairItemRow[];
  grades: { code: string; label: string }[];
  canEdit: boolean;
}) {
  const openIds = items.filter((i) => i.status === "IN_REPAIR").map((i) => i.id);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [outcome, setOutcome] = useState("REPAIRED");
  const allTicked = openIds.length > 0 && openIds.every((id) => selected.has(id));

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <ActionForm action={completeRepairItems} className="space-y-4">
      <input type="hidden" name="id" value={repairId} />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase text-slate-500 dark:text-slate-400">
            <tr className="border-b border-slate-200 dark:border-slate-800">
              <th className="w-8 py-2">
                {canEdit && openIds.length ? (
                  <input
                    type="checkbox"
                    aria-label="Select all open units"
                    checked={allTicked}
                    onChange={() => setSelected(allTicked ? new Set() : new Set(openIds))}
                  />
                ) : null}
              </th>
              <th className="py-2">IMEI</th>
              <th className="py-2">Product</th>
              <th className="py-2">Fault</th>
              <th className="py-2">Grade</th>
              <th className="py-2">Repair cost</th>
              <th className="py-2">Status</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const open = item.status === "IN_REPAIR";
              return (
                <tr key={item.id} className="border-b border-slate-100 dark:border-slate-800">
                  <td className="py-2">
                    {canEdit && open ? (
                      <input
                        type="checkbox"
                        name="itemIds"
                        value={item.id}
                        checked={selected.has(item.id)}
                        onChange={() => toggle(item.id)}
                        aria-label={`Select ${item.stockUnit.imei ?? item.stockUnit.productName}`}
                      />
                    ) : null}
                  </td>
                  <td className="py-2 font-mono text-xs">
                    <Link className="text-brand-500 hover:underline" href={`/stock/${item.stockUnit.id}`}>
                      {item.stockUnit.imei ?? "No IMEI"}
                    </Link>
                  </td>
                  <td className="py-2">
                    {item.stockUnit.productName} · {item.stockUnit.color}
                  </td>
                  <td className="py-2">{item.fault || "—"}</td>
                  <td className="py-2">
                    {item.gradeAfter && item.gradeAfter !== item.gradeBefore
                      ? `${item.gradeBefore} → ${item.gradeAfter}`
                      : item.gradeBefore}
                  </td>
                  <td className="py-2">{open ? "—" : formatGbp(item.costGbp)}</td>
                  <td className="py-2">
                    <StatusBadge status={item.status} />
                  </td>
                  <td className="py-2 text-right">
                    {canEdit && open ? (
                      <button
                        type="submit"
                        form={`remove-${item.id}`}
                        className="text-xs text-red-600 hover:underline dark:text-red-400"
                      >
                        Remove
                      </button>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {canEdit && openIds.length ? (
        <div className="rounded-lg bg-slate-50 p-4 dark:bg-slate-800/50">
          <p className="mb-3 text-sm font-medium">
            Finish {selected.size} ticked unit{selected.size === 1 ? "" : "s"}
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="outcome">Outcome</Label>
              <Select id="outcome" name="outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)}>
                <option value="REPAIRED">Repaired → back in stock</option>
                <option value="UNREPAIRABLE">Unrepairable → faulty</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="costGbpEach">Cost per unit GBP</Label>
              <Input id="costGbpEach" name="costGbpEach" type="number" step="0.01" min="0" defaultValue="0" />
            </div>
            {outcome === "REPAIRED" ? (
              <div>
                <Label htmlFor="gradeAfter">New grade</Label>
                <Select id="gradeAfter" name="gradeAfter" defaultValue="">
                  <option value="">Keep current grade</option>
                  {grades.map((g) => (
                    <option key={g.code} value={g.code}>
                      {g.label}
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            The cost is added to each unit&apos;s cost price.
          </p>
          <div className="mt-3">
            <SubmitButton pendingText="Saving…">
              Finish selected
            </SubmitButton>
          </div>
        </div>
      ) : null}
    </ActionForm>
  );
}
