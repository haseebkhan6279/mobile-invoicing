import Link from "next/link";
import { notFound } from "next/navigation";
import { getStockUnit, updateStockUnit } from "@/actions/stock";
import { Notice } from "@/components/notice";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { SubmitButton } from "@/components/ui/submit-button";
import { getMe } from "@/lib/auth-guard";
import { apiClient, ApiError } from "@/lib/api-client";
import { can } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";
import { getLookups } from "@/lib/lookups";
import { formatGbp } from "@/lib/money";

type RepairHistoryRow = {
  id: string;
  status: string;
  fault: string | null;
  costGbp: number;
  createdAt: string;
  // Missing from an API older than the parts list.
  labourGbp?: number;
  parts?: { id: string; name: string; costGbp: number; quantity: number }[];
  repair: { id: string; repairNumber: string; repairer: string | null };
};

export default async function StockUnitPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const me = await getMe();
  const apiToken = me.apiToken;
  const { id } = await params;
  const { ok, error } = await searchParams;
  let unit: Awaited<ReturnType<typeof getStockUnit>>;
  try {
    unit = await getStockUnit(id);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
  const lookups = await getLookups(apiToken);
  // Tolerate an API without the repairs module yet (the API deploys separately).
  const repairHistory = await apiClient
    .get<RepairHistoryRow[]>(`/repairs/by-unit/${id}`, apiToken)
    .catch(() => [] as RepairHistoryRow[]);
  const canSendToRepair =
    can(me.permissions, "repairs", "create") && ["IN_STOCK", "FAULTY", "RMA"].includes(unit.status);

  return (
    <div className="space-y-6">
      <PageHeader
        title={unit.productName}
        description={unit.imei ?? "No IMEI yet"}
        action={{ href: `/stock/add`, label: "Add stock" }}
      />
      <Notice ok={ok} error={error} />
      <div className="no-print">
        <Link
          href={`/stock/${unit.id}/label`}
          className="inline-flex h-11 items-center rounded-lg border border-gray-300 bg-white px-4 text-theme-sm font-medium text-gray-700 shadow-theme-xs transition-colors hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-white/[0.03]"
        >
          Print label
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <div className="text-xs text-slate-500 dark:text-slate-400">Status</div>
          <div className="mt-1">
            <StatusBadge status={unit.status} />
          </div>
        </Card>
        <Card>
          <div className="text-xs text-slate-500 dark:text-slate-400">Cost</div>
          <div className="mt-1 font-medium">{formatGbp(unit.costGbp)}</div>
        </Card>
        <Card>
          <div className="text-xs text-slate-500 dark:text-slate-400">Linked invoice</div>
          <div className="mt-1 font-medium">
            {unit.invoice ? (
              <Link className="text-brand-500 hover:underline dark:text-sky-400" href={`/invoices/${unit.invoice.id}`}>
                {unit.invoice.invoiceNumber}
              </Link>
            ) : (
              "—"
            )}
          </div>
        </Card>
      </div>

      {canSendToRepair || repairHistory.length ? (
        <Card>
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-medium">Repairs</h2>
            {canSendToRepair ? (
              <Link
                className="text-sm font-medium text-brand-500 hover:underline dark:text-sky-400"
                href={`/repairs/new?unit=${unit.id}`}
              >
                Send to repair
              </Link>
            ) : null}
          </div>
          {repairHistory.length ? (
            <ul className="mt-3 divide-y divide-slate-100 text-sm dark:divide-slate-800">
              {repairHistory.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-3 py-2">
                  <Link className="text-brand-500 hover:underline dark:text-sky-400" href={`/repairs/${r.repair.id}`}>
                    {r.repair.repairNumber}
                  </Link>
                  <span>{formatDate(r.createdAt)}</span>
                  <span className="text-slate-500 dark:text-slate-400">{r.fault || "No fault noted"}</span>
                  <StatusBadge status={r.status} />
                  {r.status !== "IN_REPAIR" ? <span>{formatGbp(r.costGbp)}</span> : null}
                  {r.parts?.length || r.labourGbp ? (
                    <div className="w-full text-xs text-slate-500 dark:text-slate-400">
                      {[
                        ...(r.parts ?? []).map(
                          (p) =>
                            `${p.name}${p.quantity > 1 ? ` ×${p.quantity}` : ""} ${formatGbp(p.costGbp * p.quantity)}`,
                        ),
                        ...(r.labourGbp ? [`Labour ${formatGbp(r.labourGbp)}`] : []),
                      ].join(" · ")}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">No repairs yet.</p>
          )}
        </Card>
      ) : null}

      <Card>
        <h2 className="mb-4 font-medium">Edit stock unit</h2>
        <form action={updateStockUnit} className="space-y-4">
          <input type="hidden" name="id" value={unit.id} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="productName">Product name</Label>
              <Input id="productName" name="productName" defaultValue={unit.productName} required />
            </div>
            <div>
              <Label htmlFor="brand">Brand</Label>
              <Input id="brand" name="brand" defaultValue={unit.brand ?? ""} placeholder="Apple" />
            </div>
            <div>
              <Label htmlFor="color">Color</Label>
              <Input id="color" name="color" list="colors" defaultValue={unit.color} />
              <datalist id="colors">
                {lookups.colors.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </div>
            <div>
              <Label htmlFor="network">Network</Label>
              <Input id="network" name="network" list="networks" defaultValue={unit.network} />
              <datalist id="networks">
                {lookups.networks.map((n) => (
                  <option key={n.id} value={n.name} />
                ))}
              </datalist>
            </div>
            <div>
              <Label htmlFor="grade">Grade</Label>
              <Input id="grade" name="grade" list="grades" defaultValue={unit.grade} />
              <datalist id="grades">
                {lookups.grades.map((g) => (
                  <option key={g.id} value={g.code} />
                ))}
              </datalist>
            </div>
            <div>
              <Label htmlFor="costGbp">Cost GBP</Label>
              <Input id="costGbp" name="costGbp" type="number" step="0.01" defaultValue={unit.costGbp} />
            </div>
            <div>
              <Label htmlFor="supplierId">Supplier</Label>
              <Select id="supplierId" name="supplierId" defaultValue={unit.supplierId ?? ""}>
                <option value="">None</option>
                {lookups.suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="imei">IMEI</Label>
              <Input id="imei" name="imei" defaultValue={unit.imei ?? ""} placeholder="15-digit IMEI" />
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Status changes (reserved, sold, RMA, faulty, in repair) happen automatically from invoices,
            returns and repairs, and aren&rsquo;t editable here.
          </p>
          <SubmitButton pendingText="Saving…">Save</SubmitButton>
        </form>
      </Card>
    </div>
  );
}
