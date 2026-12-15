import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { CategoryModule } from './category/category.module';
import { CompositionModule } from './composition/composition.module';
import { MedicineModule } from './medicine/medicine.module';
import { PackUnitModule } from './pack-unit/pack-unit.module';
import { PrismaModule } from './prisma/prisma.module';
import { AuditModule } from './audit/audit.module';
import { CustomerModule } from './customer/customer.module';
import { DoctorModule } from './doctor/doctor.module';
import { NotificationModule } from './notification/notification.module';
import { PurchaseOrderModule } from './purchase-order/purchase-order.module';
import { ReportModule } from './report/report.module';
import { SalesModule } from './sales/sales.module';
import { SettingsModule } from './settings/settings.module';
import { StaffModule } from './staff/staff.module';
import { StockInModule } from './stock-in/stock-in.module';
import { StockModule } from './stock/stock.module';
import { SupplierModule } from './supplier/supplier.module';
import { LookupModule } from './lookup/lookup.module';

@Module({
  imports: [
    // development reads .env (local database); NODE_ENV=production reads
    // .env.production (Neon). Variables set by the host always win.
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath:
        process.env.NODE_ENV === 'production' ? '.env.production' : '.env',
    }),
    PrismaModule,
    LookupModule,
    AuthModule,
    CategoryModule,
    CompositionModule,
    PackUnitModule,
    MedicineModule,
    SettingsModule,
    SupplierModule,
    CustomerModule,
    DoctorModule,
    StaffModule,
    PurchaseOrderModule,
    StockInModule,
    StockModule,
    SalesModule,
    NotificationModule,
    ReportModule,
    AuditModule,
  ],
  controllers: [AppController],
  // every route needs a login token unless marked @Public()
  providers: [{ provide: APP_GUARD, useClass: JwtAuthGuard }],
})
export class AppModule {}
