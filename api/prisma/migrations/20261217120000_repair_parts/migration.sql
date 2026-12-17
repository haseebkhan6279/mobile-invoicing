-- Repair parts price list and the parts fitted per repaired unit.
ALTER TABLE "RepairItem" ADD COLUMN "labourGbp" DOUBLE PRECISION NOT NULL DEFAULT 0;

CREATE TABLE "RepairPart" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "costGbp" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RepairPart_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RepairPart_name_key" ON "RepairPart"("name");

CREATE TABLE "RepairItemPart" (
    "id" TEXT NOT NULL,
    "repairItemId" TEXT NOT NULL,
    "partId" TEXT,
    "name" TEXT NOT NULL,
    "costGbp" DOUBLE PRECISION NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "RepairItemPart_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "RepairItemPart_repairItemId_idx" ON "RepairItemPart"("repairItemId");
ALTER TABLE "RepairItemPart" ADD CONSTRAINT "RepairItemPart_repairItemId_fkey" FOREIGN KEY ("repairItemId") REFERENCES "RepairItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RepairItemPart" ADD CONSTRAINT "RepairItemPart_partId_fkey" FOREIGN KEY ("partId") REFERENCES "RepairPart"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Common parts to start with; prices are edited on the Repair parts page.
INSERT INTO "RepairPart" ("id", "name", "costGbp", "sortOrder") VALUES
  ('rp_battery', 'Battery', 0, 10),
  ('rp_screen', 'Screen', 0, 20),
  ('rp_back_glass', 'Back glass', 0, 30),
  ('rp_charging_port', 'Charging port', 0, 40),
  ('rp_camera', 'Camera', 0, 50),
  ('rp_speaker', 'Speaker', 0, 60);
