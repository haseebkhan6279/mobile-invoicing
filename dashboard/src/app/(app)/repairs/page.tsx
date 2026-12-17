import Link from "next/link";
import { MobileListRow } from "@/components/mobile-list-row";
import { Notice } from "@/components/notice";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Table, THead, Th, Td } from "@/components/ui/table";
import { requireUser } from "@/lib/auth-guard";
import { apiClient } from "@/lib/api-client";
import { formatGbp } from "@/lib/money";
import { cn, formatDate } from "@/lib/utils";

type RepairRow = {
  id: string;
  repairNumber: string;
  repairer: string | null;
  unitCount: number;
  openCount: number;
  repairedCount: number;
  unrepairableCount: number;
  totalCostGbp: number;
  // Missing from an API older than the parts list.
  partsFitted?: { name: string; quantity: number }[];
  status: string;
  createdAt: string;
};

const filters = [
  { value: "", label: "All" },
  { value: "IN_REPAIR", label: "In repair" },
  { value: "COMPLETED", label: "Completed" },
];

export default async function RepairsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; ok?: string; error?: string }>;
}) {
  const { apiToken } = await requireUser();
  const { status = "", ok, error } = await searchParams;
  const repairs = await apiClient.get<RepairRow[]>(
    `/repairs${status ? `?status=${encodeURIComponent(status)}` : ""}`,
    apiToken,
  );
  const progress = (r: RepairRow) =>
    `${r.repairedCount} repaired · ${r.unrepairableCount} unrepairable · ${r.openCount} open`;
  const partsText = (r: RepairRow) =>
    (r.partsFitted ?? []).map((p) => (p.quantity > 1 ? `${p.name} ×${p.quantity}` : p.name)).join(", ");

  return (
    <div>
      <PageHeader
        title="Repairs"
        description="Stock units sent for repair. Book in many IMEIs at once and finish them in bulk."
        action={{ href: "/repairs/new", label: "Book in repair" }}
      />
      <Notice ok={ok} error={error} />
      <div className="mb-4 flex gap-2">
        {filters.map((f) => (
          <Link
            key={f.value}
            href={f.value ? `/repairs?status=${f.value}` : "/repairs"}
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm",
              status === f.value
                ? "bg-brand-500 text-white"
                : "bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-800",
            )}
          >
            {f.label}
          </Link>
        ))}
        <Link
          href="/repairs/parts"
          className="ml-auto rounded-lg border border-slate-200 px-3 py-1.5 text-sm hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          Parts &amp; rates
        </Link>
      </div>
      <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-900">
        <Table>
          <THead>
            <tr>
              <Th>Repair</Th>
              <Th>Repairer</Th>
              <Th>Units</Th>
              <Th>Progress</Th>
              <Th>Parts fitted</Th>
              <Th>Repair cost</Th>
              <Th>Status</Th>
              <Th>Booked in</Th>
            </tr>
          </THead>
          <tbody>
            {repairs.map((r) => (
              <tr key={r.id}>
                <Td>
                  <Link className="font-medium text-brand-500 hover:underline dark:text-sky-400" href={`/repairs/${r.id}`}>
                    {r.repairNumber}
                  </Link>
                </Td>
                <Td>{r.repairer || "—"}</Td>
                <Td>{r.unitCount}</Td>
                <Td className="text-xs text-slate-500 dark:text-slate-400">{progress(r)}</Td>
                <Td className="text-xs">{partsText(r) || "—"}</Td>
                <Td>{formatGbp(r.totalCostGbp)}</Td>
                <Td>
                  <StatusBadge status={r.status} />
                </Td>
                <Td>{formatDate(r.createdAt)}</Td>
              </tr>
            ))}
            {!repairs.length ? (
              <tr>
                <Td colSpan={8} className="py-8 text-center text-slate-500">
                  No repairs yet.
                </Td>
              </tr>
            ) : null}
          </tbody>
        </Table>
      </div>
      <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white lg:hidden dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        {repairs.map((r) => (
          <MobileListRow
            key={r.id}
            href={`/repairs/${r.id}`}
            title={r.repairNumber}
            subtitle={`${r.unitCount} unit(s)${r.repairer ? ` · ${r.repairer}` : ""}`}
            trailing={<StatusBadge status={r.status} />}
            meta={[progress(r), partsText(r)].filter(Boolean).join(" · ")}
          />
        ))}
        {!repairs.length ? (
          <p className="px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">No repairs yet.</p>
        ) : null}
      </div>
    </div>
  );
}
