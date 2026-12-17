import { Type } from "class-transformer";
import { IsArray, IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Min, ValidateNested } from "class-validator";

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

  // Parts fitted to every ticked unit (bulk: same fix on each).
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FinishPartDto)
  parts?: FinishPartDto[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  labourGbpEach?: number;

  // Legacy flat cost per unit, treated as labour when no labour is given.
  @IsOptional()
  @IsNumber()
  @Min(0)
  costGbpEach?: number;

  @IsOptional()
  @IsString()
  gradeAfter?: string | null;
}

// A part fitted on finish. partId links to the price list; name/cost are what was
// actually charged (the price can be overridden for this job).
export class FinishPartDto {
  @IsOptional()
  @IsString()
  partId?: string | null;

  @IsString()
  name: string;

  @IsNumber()
  @Min(0)
  costGbp: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  quantity?: number;
}

export class RepairPartDto {
  @IsString()
  name: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  costGbp?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsInt()
  sortOrder?: number;
}
