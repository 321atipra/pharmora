import { Injectable, NotFoundException } from '@nestjs/common';
import { StoreSettings } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StoreSettingsDto } from './settings.dto';

const STORE_ID = 1;

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getStore(): Promise<StoreSettings> {
    const store = await this.prisma.storeSettings.findUnique({
      where: { id: STORE_ID },
    });
    if (!store) {
      throw new NotFoundException('Store details are not set up yet.');
    }
    return store;
  }

  /** Days before expiry that count as near expiry (90 until the store is set up). */
  async nearExpiryDays(): Promise<number> {
    const store = await this.prisma.storeSettings.findUnique({
      where: { id: STORE_ID },
      select: { nearExpiryDays: true },
    });
    return store?.nearExpiryDays ?? 90;
  }

  async invoicePrefix(): Promise<string> {
    const store = await this.prisma.storeSettings.findUnique({
      where: { id: STORE_ID },
      select: { invoicePrefix: true },
    });
    return store?.invoicePrefix ?? 'INV';
  }

  saveStore(dto: StoreSettingsDto): Promise<StoreSettings> {
    const data = {
      ...dto,
      ownerName: dto.ownerName?.trim() || null,
      pharmacistName: dto.pharmacistName?.trim() || null,
      pharmacistRegNo: dto.pharmacistRegNo?.trim() || null,
    };
    return this.prisma.storeSettings.upsert({
      where: { id: STORE_ID },
      update: data,
      create: { id: STORE_ID, ...data },
    });
  }
}
