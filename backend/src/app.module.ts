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
    AuthModule,
    CategoryModule,
    CompositionModule,
    PackUnitModule,
    MedicineModule,
  ],
  controllers: [AppController],
  // every route needs a login token unless marked @Public()
  providers: [{ provide: APP_GUARD, useClass: JwtAuthGuard }],
})
export class AppModule {}
