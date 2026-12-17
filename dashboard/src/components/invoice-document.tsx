import { deleteInvoiceLine, updateInvoiceCustomer, updateInvoiceLine } from "@/actions/invoices";
import { CompanyBrand } from "@/components/company-brand";
import { ProductNameInput } from "@/components/product-name-input";
import { ConfirmSubmitButton } from "@/components/ui/confirm-submit-button";
import { addressLines, bankDetailLinesForAccount, companyForEntity, resolveBankAccount, resolveIssuingEntity } from "@/lib/company";
import {
  invoiceDeductions,
  invoiceDueDate,
  invoiceProfit,
  invoiceToneLabel,
  invoiceTotals,
  invoiceVisualTone,
  INVOICE_NUMBER_CLASSES,
  INVOICE_NUMBER_INLINE_CLASSES,
  INVOICE_TONE_CLASSES,
} from "@/lib/invoice";
import { asImeiNotes } from "@/lib/imei-notes";
import { DEFAULT_GBP_TO_EUR_RATE, formatMoney, type PrintCurrency } from "@/lib/money";
import { INVOICE_INVALID_UNTIL_PAID_NOTICE, INVOICE_MARGIN_NOTICE, INVOICE_TERMS } from "@/lib/terms";
import { formatDate } from "@/lib/utils";
import { SubmitButton } from "@/components/ui/submit-button";

export type InvoiceDoc = {
  id: string;
  invoiceNumber: string;
  status: string;
  issuedAt: Date | string;
  shippingCostGbp: number;
  shippingLabel: string | null;
  paymentTerms: string | null;
  warrantyTerms: string | null;
  marginVatScheme: boolean;
  printCurrency?: string;
  fxRate?: number;
  issuingEntity?: string;
  bankAccount?: string;
  paidAmountGbp: number;
  notes: string | null;
  customer: {
    clientId: string;
    name: string;
    businessName: string | null;
    phone: string | null;
    email: string | null;
    vatNumber: string | null;
    address: string | null;
    shippingAddress: string | null;
  };
  lines: {
    id: string;
    qty: number;
    productName: string;
    color: string;
    network: string;
    grade: string;
    unitPriceGbp: number;
    buyPriceGbp?: number;
    imeis?: string[];
    supplierNote?: string | null;
    imeiNotes?: unknown;
  }[];
  stockUnits: {
    imei: string;
    invoiceLineId: string | null;
    // Latest finished repair (missing from an API older than repair parts).
    repairItems?: { parts: { name: string; quantity: number }[] }[];
  }[];
  installments?: { dueDate: Date | string; status: string }[];
  /** Payments made against the invoice; one with an RMA is a credit note spent on it. */
  payments?: { amountGbp: number; rma?: { rmaNumber: string } | null }[];
};

const editableCellClass =
  "w-full min-w-0 rounded border border-transparent bg-transparent px-1 py-0.5 outline-none transition hover:border-slate-200 hover:bg-slate-50 focus:border-[#0b3a6e] focus:bg-white focus:ring-2 focus:ring-[#0b3a6e]/10";

// The £ sign and its number read as one field: the box, hover and focus ring
// live on the wrapper, and the input itself is bare and sized to its digits.
const moneyFieldClass =
  "flex items-center justify-end gap-1 rounded border border-transparent px-1 py-0.5 transition hover:border-slate-200 hover:bg-slate-50 focus-within:border-[#0b3a6e] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0b3a6e]/10";

// Spinners are suppressed — at this width the arrows crowd out the digits.
const moneyInputClass =
  "w-16 min-w-0 border-0 bg-transparent p-0 text-right tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";

export type InvoiceDocLookups = {
  colors: { id: string; name: string }[];
  networks: { id: string; name: string }[];
  grades: { id: string; code: string }[];
};

export function InvoiceDocument({
  invoice,
  editable = false,
  lookups,
  currency: currencyProp,
  rate: rateProp,
}: {
  invoice: InvoiceDoc;
  editable?: boolean;
  lookups?: InvoiceDocLookups;
  currency?: PrintCurrency;
  rate?: number;
}) {
  // The invoice carries the currency it was issued in; the props only override
  // that when someone switches currency on the print page.
  const currency: PrintCurrency = currencyProp ?? (invoice.printCurrency === "EUR" ? "EUR" : "GBP");
  const storedRate = invoice.fxRate && invoice.fxRate > 0 ? invoice.fxRate : DEFAULT_GBP_TO_EUR_RATE;
  const rate = rateProp && rateProp > 0 ? rateProp : storedRate;
  const seller = companyForEntity(resolveIssuingEntity(invoice.issuingEntity, invoice.printCurrency ?? currency));
  const bankLines = bankDetailLinesForAccount(
    resolveBankAccount(invoice.bankAccount, invoice.printCurrency ?? currency),
  );
  const totals = invoiceTotals(invoice);
  const deductions = invoiceDeductions(invoice);
  // IMEI → parts fitted on its latest repair; shown on screen only, never printed.
  const repairedParts = new Map<string, string>();
  for (const unit of invoice.stockUnits) {
    const parts = unit.repairItems?.[0]?.parts ?? [];
    if (parts.length) {
      repairedParts.set(
        unit.imei,
        parts.map((p) => (p.quantity > 1 ? `${p.name} ×${p.quantity}` : p.name)).join(", "),
      );
    }
  }
  const profit = invoiceProfit(invoice);
  const dueDate = invoiceDueDate(invoice);
  const tone = invoiceVisualTone(invoice.status, totals.dueGbp, dueDate);
  const statusLabel = invoiceToneLabel(tone, invoice.status);
  const hasShipping = invoice.shippingCostGbp > 0;
  // Amounts are stored in GBP; EUR is a print-time conversion at the entered rate.
  const money = (gbp: number) => formatMoney(gbp, currency, rate);

  return (
    <div className="mx-auto max-w-[210mm] bg-white p-8 text-slate-900 print:p-0 [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
      <div className="flex flex-col gap-6 border-b border-slate-200 pb-6 sm:flex-row sm:justify-between print:pb-3">
        <div>
          <CompanyBrand company={seller} />
          <p className="mt-2 text-sm text-slate-600">
            {addressLines(seller).join(", ")}
            <br />
            Telephone: {seller.phoneDisplay} · Whatsapp: {seller.whatsappDisplay}
            <br />
            VAT Registration Number: {seller.vatNumber}
          </p>
        </div>
        <div className="text-right">
          <div className="text-3xl font-semibold tracking-tight text-slate-900">INVOICE</div>
          <div className="mt-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Invoice number · payment reference
            </div>
            <div className={`mt-1 ${INVOICE_NUMBER_CLASSES}`}>
              {invoice.invoiceNumber}
            </div>
          </div>
          <div className="mt-3 flex justify-end">
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${INVOICE_TONE_CLASSES[tone]}`}
            >
              {statusLabel}
            </span>
          </div>
          <dl className="mt-4 space-y-1.5 text-sm print:mt-2 print:space-y-0.5">
            <div className="flex justify-end gap-3">
              <dt className="text-slate-500">Invoice date</dt>
              <dd className="font-semibold tabular-nums text-slate-900">{formatDate(invoice.issuedAt)}</dd>
            </div>
            <div className="flex justify-end gap-3">
              <dt className="text-slate-500">Due date</dt>
              <dd className="font-semibold tabular-nums text-slate-900">{formatDate(dueDate)}</dd>
            </div>
            <div className="flex justify-end gap-3">
              <dt className="text-slate-500">Client ID</dt>
              <dd className="font-semibold tabular-nums text-slate-900">{invoice.customer.clientId}</dd>
            </div>
          </dl>
        </div>
      </div>

      {invoice.marginVatScheme ? (
        <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 print:mt-3 print:py-2">
          {INVOICE_MARGIN_NOTICE}
        </div>
      ) : null}

      <div className="mt-6 grid gap-6 sm:grid-cols-3 print:mt-3 print:gap-4">
        {editable ? (
          <form action={updateInvoiceCustomer} className="no-print sm:col-span-3 space-y-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3">
            <input type="hidden" name="id" value={invoice.id} />
            <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Edit customer on this invoice — number {invoice.invoiceNumber} stays the same
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs text-slate-500">
                Name
                <input
                  name="name"
                  required
                  defaultValue={invoice.customer.name}
                  className={`mt-0.5 font-medium text-slate-900 ${editableCellClass}`}
                />
              </label>
              <label className="block text-xs text-slate-500">
                Business name
                <input
                  name="businessName"
                  defaultValue={invoice.customer.businessName ?? ""}
                  className={`mt-0.5 text-slate-900 ${editableCellClass}`}
                />
              </label>
              <label className="block text-xs text-slate-500">
                Phone
                <input
                  name="phone"
                  defaultValue={invoice.customer.phone ?? ""}
                  className={`mt-0.5 text-slate-900 ${editableCellClass}`}
                />
              </label>
              <label className="block text-xs text-slate-500">
                Email
                <input
                  name="email"
                  defaultValue={invoice.customer.email ?? ""}
                  className={`mt-0.5 text-slate-900 ${editableCellClass}`}
                />
              </label>
              <label className="block text-xs text-slate-500 sm:col-span-2">
                VAT / Tax ID
                <input
                  name="vatNumber"
                  defaultValue={invoice.customer.vatNumber ?? ""}
                  className={`mt-0.5 text-slate-900 ${editableCellClass}`}
                />
              </label>
              <label className="block text-xs text-slate-500">
                Billing address
                <textarea
                  name="address"
                  rows={3}
                  defaultValue={invoice.customer.address ?? ""}
                  className={`mt-0.5 text-slate-900 ${editableCellClass}`}
                />
              </label>
              <label className="block text-xs text-slate-500">
                Shipping address (if different)
                <textarea
                  name="shippingAddress"
                  rows={3}
                  defaultValue={invoice.customer.shippingAddress ?? ""}
                  className={`mt-0.5 text-slate-900 ${editableCellClass}`}
                />
              </label>
            </div>
            <SubmitButton pendingText="Saving…" size="sm">
              Save customer details
            </SubmitButton>
          </form>
        ) : (
          <>
            <div>
              <div className="text-xs uppercase tracking-wide text-slate-500">Billing details</div>
              <div className="mt-1 font-medium">{invoice.customer.name}</div>
              {invoice.customer.businessName ? <div>{invoice.customer.businessName}</div> : null}
              <div className="text-sm text-slate-600">
                {invoice.customer.address ? <div>{invoice.customer.address}</div> : null}
                {invoice.customer.phone ? <div>{invoice.customer.phone}</div> : null}
                {invoice.customer.email ? <div>{invoice.customer.email}</div> : null}
                {invoice.customer.vatNumber ? <div>VAT Number: {invoice.customer.vatNumber}</div> : null}
              </div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-wide text-slate-500">Shipping details</div>
              <div className="mt-1 font-medium">{invoice.customer.name}</div>
              {invoice.customer.businessName ? <div>{invoice.customer.businessName}</div> : null}
              <div className="text-sm text-slate-600">
                {invoice.customer.shippingAddress || invoice.customer.address || "—"}
              </div>
            </div>
            <div className="text-sm text-slate-600">
              <div>Payment Terms: {invoice.paymentTerms || "Immediate"}</div>
              <div>Warranty Terms: {invoice.warrantyTerms || "3 months"}</div>
            </div>
          </>
        )}
        {editable ? (
          <div className="text-sm text-slate-600 sm:col-span-3">
            <div>Payment Terms: {invoice.paymentTerms || "Immediate"}</div>
            <div>Warranty Terms: {invoice.warrantyTerms || "3 months"}</div>
          </div>
        ) : null}
      </div>

      <div className="mt-8 overflow-x-auto print:mt-4">
      <table className="w-full table-fixed text-left text-sm">
        <colgroup>
          <col className="w-12" />
          <col />
          <col className="w-24" />
          <col className="w-24" />
          <col className="w-16" />
          <col className={editable ? "w-32" : "w-20"} />
          <col className="w-24" />
          {editable ? <col className="w-24" /> : null}
        </colgroup>
        <thead>
          <tr className="border-y border-slate-300 text-xs uppercase tracking-wide text-slate-500">
            <th className="py-2 pr-2">Qty</th>
            <th className="py-2 pr-2">Product name</th>
            <th className="py-2 pr-2">Color</th>
            <th className="py-2 pr-2">Network</th>
            <th className="py-2 pr-2 text-center">Grade</th>
            <th className="py-2 pr-2 text-right">Unit price</th>
            <th className="py-2 text-right">Total</th>
            {editable ? <th className="no-print py-2 pl-2" /> : null}
          </tr>
        </thead>
        <tbody>
          {invoice.lines.map((line) => {
            const imeiNotes = asImeiNotes(line.imeiNotes);
            return editable ? (
              <tr key={line.id} className="border-b border-slate-100">
                <td className="py-1 pr-2">
                  <input
                    form={`line-${line.id}`}
                    name="qty"
                    type="number"
                    min={1}
                    defaultValue={line.qty}
                    className={editableCellClass}
                  />
                </td>
                <td className="py-1 pr-2">
                  {/* Wraps and grows instead of scrolling sideways, so the full
                      model name is readable without clicking into the cell. */}
                  <ProductNameInput
                    form={`line-${line.id}`}
                    name="productName"
                    defaultValue={line.productName}
                    required
                    className={`${editableCellClass} font-medium leading-snug text-slate-900`}
                  />
                  <input
                    form={`line-${line.id}`}
                    name="supplierNote"
                    defaultValue={line.supplierNote ?? ""}
                    placeholder="Notes / supplier"
                    className={`no-print mt-0.5 text-xs text-slate-500 ${editableCellClass}`}
                    title="Internal vendor or source note — never printed"
                  />
                  {line.imeis?.length ? (
                    <ul className="no-print mt-1 space-y-0.5 text-[11px] text-slate-500">
                      {line.imeis.map((imei) => {
                        const note = imeiNotes[imei];
                        const repaired = repairedParts.get(imei);
                        return (
                          <li key={imei} className="font-mono">
                            {imei}
                            {note ? <span className="font-sans"> · {note}</span> : null}
                            {repaired ? (
                              <span className="font-sans text-amber-700 dark:text-amber-400"> · Repaired: {repaired}</span>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                </td>
                <td className="py-1 pr-2">
                  <input
                    form={`line-${line.id}`}
                    name="color"
                    list={`doc-colors-${line.id}`}
                    defaultValue={line.color}
                    className={`${editableCellClass} pr-4`}
                  />
                  {lookups ? (
                    <datalist id={`doc-colors-${line.id}`}>
                      {lookups.colors.map((c) => (
                        <option key={c.id} value={c.name} />
                      ))}
                    </datalist>
                  ) : null}
                </td>
                <td className="py-1 pr-2">
                  <input
                    form={`line-${line.id}`}
                    name="network"
                    list={`doc-networks-${line.id}`}
                    defaultValue={line.network}
                    className={`${editableCellClass} pr-4`}
                  />
                  {lookups ? (
                    <datalist id={`doc-networks-${line.id}`}>
                      {lookups.networks.map((n) => (
                        <option key={n.id} value={n.name} />
                      ))}
                    </datalist>
                  ) : null}
                </td>
                <td className="py-1 pr-2">
                  <input
                    form={`line-${line.id}`}
                    name="grade"
                    list={`doc-grades-${line.id}`}
                    defaultValue={line.grade}
                    className={`${editableCellClass} text-center`}
                  />
                  {lookups ? (
                    <datalist id={`doc-grades-${line.id}`}>
                      {lookups.grades.map((g) => (
                        <option key={g.id} value={g.code} />
                      ))}
                    </datalist>
                  ) : null}
                </td>
                <td className="py-1 pr-2">
                  <label className={moneyFieldClass}>
                    <span className="shrink-0 text-slate-400">£</span>
                    <input
                      form={`line-${line.id}`}
                      name="unitPriceGbp"
                      type="number"
                      step="0.01"
                      defaultValue={line.unitPriceGbp}
                      className={moneyInputClass}
                    />
                  </label>
                  {/* What the unit cost us. Editable here so a re-negotiated
                      buying price can be corrected after the fact, and never
                      part of the printed table. */}
                  <label
                    className={`no-print mt-0.5 text-xs text-slate-500 ${moneyFieldClass}`}
                    title="What this unit cost us — never printed"
                  >
                    <span className="shrink-0 uppercase tracking-wide text-[10px] text-slate-400">
                      Cost
                    </span>
                    <span className="shrink-0 text-slate-400">£</span>
                    <input
                      form={`line-${line.id}`}
                      name="buyPriceGbp"
                      type="number"
                      step="0.01"
                      defaultValue={line.buyPriceGbp ?? 0}
                      className={moneyInputClass}
                    />
                  </label>
                </td>
                <td className="py-2 text-right tabular-nums">
                  {money(line.qty * line.unitPriceGbp)}
                </td>
                <td className="no-print py-1 pl-2 text-right">
                  <div className="flex flex-col items-end gap-1">
                    <button
                      form={`line-${line.id}`}
                      type="submit"
                      className="rounded-lg px-2 py-1 text-xs font-medium text-[#0b3a6e] hover:bg-slate-100 dark:text-sky-400"
                    >
                      Save
                    </button>
                    {invoice.lines.length > 1 ? (
                      <form action={deleteInvoiceLine}>
                        <input type="hidden" name="id" value={invoice.id} />
                        <input type="hidden" name="lineId" value={line.id} />
                        <ConfirmSubmitButton
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/40"
                          pendingText="Removing…"
                          confirmTitle="Remove this line item?"
                          confirmMessage="Linked stock is released back to inventory. Invoice totals update after it is removed."
                        >
                          Remove
                        </ConfirmSubmitButton>
                      </form>
                    ) : null}
                  </div>
                  <form
                    id={`line-${line.id}`}
                    action={updateInvoiceLine}
                    className="hidden"
                  >
                    <input type="hidden" name="id" value={invoice.id} />
                    <input type="hidden" name="lineId" value={line.id} />
                  </form>
                </td>
              </tr>
            ) : (
              <tr key={line.id} className="border-b border-slate-100">
                <td className="py-2 pr-2">{line.qty}</td>
                <td className="py-2 pr-2">{line.productName}</td>
                <td className="py-2 pr-2">{line.color}</td>
                <td className="py-2 pr-2">{line.network}</td>
                <td className="py-2 pr-2 text-center">{line.grade}</td>
                <td className="py-2 pr-2 text-right tabular-nums">
                  {money(line.unitPriceGbp)}
                </td>
                <td className="py-2 text-right tabular-nums">
                  {money(line.qty * line.unitPriceGbp)}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="border-b border-slate-300 font-semibold text-slate-900">
            <td className="py-2 pr-2 tabular-nums">{totals.totalQty}</td>
            <td className="py-2 pr-2" colSpan={editable ? 7 : 6}>
              Total quantity
            </td>
          </tr>
        </tfoot>
      </table>
      </div>

      <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:justify-between print:mt-4">
        <div className="min-w-0 text-sm text-slate-600 sm:max-w-sm sm:flex-1">
          <div className="text-xs uppercase tracking-wide text-slate-500">Bank details</div>
          {bankLines.map((line) => (
            <div key={line}>{line}</div>
          ))}
          <div className="mt-2 font-medium text-slate-800">
            Payment reference:{" "}
            <span className={`text-base ${INVOICE_NUMBER_INLINE_CLASSES}`}>
              {invoice.invoiceNumber}
            </span>
            <br />
            <span className="font-normal text-slate-600">
              You must enter {invoice.invoiceNumber} as your payment reference.
            </span>
          </div>
        </div>
        <div className="w-full text-sm sm:ml-auto sm:max-w-xs sm:flex-1">
          <div className="flex justify-between py-1">
            <span>Subtotal</span>
            <span>{money(totals.subGbp)}</span>
          </div>
          <div className="flex justify-between py-1">
            <span>Total quantity</span>
            <span className="tabular-nums">{totals.totalQty}</span>
          </div>
          {/* Shipping is not a device, so it stays out of the item list and only
              shows here when charged; a £0.00 row just crowds the totals. */}
          {hasShipping ? (
            <div className="flex justify-between py-1">
              <span>{invoice.shippingLabel || "Shipping"}</span>
              <span>{money(totals.shippingGbp)}</span>
            </div>
          ) : null}
          <div className="flex justify-between border-t border-slate-300 py-2 text-base font-semibold">
            <span>Grand Total</span>
            <span className="tabular-nums">{money(totals.totalGbp)}</span>
          </div>
          {/* What has come off the total, so the balance below reads as a sum
              rather than an unexplained number. */}
          {deductions.credits.map((credit) => (
            <div key={credit.rmaNumber} className="flex justify-between py-1">
              <span>Credit note {credit.rmaNumber} applied</span>
              <span className="tabular-nums">−{money(credit.amountGbp)}</span>
            </div>
          ))}
          {deductions.receivedGbp > 0 ? (
            <div className="flex justify-between py-1">
              <span>Payments received</span>
              <span className="tabular-nums">−{money(deductions.receivedGbp)}</span>
            </div>
          ) : null}
          <div
            className={`mt-1 flex justify-between rounded-md px-2 py-2 text-base font-bold ${
              tone === "paid"
                ? "bg-emerald-50 text-emerald-800 print:bg-emerald-50 print:text-emerald-800"
                : "bg-red-50 text-red-800 print:bg-red-50 print:text-red-800"
            }`}
          >
            <span>Balance due</span>
            <span className="tabular-nums">{money(totals.dueGbp)}</span>
          </div>
          {editable ? (
            <div className="no-print mt-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2">
              <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Internal · not shown on the invoice
              </div>
              <div className="mt-1 flex justify-between py-0.5">
                <span>Goods sold</span>
                <span className="tabular-nums">{money(profit.salesGbp)}</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span>Cost of goods</span>
                <span className="tabular-nums">{money(profit.costGbp)}</span>
              </div>
              <div className="mt-1 flex justify-between border-t border-slate-300 py-1 font-semibold">
                <span>Profit</span>
                <span
                  className={`tabular-nums ${
                    profit.profitGbp < 0 ? "text-red-600" : "text-emerald-700"
                  }`}
                >
                  {money(profit.profitGbp)}
                  {profit.profitPct === null ? null : (
                    <span className="ml-1 font-normal text-slate-500">
                      ({profit.profitPct.toFixed(1)}%)
                    </span>
                  )}
                </span>
              </div>
              {profit.costGbp === 0 ? (
                <p className="mt-1 text-xs text-slate-500">
                  No buying prices entered yet, so this is not a real profit.
                </p>
              ) : null}
              {hasShipping ? (
                <p className="mt-1 text-xs text-slate-500">
                  Excludes the {money(totals.shippingGbp)} shipping charged.
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {editable && invoice.notes ? (
        <div className="no-print mt-8 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          <div className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Internal note · not shown on the invoice
          </div>
          <p className="mt-1">{invoice.notes}</p>
        </div>
      ) : null}

      <p className="mt-6 text-xs text-slate-500 print:mt-4">{INVOICE_INVALID_UNTIL_PAID_NOTICE}</p>

      <div className="print-page-break mt-8 border-t border-slate-200 pt-8 text-xs text-slate-600">
        <h2 className="text-sm font-semibold text-slate-900">Invoice Notes</h2>
        <p className="mt-2">
          Please read our terms before making the payment. By making payment you agree to below
          terms applied to sold stock on above invoice.
        </p>
        <ol className="mt-4 list-decimal space-y-2 pl-5">
          {INVOICE_TERMS.map((term, index) => (
            <li key={index}>{term}</li>
          ))}
        </ol>
        <p className="mt-6">
          Company Registration number: {seller.companyNo}
          {seller.eoriNumber ? (
            <>
              <br />
              EORI Number: {seller.eoriNumber}
            </>
          ) : null}
        </p>
      </div>
    </div>
  );
}
