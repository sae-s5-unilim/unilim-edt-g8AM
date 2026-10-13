import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { UpdateHoursOwed } from '@unilim-edt/shared';

@Injectable()
export class HoursOwedService {
  constructor(private readonly prisma: PrismaService) {}

  async getByYear(yearId: number) {
    let hoursOwed = await this.prisma.hoursOwed.findUnique({
      where: { yearId }
    });

    if (!hoursOwed) {
      // Valeurs par défaut si non configuré pour cette année
      hoursOwed = {
        id: 0,
        yearId,
        referenceHourType: 'TD',
        cmCoefficient: 1.5,
        tdCoefficient: 1.0,
        tpCoefficient: 0.5
      };
    }
    return hoursOwed;
  }

  async update(yearId: number, data: UpdateHoursOwed) {
    return this.prisma.hoursOwed.upsert({
      where: { yearId },
      update: data,
      create: {
        ...data,
        yearId
      },
    });
  }
}
