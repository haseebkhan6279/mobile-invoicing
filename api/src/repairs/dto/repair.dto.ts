import { IsArray, IsIn, IsNumber, IsOptional, IsString, Min } from "class-validator";

export const REPAIR_ITEM_STATUSES = ["IN_REPAIR", "REPAIRED", "UNREPAIRABLE"] as const;
export const REPAIR_OUTCOMES = ["REPAIRED", "UNREPAIRABLE"] as const;

// Book units in by IMEI (pasted or scanned list) and/or by stock unit id (units
// with no IMEI yet, or the "Send to repair" link on a stock unit).
export class BookInUnitsDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  imeis?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  stockUnitIds?: string[];

  @IsOptional()
  @IsString()
  fault?: string | null;
}

export class CreateRepairDto extends BookInUnitsDto {
  @IsOptional()
  @IsString()
  repairer?: string | null;

  @IsOptional()
  @IsString()
  notes?: string | null;
}

export class UpdateRepairDto {
  @IsOptional()
  @IsString()
  repairer?: string | null;

  @IsOptional()
  @IsString()
  notes?: string | null;
}

export class CompleteItemsDto {
  @IsArray()
  @IsString({ each: true })
  itemIds: string[];

  @IsIn(REPAIR_OUTCOMES)
  outcome: (typeof REPAIR_OUTCOMES)[number];

  // Cost per unit, added to each unit's cost price.
  @IsOptional()
  @IsNumber()
  @Min(0)
  costGbpEach?: number;

  @IsOptional()
  @IsString()
  gradeAfter?: string | null;
}
