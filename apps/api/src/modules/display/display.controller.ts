import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import {
  updateLabelSchema,
  type CourseTypeStyle,
  type Label,
  type UpdateLabel,
} from '@unilim-edt/shared';
import { Roles } from '../../common/auth/roles.decorator';
import { IdPipe } from '../../common/http/id.pipe';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { PrismaService } from '../../prisma/prisma.service';

/** Réglages d'affichage : libellés personnalisables et couleurs des types de cours. */
@Controller()
export class DisplayController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('labels')
  labels(): Promise<Label[]> {
    return this.prisma.label.findMany({ orderBy: { id: 'asc' } });
  }

  @Patch('labels/:id')
  @Roles('ADMIN')
  updateLabel(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(updateLabelSchema)) body: UpdateLabel,
  ): Promise<Label> {
    return this.prisma.label.update({
      where: { id },
      data: { customName: body.customName || null },
    });
  }

  @Get('course-type-styles')
  courseTypeStyles(): Promise<CourseTypeStyle[]> {
    return this.prisma.courseTypeStyle.findMany({ orderBy: { position: 'asc' } });
  }
}
