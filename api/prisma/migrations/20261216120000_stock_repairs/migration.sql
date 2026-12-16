-- Stock repairs: repair jobs holding one or more stock units.
CREATE TABLE "Repair" (
    "id" TEXT NOT NULL,
    "repairNumber" TEXT NOT NULL,
    "repairer" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Repair_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Repair_repairNumber_key" ON "Repair"("repairNumber");

CREATE TABLE "RepairItem" (
    "id" TEXT NOT NULL,
    "repairId" TEXT NOT NULL,
    "stockUnitId" TEXT NOT NULL,
    "fault" TEXT,
    "status" TEXT NOT NULL DEFAULT 'IN_REPAIR',
    "costGbp" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "previousStatus" TEXT NOT NULL,
    "gradeBefore" TEXT NOT NULL,
    "gradeAfter" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RepairItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "RepairItem_repairId_idx" ON "RepairItem"("repairId");
CREATE INDEX "RepairItem_stockUnitId_idx" ON "RepairItem"("stockUnitId");
ALTER TABLE "RepairItem" ADD CONSTRAINT "RepairItem_repairId_fkey" FOREIGN KEY ("repairId") REFERENCES "Repair"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RepairItem" ADD CONSTRAINT "RepairItem_stockUnitId_fkey" FOREIGN KEY ("stockUnitId") REFERENCES "StockUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
