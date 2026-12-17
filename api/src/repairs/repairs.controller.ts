import { PermissionModuleOf, RequirePermission } from "../permissions/permissions.decorator";
import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { RepairsService } from "./repairs.service";
import { BookInUnitsDto, CompleteItemsDto, CreateRepairDto, RepairPartDto, UpdateRepairDto } from "./dto/repair.dto";

@Controller("repairs")
@UseGuards(JwtAuthGuard)
@PermissionModuleOf("repairs")
export class RepairsController {
  constructor(private repairs: RepairsService) {}

  @Get()
  findAll(@Query("status") status?: string) {
    return this.repairs.listRepairs(status);
  }

  // Shown on the stock unit page, so stock viewers can see it too.
  @RequirePermission(["repairs", "stock"], "view")
  @Get("by-unit/:stockUnitId")
  byUnit(@Param("stockUnitId") stockUnitId: string) {
    return this.repairs.historyForUnit(stockUnitId);
  }

  // Parts price list. Declared before ":id" so "parts" isn't taken as a repair id.
  @Get("parts")
  parts(@Query("all") all?: string) {
    return this.repairs.listParts(all === "1");
  }

  @Post("parts")
  createPart(@Body() dto: RepairPartDto) {
    return this.repairs.createPart(dto);
  }

  @Patch("parts/:partId")
  updatePart(@Param("partId") partId: string, @Body() dto: RepairPartDto) {
    return this.repairs.updatePart(partId, dto);
  }

  @Delete("parts/:partId")
  deletePart(@Param("partId") partId: string) {
    return this.repairs.deletePart(partId);
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.repairs.getRepair(id);
  }

  @Post()
  create(@Body() dto: CreateRepairDto) {
    return this.repairs.createRepair(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateRepairDto) {
    return this.repairs.updateRepair(id, dto);
  }

  @Post(":id/items")
  addItems(@Param("id") id: string, @Body() dto: BookInUnitsDto) {
    return this.repairs.addItems(id, dto);
  }

  @Post(":id/complete")
  complete(@Param("id") id: string, @Body() dto: CompleteItemsDto) {
    return this.repairs.completeItems(id, dto);
  }

  @Delete(":id/items/:itemId")
  removeItem(@Param("id") id: string, @Param("itemId") itemId: string) {
    return this.repairs.removeItem(id, itemId);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.repairs.deleteRepair(id);
  }
}
