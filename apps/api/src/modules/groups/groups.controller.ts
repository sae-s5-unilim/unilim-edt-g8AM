import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import {
  createGroupSchema,
  createPromotionSchema,
  createSubgroupSchema,
  includeArchivedQuerySchema,
  updateGroupSchema,
  updatePromotionSchema,
  updateSubgroupSchema,
  type CreateGroup,
  type CreatePromotion,
  type Group,
  type IncludeArchivedQuery,
  type Promotion,
  type Subgroup,
  type UpdateGroup,
  type UpdatePromotion,
  type UpdateSubgroup,
} from '@unilim-edt/shared';
import type { z } from 'zod';
import { Roles } from '../../common/auth/roles.decorator';
import { IdPipe } from '../../common/http/id.pipe';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe';
import { GroupsService } from './groups.service';

@Controller()
export class GroupsController {
  constructor(private readonly groups: GroupsService) {}

  /** Promotions d'une année, avec leurs groupes et sous-groupes. */
  @Get('years/:yearId/promotions')
  listPromotions(
    @Param('yearId', IdPipe) yearId: number,
    @Query(new ZodValidationPipe(includeArchivedQuerySchema)) query: IncludeArchivedQuery,
  ): Promise<Promotion[]> {
    return this.groups.listPromotions(yearId, query.includeArchived);
  }

  @Post('years/:yearId/promotions')
  @Roles('ADMIN')
  createPromotion(
    @Param('yearId', IdPipe) yearId: number,
    @Body(new ZodValidationPipe(createPromotionSchema)) body: CreatePromotion,
  ): Promise<Promotion> {
    return this.groups.createPromotion(yearId, body);
  }

  @Get('promotions/:id')
  getPromotion(
    @Param('id', IdPipe) id: number,
    @Query(new ZodValidationPipe(includeArchivedQuerySchema)) query: IncludeArchivedQuery,
  ): Promise<Promotion> {
    return this.groups.getPromotion(id, query.includeArchived);
  }

  @Patch('promotions/:id')
  @Roles('ADMIN')
  updatePromotion(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(updatePromotionSchema)) body: UpdatePromotion,
  ): Promise<Promotion> {
    return this.groups.updatePromotion(id, body);
  }

  @Delete('promotions/:id')
  @Roles('ADMIN')
  @HttpCode(204)
  removePromotion(@Param('id', IdPipe) id: number): Promise<void> {
    return this.groups.removePromotion(id);
  }

  @Post('promotions/:id/groups')
  @Roles('ADMIN')
  createGroup(
    @Param('id', IdPipe) promotionId: number,
    @Body(new ZodValidationPipe(createGroupSchema)) body: CreateGroup,
  ): Promise<Group> {
    return this.groups.createGroup(promotionId, body);
  }

  @Get('groups/:id')
  getGroup(
    @Param('id', IdPipe) id: number,
    @Query(new ZodValidationPipe(includeArchivedQuerySchema)) query: IncludeArchivedQuery,
  ): Promise<Group> {
    return this.groups.getGroup(id, query.includeArchived);
  }

  @Get('subgroups/:id')
  getSubgroup(@Param('id', IdPipe) id: number): Promise<Subgroup> {
    return this.groups.getSubgroup(id);
  }

  @Patch('groups/:id')
  @Roles('ADMIN')
  updateGroup(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(updateGroupSchema)) body: UpdateGroup,
  ): Promise<Group> {
    return this.groups.updateGroup(id, body);
  }

  @Delete('groups/:id')
  @Roles('ADMIN')
  @HttpCode(204)
  removeGroup(@Param('id', IdPipe) id: number): Promise<void> {
    return this.groups.removeGroup(id);
  }

  @Post('groups/:id/subgroups')
  @Roles('ADMIN')
  createSubgroup(
    @Param('id', IdPipe) groupId: number,
    @Body(new ZodValidationPipe(createSubgroupSchema)) body: z.output<typeof createSubgroupSchema>,
  ): Promise<Subgroup> {
    return this.groups.createSubgroup(groupId, body);
  }

  @Patch('subgroups/:id')
  @Roles('ADMIN')
  updateSubgroup(
    @Param('id', IdPipe) id: number,
    @Body(new ZodValidationPipe(updateSubgroupSchema)) body: UpdateSubgroup,
  ): Promise<Subgroup> {
    return this.groups.updateSubgroup(id, body);
  }

  @Delete('subgroups/:id')
  @Roles('ADMIN')
  @HttpCode(204)
  removeSubgroup(@Param('id', IdPipe) id: number): Promise<void> {
    return this.groups.removeSubgroup(id);
  }
}
