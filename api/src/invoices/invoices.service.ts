import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { ATTACHMENT_SUMMARY } from "../attachments/attachments.service";
import { nextDocumentNumberTx } from "../common/numbers";
import { rmaRemainingCredit } from "../common/rma";
import { invoiceTotals, stockStatusForInvoice } from "../common/invoice";
import { formatMoney, resolvePrintCurrency } from "../common/money";
import { parseDocumentDate } from "../common/status";
import { resolveBankAccount, resolveIssuingEntity } from "../common/company";
import {
  buildEvenInstallments,
  deletePaymentTx,
  recordPaymentTx,
  updatePaymentTx,
} from "../common/payments";
import { MailService } from "../mail/mail.service";
import { buildInvoicePdf } from "./invoice-pdf";
import {
  CreateInstallmentPlanDto,
  CreateInvoiceDto,
  PayInstallmentDto,
  RecordPaymentDto,
  SendInvoiceEmailDto,
  UpdateInvoiceCustomerDto,
  UpdateInvoiceIssueDto,
  UpdateInvoiceLineDto,
  UpdateInvoiceMarginVatDto,
  UpdateInvoiceNotesDto,
  UpdateInvoiceShippingDto,
  UpdatePaymentDto,
} from "./dto/invoice.dto";

type ImeiNotesMap = Record<string, string>;

type NormalizedInvoiceLine = {
  productName: string;
  color: string;
  network: string;
  grade: string;
  qty: number;
  unitPriceGbp: number;
  buyPriceGbp: number;
  imeis: string[];
  imeiNotes: ImeiNotesMap;
  supplierNote: string | null;
  sortOrder: number;
};

function asImeiNotes(value: unknown): ImeiNotesMap {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: ImeiNotesMap = {};
  for (const [key, note] of Object.entries(value as Record<string, unknown>)) {
    const imei = key.trim();
    const text = typeof note === "string" ? note.trim() : "";
    if (imei && text) out[imei] = text;
  }
  return out;
}

function collectImeisAndNotes(line: {
  imeis?: string[];
  imeiEntries?: { imei?: string; notes?: string | null }[];
}): { imeis: string[]; imeiNotes: ImeiNotesMap } {
  const imeiNotes: ImeiNotesMap = {};
  const fromEntries = (line.imeiEntries ?? [])
    .map((entry) => {
      const imei = (entry.imei ?? "").trim();
      const notes = (entry.notes ?? "").trim();
      if (imei && notes) imeiNotes[imei] = notes;
      return imei;
    })
    .filter(Boolean);
  const fromImeis = (line.imeis ?? []).map((imei) => imei.trim()).filter(Boolean);
  const imeis = Array.from(new Set(fromEntries.length ? fromEntries : fromImeis));
  for (const key of Object.keys(imeiNotes)) {
    if (!imeis.includes(key)) delete imeiNotes[key];
  }
  return { imeis, imeiNotes };
}

function mergeImeiNotes(
  imeis: string[],
  incoming: ImeiNotesMap,
  previous: ImeiNotesMap,
  replaceNotes: boolean,
): ImeiNotesMap {
  const out: ImeiNotesMap = {};
  for (const imei of imeis) {
    const note = replaceNotes ? incoming[imei] : (incoming[imei] ?? previous[imei]);
    if (note) out[imei] = note;
  }
  return out;
}

function normalizeLines(lines: CreateInvoiceDto["lines"]): NormalizedInvoiceLine[] {
  const normalized: NormalizedInvoiceLine[] = [];
  lines.forEach((line, i) => {
    const productName = (line.productName ?? "").trim();
    const qty = Number(line.qty) || 0;
    if (!productName || qty <= 0) return;
    const { imeis, imeiNotes } = collectImeisAndNotes(line);
    normalized.push({
      productName,
      color: (line.color ?? "").toString().trim() || "Black",
      network: (line.network ?? "").toString().trim() || "Unlocked",
      grade: (line.grade ?? "").toString().trim() || "A",
      qty,
      unitPriceGbp: Number(line.unitPriceGbp) || 0,
      buyPriceGbp: Number(line.buyPriceGbp) || 0,
      imeis,
      imeiNotes,
      supplierNote: (line.supplierNote ?? "").toString().trim() || null,
      sortOrder: i,
    });
  });
  return normalized;
}

@Injectable()
export class InvoicesService {
  constructor(
    private prisma: PrismaService,
    private mail: MailService,
  ) {}

  // `currency` doubles as the region filter: GBP invoices are the UK series,
  // EUR the Europe one.
  listInvoices(status?: string, currency?: string) {
    const where: Prisma.InvoiceWhereInput = {};
    if (status) where.status = status;
    if (currency === "GBP" || currency === "EUR") where.printCurrency = currency;
    return this.prisma.invoice.findMany({
      where,
      select: {
        id: true,
        invoiceNumber: true,
        status: true,
        issuedAt: true,
        createdAt: true,
        shippingCostGbp: true,
        paidAmountGbp: true,
        printCurrency: true,
        fxRate: true,
        issuingEntity: true,
        bankAccount: true,
        customer: { select: { id: true, clientId: true, name: true } },
        lines: { select: { qty: true, unitPriceGbp: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async getInvoice(id: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: {
        customer: true,
        lines: { orderBy: { sortOrder: "asc" } },
        // Latest finished repair per unit, so the invoice page can show parts fitted.
        stockUnits: {
          include: {
            repairItems: {
              where: { status: "REPAIRED" },
              orderBy: { completedAt: "desc" },
              take: 1,
              select: { parts: { select: { name: true, quantity: true } } },
            },
          },
        },
        shipments: true,
        payments: {
          orderBy: { paidAt: "desc" },
          include: { rma: { select: { id: true, rmaNumber: true } } },
        },
        installments: { orderBy: { sortOrder: "asc" } },
        attachments: { select: ATTACHMENT_SUMMARY, orderBy: { createdAt: "asc" } },
      },
    });
    if (!invoice) throw new NotFoundException("Invoice not found");
    return invoice;
  }

  async createInvoice(input: CreateInvoiceDto) {
    const customerId = input.customerId;
    const status = input.status ?? "PENDING";
    const lines = normalizeLines(input.lines ?? []);
    // Locked in at creation: currency, letterhead and bank can each differ
    // (Atlantic + GBP + Supreme Tide, Supreme + EUR + Wise, etc.).
    const { currency, rate } = resolvePrintCurrency(input.printCurrency, input.fxRate);
    const issuingEntity = resolveIssuingEntity(input.issuingEntity, currency);
    const bankAccount = resolveBankAccount(input.bankAccount, currency);

    if (!customerId) throw new BadRequestException("Select a customer");
    if (!lines.length) throw new BadRequestException("Add at least one line");

    for (const line of lines) {
      if (line.imeis.length > line.qty) {
        throw new BadRequestException(
          `Line ${line.productName}: cannot list more IMEIs than the qty (${line.qty})`,
        );
      }
    }

    const allImeis = lines.flatMap((line) => line.imeis);
    if (new Set(allImeis).size !== allImeis.length) {
      throw new BadRequestException("Duplicate IMEIs on this invoice");
    }

    // Stock levels are not a hard gate here: an invoice can be created even
    // when the product is out of stock or an IMEI isn't recognised yet.
    // Any IMEI that does match a real, available StockUnit is still linked
    // below for inventory tracking (best effort, never blocking).
    const units = allImeis.length
      ? await this.prisma.stockUnit.findMany({ where: { imei: { in: allImeis } } })
      : [];

    return this.prisma.$transaction(async (tx) => {
      const invoiceNumber = await nextDocumentNumberTx(tx, "INV", currency);
      const created = await tx.invoice.create({
        data: {
          invoiceNumber,
          customerId,
          status,
          shippingCostGbp: Number(input.shippingCostGbp) || 0,
          shippingLabel: input.shippingLabel ?? null,
          paymentTerms: input.paymentTerms ?? "Immediate",
          warrantyTerms: input.warrantyTerms ?? "3 months",
          marginVatScheme: input.marginVatScheme ?? true,
          printCurrency: currency,
          fxRate: rate,
          issuingEntity,
          bankAccount,
          issuedAt: parseDocumentDate(input.issuedAt, new Date()),
          notes: input.notes ?? null,
          paidAt: status === "PAID" ? new Date() : null,
          lines: {
            create: lines.map((line) => ({
              qty: line.qty,
              productName: line.productName,
              color: line.color,
              network: line.network,
              grade: line.grade,
              unitPriceGbp: line.unitPriceGbp,
              buyPriceGbp: line.buyPriceGbp,
              imeis: line.imeis,
              imeiNotes: line.imeiNotes,
              supplierNote: line.supplierNote,
              sortOrder: line.sortOrder,
            })),
          },
        },
        include: { lines: true },
      });

      const unitByImei = new Map(units.map((unit) => [unit.imei, unit]));
      const nextStatus = stockStatusForInvoice(status);
      for (const line of created.lines) {
        const source = lines[line.sortOrder];
        for (const imei of source.imeis) {
          const unit = unitByImei.get(imei);
          // Best effort only: an IMEI with no matching stock unit, or one
          // that isn't currently IN_STOCK, is still saved on the line but
          // simply isn't linked for inventory tracking.
          if (!unit || unit.status !== "IN_STOCK") continue;
          await tx.stockUnit.update({
            where: { id: unit.id },
            data: { status: nextStatus, invoiceId: created.id, invoiceLineId: line.id },
          });
        }
      }

      // Either shape is accepted: bare ids apply the whole balance, pairs apply a part-amount.
      const requestedCredits = [
        ...(input.appliedRmaCredits ?? []).filter((credit) => credit?.rmaId),
        ...(input.appliedRmaIds ?? [])
          .filter(Boolean)
          .map((rmaId) => ({ rmaId, amountGbp: undefined })),
      ];
      const seenRmaIds = new Set<string>();
      for (const credit of requestedCredits) {
        if (seenRmaIds.has(credit.rmaId)) continue;
        seenRmaIds.add(credit.rmaId);
        const rma = await tx.rma.findUnique({
          where: { id: credit.rmaId },
          include: { items: true, payments: true },
        });
        if (!rma || rma.customerId !== customerId || rma.paymentType !== "PENDING") continue;
        const remaining = rmaRemainingCredit(rma);
        if (remaining <= 0) continue;
        const requested = Number(credit.amountGbp);
        const amountGbp = requested > 0 ? Math.min(requested, remaining) : remaining;
        await recordPaymentTx(tx, created.id, {
          amountGbp,
          rmaId: rma.id,
          method: "RMA credit",
        });
      }

      if (input.initialPaymentGbp && input.initialPaymentGbp > 0) {
        await recordPaymentTx(tx, created.id, { amountGbp: input.initialPaymentGbp });
      }

      if (input.installmentCount && input.installmentCount >= 2) {
        const current = await tx.invoice.findUniqueOrThrow({
          where: { id: created.id },
          include: { lines: true },
        });
        const totals = invoiceTotals(current);
        if (totals.dueGbp > 0) {
          const rows = buildEvenInstallments(
            totals.dueGbp,
            input.installmentCount,
            input.installmentStartDate ? new Date(input.installmentStartDate) : current.issuedAt,
            input.installmentIntervalDays ?? 30,
          );
          await tx.installment.createMany({
            data: rows.map((row) => ({
              invoiceId: created.id,
              dueDate: row.dueDate,
              amountGbp: row.amountGbp,
              sortOrder: row.sortOrder,
            })),
          });
        }
      }

      return created;
    }, { timeout: 15000 });
  }

  async updateInvoiceStatus(id: string, status: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: { stockUnits: true },
    });
    if (!invoice) throw new NotFoundException("Invoice not found");

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.invoice.update({
        where: { id },
        data: { status, paidAt: status === "PAID" ? new Date() : null },
      });
      for (const unit of invoice.stockUnits) {
        if (unit.status === "RMA" || unit.status === "FAULTY") continue;
        if (status === "CANCELLED") {
          // Voiding an invoice releases its reserved/sold stock back to
          // available inventory, as if the sale never happened.
          await tx.stockUnit.update({
            where: { id: unit.id },
            data: { status: "IN_STOCK", invoiceId: null, invoiceLineId: null },
          });
        } else {
          await tx.stockUnit.update({
            where: { id: unit.id },
            data: { status: stockStatusForInvoice(status) },
          });
        }
      }
      return updated;
    });
  }

  async updateInvoiceShipping(id: string, dto: UpdateInvoiceShippingDto) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id } });
    if (!invoice) throw new NotFoundException("Invoice not found");

    return this.prisma.invoice.update({
      where: { id },
      data: {
        shippingCostGbp: Number(dto.shippingCostGbp) || 0,
        shippingLabel: dto.shippingLabel?.toString().trim() || null,
      },
    });
  }

  async updateInvoiceMarginVat(id: string, dto: UpdateInvoiceMarginVatDto) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id } });
    if (!invoice) throw new NotFoundException("Invoice not found");

    return this.prisma.invoice.update({
      where: { id },
      data: { marginVatScheme: dto.marginVatScheme },
    });
  }

  async updateInvoiceNotes(id: string, dto: UpdateInvoiceNotesDto) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id } });
    if (!invoice) throw new NotFoundException("Invoice not found");

    return this.prisma.invoice.update({
      where: { id },
      data: { notes: dto.notes?.toString().trim() || null },
    });
  }

  async updateInvoiceIssue(id: string, dto: UpdateInvoiceIssueDto) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id } });
    if (!invoice) throw new NotFoundException("Invoice not found");

    const { currency, rate } = resolvePrintCurrency(
      dto.printCurrency ?? invoice.printCurrency,
      dto.fxRate ?? invoice.fxRate,
    );
    const issuingEntity = resolveIssuingEntity(
      dto.issuingEntity ?? invoice.issuingEntity,
      currency,
    );
    const bankAccount = resolveBankAccount(
      dto.bankAccount ?? (dto.printCurrency ? currency : invoice.bankAccount),
      currency,
    );

    return this.prisma.invoice.update({
      where: { id },
      data: {
        printCurrency: currency,
        fxRate: rate,
        issuingEntity,
        bankAccount,
        issuedAt: parseDocumentDate(dto.issuedAt, invoice.issuedAt),
      },
    });
  }

  async updateInvoiceCustomer(id: string, dto: UpdateInvoiceCustomerDto) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id } });
    if (!invoice) throw new NotFoundException("Invoice not found");

    const name = (dto.name ?? "").trim();
    if (!name) throw new BadRequestException("Name is required");

    await this.prisma.customer.update({
      where: { id: invoice.customerId },
      data: {
        name,
        businessName: (dto.businessName ?? "").toString().trim() || null,
        phone: (dto.phone ?? "").toString().trim() || null,
        email: (dto.email ?? "").toString().trim() || null,
        vatNumber: (dto.vatNumber ?? "").toString().trim() || null,
        address: (dto.address ?? "").toString().trim() || null,
        shippingAddress: (dto.shippingAddress ?? "").toString().trim() || null,
      },
    });

    return this.getInvoice(id);
  }

  async addInvoiceLine(invoiceId: string, dto: UpdateInvoiceLineDto) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id: invoiceId } });
    if (!invoice) throw new NotFoundException("Invoice not found");

    const productName = (dto.productName ?? "").trim();
    const qty = Number(dto.qty) || 0;
    if (!productName) throw new BadRequestException("Product name is required");
    if (qty <= 0) throw new BadRequestException("Qty must be greater than 0");

    const last = await this.prisma.invoiceLine.aggregate({
      where: { invoiceId },
      _max: { sortOrder: true },
    });

    return this.prisma.invoiceLine.create({
      data: {
        invoiceId,
        productName,
        color: (dto.color ?? "").toString().trim() || "Black",
        network: (dto.network ?? "").toString().trim() || "Unlocked",
        grade: (dto.grade ?? "").toString().trim() || "A",
        qty,
        unitPriceGbp: Number(dto.unitPriceGbp) || 0,
        buyPriceGbp: Number(dto.buyPriceGbp) || 0,
        imeis: [],
        imeiNotes: {},
        supplierNote: (dto.supplierNote ?? "").toString().trim() || null,
        sortOrder: (last._max.sortOrder ?? -1) + 1,
      },
    });
  }

  async updateInvoiceLine(invoiceId: string, lineId: string, dto: UpdateInvoiceLineDto) {
    const line = await this.prisma.invoiceLine.findUnique({ where: { id: lineId } });
    if (!line || line.invoiceId !== invoiceId) throw new NotFoundException("Invoice line not found");

    const productName = (dto.productName ?? "").trim();
    const qty = Number(dto.qty) || 0;
    if (!productName) throw new BadRequestException("Product name is required");
    if (qty <= 0) throw new BadRequestException("Qty must be greater than 0");
    if (line.imeis.length > qty) {
      throw new BadRequestException(
        `Cannot set qty below the number of IMEIs already listed on this line (${line.imeis.length}). Remove IMEIs first.`,
      );
    }

    return this.prisma.invoiceLine.update({
      where: { id: lineId },
      data: {
        productName,
        color: (dto.color ?? "").toString().trim() || "Black",
        network: (dto.network ?? "").toString().trim() || "Unlocked",
        grade: (dto.grade ?? "").toString().trim() || "A",
        qty,
        unitPriceGbp: Number(dto.unitPriceGbp) || 0,
        buyPriceGbp: Number(dto.buyPriceGbp) || 0,
        supplierNote:
          dto.supplierNote === undefined
            ? undefined
            : (dto.supplierNote ?? "").toString().trim() || null,
      },
    });
  }

  async deleteInvoiceLine(invoiceId: string, lineId: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { lines: true },
    });
    if (!invoice) throw new NotFoundException("Invoice not found");

    const line = invoice.lines.find((candidate) => candidate.id === lineId);
    if (!line) throw new NotFoundException("Invoice line not found");
    if (invoice.lines.length <= 1) {
      throw new BadRequestException("An invoice must have at least one line");
    }

    const units = await this.prisma.stockUnit.findMany({ where: { invoiceLineId: lineId } });

    return this.prisma.$transaction(async (tx) => {
      for (const unit of units) {
        if (unit.status === "RMA" || unit.status === "FAULTY") {
          await tx.stockUnit.update({
            where: { id: unit.id },
            data: { invoiceLineId: null },
          });
        } else {
          await tx.stockUnit.update({
            where: { id: unit.id },
            data: { status: "IN_STOCK", invoiceId: null, invoiceLineId: null },
          });
        }
      }
      await tx.invoiceLine.delete({ where: { id: lineId } });
      return { deleted: true };
    });
  }

  async updateInvoiceLineImeis(
    invoiceId: string,
    lineId: string,
    dto: { imeis: string[]; imeiEntries?: { imei?: string; notes?: string | null }[] },
  ) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id: invoiceId } });
    if (!invoice) throw new NotFoundException("Invoice not found");
    const line = await this.prisma.invoiceLine.findUnique({ where: { id: lineId } });
    if (!line || line.invoiceId !== invoiceId) throw new NotFoundException("Invoice line not found");

    const collected = collectImeisAndNotes({
      imeis: dto.imeis,
      imeiEntries: dto.imeiEntries,
    });
    const cleaned = collected.imeis;
    const imeiNotes = mergeImeiNotes(
      cleaned,
      collected.imeiNotes,
      asImeiNotes(line.imeiNotes),
      Boolean(dto.imeiEntries),
    );
    if (cleaned.length > line.qty) {
      throw new BadRequestException(`Cannot list more IMEIs than the qty (${line.qty})`);
    }

    return this.prisma.$transaction(async (tx) => {
      // Release any previously linked stock units that are no longer on this line.
      await tx.stockUnit.updateMany({
        where: { invoiceLineId: lineId, imei: { notIn: cleaned } },
        data: { status: "IN_STOCK", invoiceId: null, invoiceLineId: null },
      });

      const updated = await tx.invoiceLine.update({
        where: { id: lineId },
        data: { imeis: cleaned, imeiNotes },
      });

      // Best effort link: only IMEIs matching a real, IN_STOCK unit get tied
      // to this invoice for inventory tracking; anything else is still saved
      // as plain text on the line.
      if (cleaned.length) {
        const units = await tx.stockUnit.findMany({ where: { imei: { in: cleaned } } });
        const nextStatus = stockStatusForInvoice(invoice.status);
        for (const unit of units) {
          if (unit.status !== "IN_STOCK") continue;
          await tx.stockUnit.update({
            where: { id: unit.id },
            data: { status: nextStatus, invoiceId, invoiceLineId: lineId },
          });
        }
      }

      return updated;
    });
  }

  async sendInvoiceEmail(id: string, dto: SendInvoiceEmailDto) {
    const invoice = await this.getInvoice(id);
    const to = dto.email?.trim() || invoice.customer.email;
    if (!to) {
      throw new BadRequestException(
        "No email address on file for this customer. Provide one to send to.",
      );
    }

    // The invoice was issued in a currency; the email only overrides it when asked.
    const { currency, rate } = resolvePrintCurrency(
      dto.currency ?? invoice.printCurrency,
      dto.rate ?? invoice.fxRate,
    );
    const pdf = await buildInvoicePdf(invoice, { currency, rate });
    const totals = invoiceTotals(invoice);
    const money = (gbp: number) => formatMoney(gbp, currency, rate);

    const html = `
      <p>Dear ${invoice.customer.name},</p>
      <p>Please find attached your invoice <strong>${invoice.invoiceNumber}</strong>.</p>
      <p>
        Grand total: <strong>${money(totals.totalGbp)}</strong><br />
        Payment due: <strong>${money(totals.dueGbp)}</strong>
      </p>
      ${dto.message ? `<p>${dto.message.replace(/\n/g, "<br />")}</p>` : ""}
      <p>Thank you for your business.</p>
    `.trim();

    // Only files on this invoice: an id from another invoice is silently skipped.
    const files = dto.attachmentIds?.length
      ? await this.prisma.attachment.findMany({
          where: { id: { in: dto.attachmentIds }, invoiceId: id },
          orderBy: { createdAt: "asc" },
        })
      : [];

    await this.mail.sendMail({
      to,
      subject: `Invoice ${invoice.invoiceNumber}`,
      html,
      attachments: [
        {
          filename: `Invoice-${invoice.invoiceNumber}.pdf`,
          content: pdf,
          contentType: "application/pdf",
        },
        ...files.map((file) => ({
          filename: file.filename,
          content: Buffer.from(file.data),
          contentType: file.mimeType,
        })),
      ],
    });

    return { sentTo: to };
  }

  async recordPayment(invoiceId: string, dto: RecordPaymentDto) {
    return this.prisma.$transaction((tx) =>
      recordPaymentTx(tx, invoiceId, {
        amountGbp: dto.amountGbp,
        method: dto.method,
        notes: dto.notes,
        paidAt: dto.paidAt ? new Date(dto.paidAt) : undefined,
        rmaId: dto.rmaId,
      }),
    );
  }

  async updatePayment(invoiceId: string, paymentId: string, dto: UpdatePaymentDto) {
    return this.prisma.$transaction((tx) =>
      updatePaymentTx(tx, invoiceId, paymentId, {
        amountGbp: dto.amountGbp,
        method: dto.method,
        notes: dto.notes,
        paidAt: dto.paidAt ? new Date(dto.paidAt) : undefined,
      }),
    );
  }

  async deletePayment(invoiceId: string, paymentId: string) {
    return this.prisma.$transaction((tx) => deletePaymentTx(tx, invoiceId, paymentId));
  }

  async createInstallmentPlan(invoiceId: string, dto: CreateInstallmentPlanDto) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { lines: true },
    });
    if (!invoice) throw new NotFoundException("Invoice not found");
    if (invoice.status === "CANCELLED") {
      throw new BadRequestException("Cannot schedule installments on a cancelled invoice");
    }

    const totals = invoiceTotals(invoice);
    if (totals.dueGbp <= 0) {
      throw new BadRequestException("This invoice has no remaining balance to schedule");
    }

    const rows = buildEvenInstallments(
      totals.dueGbp,
      dto.count,
      dto.startDate ? new Date(dto.startDate) : new Date(),
      dto.intervalDays ?? 30,
    );

    return this.prisma.$transaction(async (tx) => {
      await tx.installment.deleteMany({ where: { invoiceId, status: "PENDING" } });
      await tx.installment.createMany({
        data: rows.map((row) => ({
          invoiceId,
          dueDate: row.dueDate,
          amountGbp: row.amountGbp,
          sortOrder: row.sortOrder,
        })),
      });
      return tx.installment.findMany({ where: { invoiceId }, orderBy: { sortOrder: "asc" } });
    });
  }

  async payInstallment(invoiceId: string, installmentId: string, dto: PayInstallmentDto) {
    const installment = await this.prisma.installment.findUnique({ where: { id: installmentId } });
    if (!installment || installment.invoiceId !== invoiceId) {
      throw new NotFoundException("Installment not found");
    }
    if (installment.status === "PAID") {
      throw new BadRequestException("This installment is already paid");
    }

    return this.prisma.$transaction((tx) =>
      recordPaymentTx(tx, invoiceId, {
        amountGbp: dto.amountGbp ?? installment.amountGbp,
        method: dto.method,
        notes: dto.notes,
        paidAt: dto.paidAt ? new Date(dto.paidAt) : undefined,
        installmentId,
      }),
    );
  }

  async deleteInvoice(id: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: {
        stockUnits: true,
        _count: { select: { rmas: true, appliedCredits: true, shipments: true } },
      },
    });
    if (!invoice) throw new NotFoundException("Invoice not found");

    // These are separate documents that point at this invoice. Removing them
    // silently would lose real records, so the user has to clear them first.
    if (invoice._count.rmas > 0) {
      throw new ConflictException("Delete this invoice's RMAs before deleting the invoice");
    }
    if (invoice._count.shipments > 0) {
      const shipments = await this.prisma.shipment.findMany({
        where: { invoiceId: id },
        select: { shipmentNumber: true },
      });
      const numbers = shipments.map((s) => s.shipmentNumber).join(", ");
      throw new ConflictException(
        `Delete this invoice's shipments (${numbers}) from the Shipments page before deleting the invoice`,
      );
    }
    if (invoice._count.appliedCredits > 0) {
      throw new ConflictException("An RMA credit is applied to this invoice — undo it first");
    }

    return this.prisma.$transaction(async (tx) => {
      // Same release as cancelling: whatever this invoice held goes back to
      // available inventory rather than staying tied to a row that is gone.
      for (const unit of invoice.stockUnits) {
        await tx.stockUnit.update({
          where: { id: unit.id },
          data: { status: "IN_STOCK", invoiceId: null, invoiceLineId: null },
        });
      }
      // Payments hold the only reference to installments, so they go first.
      // Lines and installments cascade from the invoice, but deleting them
      // here keeps the order explicit instead of relying on the database.
      await tx.payment.deleteMany({ where: { invoiceId: id } });
      await tx.installment.deleteMany({ where: { invoiceId: id } });
      await tx.invoiceLine.deleteMany({ where: { invoiceId: id } });
      await tx.invoice.delete({ where: { id } });
      return { deleted: true };
    });
  }
}
