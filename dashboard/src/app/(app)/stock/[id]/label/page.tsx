import { notFound } from "next/navigation";
import { getStockUnit } from "@/actions/stock";
import { PrintButton } from "@/components/print-button";
import { requireUser } from "@/lib/auth-guard";
import { apiClient, ApiError } from "@/lib/api-client";
import { code128Bars } from "@/lib/code128";

type RepairHistoryRow = {
  status: string;
  parts?: { name: string; quantity: number }[];
};

// 62 × 29 mm stock label: product, colour/network/grade, IMEI barcode and the
// parts fitted on the unit's latest finished repair. No price, since the label
// stays on the phone.
export default async function StockLabelPage({ params }: { params: Promise<{ id: string }> }) {
  const { apiToken } = await requireUser();
  const { id } = await params;
  let unit: Awaited<ReturnType<typeof getStockUnit>>;
  try {
    unit = await getStockUnit(id);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
  // Newest first; an API without the repairs module just gives no parts line.
  const history = await apiClient
    .get<RepairHistoryRow[]>(`/repairs/by-unit/${id}`, apiToken)
    .catch(() => [] as RepairHistoryRow[]);
  const lastRepair = history.find((r) => r.status === "REPAIRED" && r.parts?.length);
  const partsText = (lastRepair?.parts ?? [])
    .map((p) => (p.quantity > 1 ? `${p.name} ×${p.quantity}` : p.name))
    .join(", ");

  const barcode = unit.imei ? code128Bars(unit.imei) : null;

  return (
    <div>
      <div className="no-print mb-4 space-y-2">
        <PrintButton>Print label</PrintButton>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Set the printer to 62 × 29 mm labels with no margins and 100% scale.
        </p>
      </div>
      <div className="print-label flex h-[29mm] w-[62mm] flex-col overflow-hidden bg-white px-[2mm] py-[1.5mm] text-black outline outline-1 outline-slate-300 print:outline-none">
        <div className="truncate text-[9pt] font-bold leading-tight">{unit.productName}</div>
        <div className="truncate text-[7pt] leading-tight">
          {[unit.color, unit.network, `Grade ${unit.grade}`].filter(Boolean).join(" · ")}
        </div>
        {barcode ? (
          <svg
            className="mt-[0.5mm] h-[11mm] w-full flex-none"
            viewBox={`0 0 ${barcode.width} 40`}
            preserveAspectRatio="none"
            shapeRendering="crispEdges"
            role="img"
            aria-label={`Barcode ${unit.imei}`}
          >
            {barcode.bars.map(([x, w]) => (
              <rect key={x} x={x} y={0} width={w} height={40} fill="#000" />
            ))}
          </svg>
        ) : (
          <div className="mt-[0.5mm] flex h-[11mm] items-center justify-center text-[7pt]">No IMEI</div>
        )}
        {unit.imei ? (
          <div className="text-center font-mono text-[7.5pt] leading-tight tracking-wider">{unit.imei}</div>
        ) : null}
        {partsText ? (
          <div className="truncate text-[6.5pt] leading-tight">Repaired: {partsText}</div>
        ) : null}
      </div>
    </div>
  );
}
