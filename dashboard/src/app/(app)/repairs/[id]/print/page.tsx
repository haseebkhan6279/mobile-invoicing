import { notFound } from "next/navigation";
import { CompanyBrand } from "@/components/company-brand";
import { PrintButton } from "@/components/print-button";
import type { RepairItemRow } from "@/components/repair-complete-form";
import { requireUser } from "@/lib/auth-guard";
import { apiClient, ApiError } from "@/lib/api-client";
import { addressLines, company } from "@/lib/company";
import { formatGbp } from "@/lib/money";
import { labelStatus } from "@/lib/status";
import { formatDate } from "@/lib/utils";

type RepairDoc = {
  id: string;
  repairNumber: string;
  repairer: string | null;
  notes: string | null;
  createdAt: string;
  items: RepairItemRow[];
};

// Internal repair job sheet: every unit with its fault, parts fitted and cost.
export default async function RepairPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { apiToken } = await requireUser();
  const { id } = await params;
  let repair: RepairDoc;
  try {
    repair = await apiClient.get<RepairDoc>(`/repairs/${id}`, apiToken);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }

  const count = (s: string) => repair.items.filter((i) => i.status === s).length;
  const totalCost = repair.items.reduce((sum, i) => sum + i.costGbp, 0);
  const partTotals = new Map<string, { qty: number; cost: number }>();
  let labourTotal = 0;
  for (const item of repair.items) {
    labourTotal += item.labourGbp ?? 0;
    for (const p of item.parts ?? []) {
      const t = partTotals.get(p.name) ?? { qty: 0, cost: 0 };
      partTotals.set(p.name, { qty: t.qty + p.quantity, cost: t.cost + p.costGbp * p.quantity });
    }
  }
  const partsLine = (item: RepairItemRow) =>
    (item.parts ?? []).map((p) => (p.quantity > 1 ? `${p.name} ×${p.quantity}` : p.name)).join(", ");

  return (
    <div>
      <div className="no-print mb-4">
        <PrintButton>Print repair sheet</PrintButton>
      </div>
      <div className="mx-auto max-w-[210mm] bg-white p-8 text-slate-900 print:p-0">
        <div className="flex flex-col gap-6 border-b border-slate-200 pb-6 sm:flex-row sm:justify-between">
          <div>
            <CompanyBrand company={company} />
            <p className="mt-2 text-sm text-slate-600">{addressLines(company).join(", ")}</p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-semibold">REPAIR SHEET</div>
            <div className="mt-2 font-mono text-lg">{repair.repairNumber}</div>
            <div className="text-sm text-slate-600">Booked in {formatDate(repair.createdAt)}</div>
            <div className="text-sm text-slate-600">Technician: {repair.repairer || "—"}</div>
          </div>
        </div>

        <table className="mt-8 w-full text-left text-sm">
          <thead>
            <tr className="border-y border-slate-300 text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-2">#</th>
              <th className="py-2 pr-2">IMEI</th>
              <th className="py-2 pr-2">Product</th>
              <th className="py-2 pr-2">Fault</th>
              <th className="py-2 pr-2">Parts fitted</th>
              <th className="py-2 pr-2 text-center">Grade</th>
              <th className="py-2 pr-2">Status</th>
              <th className="py-2 text-right">Cost</th>
            </tr>
          </thead>
          <tbody>
            {repair.items.map((item, index) => (
              <tr key={item.id} className="border-b border-slate-100 align-top">
                <td className="py-2 pr-2">{index + 1}</td>
                <td className="py-2 pr-2 font-mono text-xs">{item.stockUnit.imei ?? "—"}</td>
                <td className="py-2 pr-2">
                  {item.stockUnit.productName}
                  <div className="text-xs text-slate-500">{item.stockUnit.color}</div>
                </td>
                <td className="py-2 pr-2">{item.fault || "—"}</td>
                <td className="py-2 pr-2">
                  {partsLine(item) || "—"}
                  {item.labourGbp ? (
                    <div className="text-xs text-slate-500">Labour {formatGbp(item.labourGbp)}</div>
                  ) : null}
                </td>
                <td className="py-2 pr-2 text-center">
                  {item.gradeAfter && item.gradeAfter !== item.gradeBefore
                    ? `${item.gradeBefore} → ${item.gradeAfter}`
                    : item.gradeBefore}
                </td>
                <td className="py-2 pr-2">{labelStatus(item.status)}</td>
                <td className="py-2 text-right tabular-nums">
                  {item.status === "IN_REPAIR" ? "—" : formatGbp(item.costGbp)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <div className="text-xs uppercase tracking-wide text-slate-500">Parts used</div>
            {partTotals.size ? (
              <table className="mt-1 w-full text-sm">
                <tbody>
                  {[...partTotals].map(([name, t]) => (
                    <tr key={name}>
                      <td className="py-0.5">{name}</td>
                      <td className="py-0.5 text-right">×{t.qty}</td>
                      <td className="py-0.5 text-right tabular-nums">{formatGbp(t.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="mt-1 text-sm text-slate-500">None recorded.</p>
            )}
          </div>
          <div className="text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">Units</span>
              <span>{repair.items.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Repaired / unrepairable / open</span>
              <span>
                {count("REPAIRED")} / {count("UNREPAIRABLE")} / {count("IN_REPAIR")}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Parts</span>
              <span className="tabular-nums">
                {formatGbp([...partTotals.values()].reduce((s, t) => s + t.cost, 0))}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Labour</span>
              <span className="tabular-nums">{formatGbp(labourTotal)}</span>
            </div>
            <div className="mt-1 flex justify-between border-t border-slate-300 pt-1 font-semibold">
              <span>Total repair cost</span>
              <span className="tabular-nums">{formatGbp(totalCost)}</span>
            </div>
          </div>
        </div>

        {repair.notes ? (
          <div className="mt-6">
            <div className="text-xs uppercase tracking-wide text-slate-500">Notes</div>
            <p className="mt-1 whitespace-pre-wrap text-sm">{repair.notes}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
