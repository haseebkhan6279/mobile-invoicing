import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { PrismaModule } from "./prisma/prisma.module";
import { UsersModule } from "./users/users.module";
import { RolesModule } from "./roles/roles.module";
import { AuthModule } from "./auth/auth.module";
import { LookupsModule } from "./lookups/lookups.module";
import { CustomersModule } from "./customers/customers.module";
import { InvoicesModule } from "./invoices/invoices.module";
import { PurchaseOrdersModule } from "./purchase-orders/purchase-orders.module";
import { StockModule } from "./stock/stock.module";
import { SuppliersModule } from "./suppliers/suppliers.module";
import { RmaModule } from "./rma/rma.module";
import { ShipmentsModule } from "./shipments/shipments.module";
import { RepairsModule } from "./repairs/repairs.module";
import { SearchModule } from "./search/search.module";
import { ActivityLogsModule } from "./activity-logs/activity-logs.module";
import { AttachmentsModule } from "./attachments/attachments.module";
import { HealthController } from "./health.controller";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    UsersModule,
    RolesModule,
    AuthModule,
    LookupsModule,
    CustomersModule,
    InvoicesModule,
    PurchaseOrdersModule,
    StockModule,
    SuppliersModule,
    RmaModule,
    ShipmentsModule,
    RepairsModule,
    SearchModule,
    ActivityLogsModule,
    AttachmentsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
