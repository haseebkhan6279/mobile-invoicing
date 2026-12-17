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

export type RepairItemPartRow = { id: string; name: string; costGbp: number; quantity: number };

export type RepairItemRow = {
  id: string;
  status: string;
  fault: string | null;
  costGbp: number;
  labourGbp?: number;
  parts?: RepairItemPartRow[];
  gradeBefore: string;
  gradeAfter: string | null;
  stockUnit: { id: string; imei: string | null; productName: string; color: string; costGbp: number };
};

export type RepairPart = { id: string; name: string; costGbp: number };

// A part line in the finish form: from the price list (partId) or typed in.
type PartLine = { key: string; partId: string | null; name: string; cost: string; qty: string; on: boolean };

function partsSummary(item: RepairItemRow) {
  const parts = item.parts ?? [];
  if (!parts.length) return null;
  return parts.map((p) => (p.quantity > 1 ? `${p.name} ×${p.quantity}` : p.name)).join(", ");
}

// Bulk finish: tick the units that got the same fix, tick the parts fitted to each
// (price from the parts list, editable for this job), add labour, and the cost per
// unit is worked out and added to every ticked unit's cost price.
export function RepairCompleteForm({
  repairId,
  items,
  grades,
  parts,
  canEdit,
}: {
  repairId: string;
  items: RepairItemRow[];
  grades: { code: string; label: string }[];
  parts: RepairPart[];
  canEdit: boolean;
}) {
  const openIds = items.filter((i) => i.status === "IN_REPAIR").map((i) => i.id);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [outcome, setOutcome] = useState("REPAIRED");
  const [labour, setLabour] = useState("0");
  const [lines, setLines] = useState<PartLine[]>(() =>
    parts.map((p) => ({ key: p.id, partId: p.id, name: p.name, cost: String(p.costGbp), qty: "1", on: false })),
  );
  const allTicked = openIds.length > 0 && openIds.every((id) => selected.has(id));

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const setLine = (key: string, patch: Partial<PartLine>) =>
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const addCustom = () =>
    setLines((prev) => [
      ...prev,
      { key: `custom-${Date.now()}`, partId: null, name: "", cost: "0", qty: "1", on: true },
    ]);
  const removeLine = (key: string) => setLines((prev) => prev.filter((l) => l.key !== key));

  const usedParts = outcome === "REPAIRED" ? lines.filter((l) => l.on && l.name.trim()) : [];
  const partsTotal = usedParts.reduce(
    (sum, l) => sum + (Number(l.cost) || 0) * Math.max(1, Math.floor(Number(l.qty) || 1)),
    0,
  );
  const perUnit = partsTotal + (Number(labour) || 0);
  const partsJson = JSON.stringify(
    usedParts.map((l) => ({
      partId: l.partId,
      name: l.name.trim(),
      costGbp: Number(l.cost) || 0,
      quantity: Math.max(1, Math.floor(Number(l.qty) || 1)),
    })),
  );

  return (
    <ActionForm action={completeRepairItems} className="space-y-4">
      <input type="hidden" name="id" value={repairId} />
      <input type="hidden" name="parts" value={partsJson} />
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
              <th className="py-2">Parts fitted</th>
              <th className="py-2">Grade</th>
              <th className="py-2">Repair cost</th>
              <th className="py-2">Status</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const open = item.status === "IN_REPAIR";
              const summary = partsSummary(item);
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
                    {summary ? (
                      <span>
                        {summary}
                        {item.labourGbp ? (
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            {" "}
                            + labour {formatGbp(item.labourGbp)}
                          </span>
                        ) : null}
                      </span>
                    ) : open ? (
                      "—"
                    ) : item.labourGbp ? (
                      `Labour ${formatGbp(item.labourGbp)}`
                    ) : (
                      "—"
                    )}
                  </td>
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
        <div className="space-y-4 rounded-lg bg-slate-50 p-4 dark:bg-slate-800/50">
          <div>
            <p className="text-sm font-medium">
              Finish {selected.size} ticked unit{selected.size === 1 ? "" : "s"}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tick the units that got the same fix, then pick the parts used. Units needing a different fix
              can be finished in another pass.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="outcome">Outcome</Label>
              <Select id="outcome" name="outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)}>
                <option value="REPAIRED">Repaired → back in stock</option>
                <option value="UNREPAIRABLE">Unrepairable → faulty</option>
              </Select>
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

          {outcome === "REPAIRED" ? (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <Label>Parts changed (per unit)</Label>
                <Link href="/repairs/parts" className="text-xs text-brand-500 hover:underline">
                  Edit parts &amp; rates
                </Link>
              </div>
              <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white dark:divide-slate-700 dark:border-slate-700 dark:bg-slate-900">
                {lines.map((line) => (
                  <div
                    key={line.key}
                    className="grid grid-cols-[auto_1fr_90px_110px_auto] items-center gap-3 px-3 py-2"
                  >
                    <input
                      type="checkbox"
                      checked={line.on}
                      onChange={() => setLine(line.key, { on: !line.on })}
                      aria-label={`Use ${line.name || "part"}`}
                    />
                    {line.partId ? (
                      <span className={line.on ? "text-sm font-medium" : "text-sm text-slate-500"}>
                        {line.name}
                      </span>
                    ) : (
                      <Input
                        value={line.name}
                        placeholder="Part name"
                        onChange={(e) => setLine(line.key, { name: e.target.value })}
                      />
                    )}
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-slate-500">Qty</span>
                      <Input
                        type="number"
                        min="1"
                        step="1"
                        value={line.qty}
                        disabled={!line.on}
                        onChange={(e) => setLine(line.key, { qty: e.target.value })}
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-xs text-slate-500">£</span>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.cost}
                        disabled={!line.on}
                        onChange={(e) => setLine(line.key, { cost: e.target.value })}
                        aria-label={`${line.name || "Part"} cost`}
                      />
                    </div>
                    {line.partId ? (
                      <span className="w-12" />
                    ) : (
                      <button
                        type="button"
                        onClick={() => removeLine(line.key)}
                        className="w-12 text-xs text-red-600 hover:underline dark:text-red-400"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
                {!lines.length ? (
                  <p className="px-3 py-4 text-center text-sm text-slate-500">
                    No parts set up yet.{" "}
                    <Link href="/repairs/parts" className="text-brand-500 hover:underline">
                      Add parts &amp; rates
                    </Link>
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={addCustom}
                className="mt-2 text-sm font-medium text-brand-500 hover:underline"
              >
                + Add other part
              </button>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="labourGbpEach">
                {outcome === "REPAIRED" ? "Labour per unit GBP" : "Inspection / labour per unit GBP"}
              </Label>
              <Input
                id="labourGbpEach"
                name="labourGbpEach"
                type="number"
                step="0.01"
                min="0"
                value={labour}
                onChange={(e) => setLabour(e.target.value)}
              />
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-900">
              <div className="flex justify-between">
                <span className="text-slate-500">Parts</span>
                <span>{formatGbp(partsTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Labour</span>
                <span>{formatGbp(Number(labour) || 0)}</span>
              </div>
              <div className="mt-1 flex justify-between border-t border-slate-200 pt-1 font-medium dark:border-slate-700">
                <span>Cost per unit</span>
                <span>{formatGbp(perUnit)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>
                  × {selected.size} unit{selected.size === 1 ? "" : "s"}
                </span>
                <span>{formatGbp(perUnit * selected.size)}</span>
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            The cost per unit is added to each ticked unit&apos;s cost price.
          </p>
          <SubmitButton pendingText="Saving…">Finish selected</SubmitButton>
        </div>
      ) : null}
    </ActionForm>
  );
}
