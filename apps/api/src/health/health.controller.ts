import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { Public } from '../common/auth/public.decorator';
import { PrismaService } from '../prisma/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /** Indique si l'API tourne et si la base de données répond. */
  @Public()
  @Get()
  async check(): Promise<{ status: 'ok'; database: 'ok' }> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException('Base de données injoignable');
    }
    return { status: 'ok', database: 'ok' };
  }
}
