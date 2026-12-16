import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { nextNumberTx } from "../common/numbers";
import { normalizeScannedImei, parseImeis } from "../common/imei";
import { roundMoney } from "../common/money";
import { BookInUnitsDto, CompleteItemsDto, CreateRepairDto, UpdateRepairDto } from "./dto/repair.dto";

// Stock statuses a unit may be booked in from. SOLD/RESERVED units aren't ours to
// repair, and IN_REPAIR ones are already on a job.
const BOOKABLE_STATUSES = ["IN_STOCK", "FAULTY", "RMA"];

const detailInclude = {
  items: {
    include: { stockUnit: { include: { supplier: true } } },
    orderBy: { createdAt: "asc" },
  },
} satisfies Prisma.RepairInclude;

function clean(value?: string | null) {
  const trimmed = (value ?? "").trim();
  return trimmed || null;
}

@Injectable()
export class RepairsService {
  constructor(private prisma: PrismaService) {}

  async listRepairs(status?: string) {
    const repairs = await this.prisma.repair.findMany({
      include: { items: { select: { status: true, costGbp: true } } },
      orderBy: { createdAt: "desc" },
    });
    const rows = repairs.map(({ items, ...repair }) => {
      const open = items.filter((i) => i.status === "IN_REPAIR").length;
      return {
        ...repair,
        unitCount: items.length,
        openCount: open,
        repairedCount: items.filter((i) => i.status === "REPAIRED").length,
        unrepairableCount: items.filter((i) => i.status === "UNREPAIRABLE").length,
        totalCostGbp: roundMoney(items.reduce((sum, i) => sum + i.costGbp, 0)),
        status: open ? "IN_REPAIR" : "COMPLETED",
      };
    });
    return status ? rows.filter((r) => r.status === status) : rows;
  }

  async getRepair(id: string) {
    const repair = await this.prisma.repair.findUnique({ where: { id }, include: detailInclude });
    if (!repair) throw new NotFoundException("Repair not found");
    return repair;
  }

  // Repair history for one stock unit (shown on the stock unit page).
  historyForUnit(stockUnitId: string) {
    return this.prisma.repairItem.findMany({
      where: { stockUnitId },
      include: { repair: { select: { id: true, repairNumber: true, repairer: true } } },
      orderBy: { createdAt: "desc" },
    });
  }

  async createRepair(input: CreateRepairDto) {
    return this.prisma.$transaction(async (tx) => {
      const units = await this.resolveBookableUnits(tx, input);
      const repairNumber = await nextNumberTx(tx, "REP", "REP");
      const repair = await tx.repair.create({
        data: { repairNumber, repairer: clean(input.repairer), notes: clean(input.notes) },
      });
      await this.bookIn(tx, repair.id, units, input.fault);
      return repair;
    });
  }

  async addItems(id: string, input: BookInUnitsDto) {
    await this.getRepair(id);
    await this.prisma.$transaction(async (tx) => {
      const units = await this.resolveBookableUnits(tx, input);
      await this.bookIn(tx, id, units, input.fault);
    });
    return this.getRepair(id);
  }

  async updateRepair(id: string, input: UpdateRepairDto) {
    await this.getRepair(id);
    return this.prisma.repair.update({
      where: { id },
      data: { repairer: clean(input.repairer), notes: clean(input.notes) },
    });
  }

  // Bulk finish: mark the chosen units repaired (back to IN_STOCK) or unrepairable
  // (FAULTY), add the per-unit cost to each unit's cost price, optionally regrade.
  async completeItems(id: string, input: CompleteItemsDto) {
    const itemIds = [...new Set(input.itemIds ?? [])];
    if (!itemIds.length) throw new BadRequestException("Select at least one unit.");
    const cost = roundMoney(Number(input.costGbpEach) || 0);
    const gradeAfter = input.outcome === "REPAIRED" ? clean(input.gradeAfter) : null;

    await this.prisma.$transaction(async (tx) => {
      const items = await tx.repairItem.findMany({
        where: { id: { in: itemIds }, repairId: id },
        include: { stockUnit: true },
      });
      if (items.length !== itemIds.length) throw new NotFoundException("Some units are not on this repair.");
      const done = items.filter((i) => i.status !== "IN_REPAIR");
      if (done.length) {
        throw new ConflictException(
          `Already finished: ${done.map((i) => i.stockUnit.imei ?? i.stockUnit.productName).join(", ")}`,
        );
      }
      const now = new Date();
      for (const item of items) {
        await tx.repairItem.update({
          where: { id: item.id },
          data: { status: input.outcome, costGbp: cost, gradeAfter, completedAt: now },
        });
        await tx.stockUnit.update({
          where: { id: item.stockUnitId },
          data: {
            status: input.outcome === "REPAIRED" ? "IN_STOCK" : "FAULTY",
            costGbp: roundMoney(item.stockUnit.costGbp + cost),
            ...(gradeAfter ? { grade: gradeAfter } : {}),
          },
        });
      }
    });
    return this.getRepair(id);
  }

  // Take an unfinished unit off the job and restore its previous stock status.
  async removeItem(id: string, itemId: string) {
    const item = await this.prisma.repairItem.findFirst({ where: { id: itemId, repairId: id } });
    if (!item) throw new NotFoundException("Unit is not on this repair.");
    if (item.status !== "IN_REPAIR") {
      throw new ConflictException("This unit's repair is finished; its cost is already on the unit.");
    }
    await this.prisma.$transaction([
      this.prisma.repairItem.delete({ where: { id: itemId } }),
      this.prisma.stockUnit.update({ where: { id: item.stockUnitId }, data: { status: item.previousStatus } }),
    ]);
    return this.getRepair(id);
  }

  // Only jobs with nothing finished can be deleted; every unit goes back to its
  // previous status.
  async deleteRepair(id: string) {
    const repair = await this.getRepair(id);
    if (repair.items.some((i) => i.status !== "IN_REPAIR")) {
      throw new ConflictException("Units on this repair are already finished, so it can't be deleted.");
    }
    await this.prisma.$transaction([
      ...repair.items.map((i) =>
        this.prisma.stockUnit.update({ where: { id: i.stockUnitId }, data: { status: i.previousStatus } }),
      ),
      this.prisma.repair.delete({ where: { id } }),
    ]);
    return { id };
  }

  private async resolveBookableUnits(tx: Prisma.TransactionClient, input: BookInUnitsDto) {
    const imeis = [...new Set((input.imeis ?? []).flatMap(parseImeis).map(normalizeScannedImei))];
    const ids = [...new Set(input.stockUnitIds ?? [])];
    if (!imeis.length && !ids.length) throw new BadRequestException("Enter at least one IMEI.");

    const units = await tx.stockUnit.findMany({
      where: { OR: [...(imeis.length ? [{ imei: { in: imeis } }] : []), ...(ids.length ? [{ id: { in: ids } }] : [])] },
    });
    const found = new Set(units.map((u) => u.imei));
    const missing = imeis.filter((imei) => !found.has(imei));
    if (missing.length) throw new BadRequestException(`Not in stock records: ${missing.join(", ")}`);
    const foundIds = new Set(units.map((u) => u.id));
    if (ids.some((uid) => !foundIds.has(uid))) throw new BadRequestException("Some stock units were not found.");

    const blocked = units.filter((u) => !BOOKABLE_STATUSES.includes(u.status));
    if (blocked.length) {
      throw new ConflictException(
        `Can't book in (status): ${blocked.map((u) => `${u.imei ?? u.productName} (${u.status})`).join(", ")}`,
      );
    }
    return units;
  }

  private async bookIn(
    tx: Prisma.TransactionClient,
    repairId: string,
    units: { id: string; status: string; grade: string }[],
    fault?: string | null,
  ) {
    await tx.repairItem.createMany({
      data: units.map((u) => ({
        repairId,
        stockUnitId: u.id,
        fault: clean(fault),
        previousStatus: u.status,
        gradeBefore: u.grade,
      })),
    });
    await tx.stockUnit.updateMany({
      where: { id: { in: units.map((u) => u.id) } },
      data: { status: "IN_REPAIR" },
    });
  }
}
