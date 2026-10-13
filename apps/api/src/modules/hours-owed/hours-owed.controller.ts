import { Controller, Get, Put, Body, Param, ParseIntPipe } from '@nestjs/common';
import { HoursOwedService } from './hours-owed.service';
import type { UpdateHoursOwed } from '@unilim-edt/shared';

@Controller('years/:yearId/hours-owed')
export class HoursOwedController {
  constructor(private readonly hoursOwedService: HoursOwedService) {}

  @Get()
  async getByYear(@Param('yearId', ParseIntPipe) yearId: number) {
    return this.hoursOwedService.getByYear(yearId);
  }

  @Put()
  async update(
    @Param('yearId', ParseIntPipe) yearId: number,
    @Body() data: UpdateHoursOwed,
  ) {
    return this.hoursOwedService.update(yearId, data);
  }
}
