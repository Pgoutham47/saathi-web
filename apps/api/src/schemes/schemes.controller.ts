import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import { requireRole } from '../auth/require-role.js';
import { FACTS } from '../profile/facts.js';
import type { User } from '../users/user.js';
import { SchemesService } from './schemes.service.js';

const dataSchema = z.object({ data: z.unknown() });
const approveSchema = z.object({
  /** The checker confirms they compared every condition with its source. */
  checkedAgainstSources: z.literal(true),
  note: z.string().trim().max(2000).optional(),
});
const rejectSchema = z.object({ note: z.string().trim().min(3).max(2000) });

/** Admin screens: write scheme rules, send them for checking, and check other admins' work. */
@Controller('admin/schemes')
export class SchemesAdminController {
  constructor(private readonly schemes: SchemesService) {}

  @Get()
  list(@CurrentUser() user: User) {
    requireRole(user, 'admin');
    return this.schemes.listVersions();
  }

  /** The answers a rule can check, for the rule form: each with its question and, for a choice, its options (in English). */
  @Get('facts')
  facts(@CurrentUser() user: User) {
    requireRole(user, 'admin');
    return FACTS.filter((f) => !f.informational).map((f) => ({
      key: f.key,
      kind: f.kind,
      question: f.question.en,
      unit: f.unit,
      options: f.options?.map((o) => ({ value: o.value, label: o.label.en })),
    }));
  }

  @Get('versions/:id')
  get(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    requireRole(user, 'admin');
    return this.schemes.getVersion(id);
  }

  @Post('versions')
  create(@CurrentUser() user: User, @Body({ schema: dataSchema }) body: z.infer<typeof dataSchema>) {
    requireRole(user, 'admin');
    return this.schemes.createDraft(body.data, user.id);
  }

  @Put('versions/:id')
  update(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: dataSchema }) body: z.infer<typeof dataSchema>) {
    requireRole(user, 'admin');
    return this.schemes.updateDraft(id, body.data, user.id);
  }

  @Delete('versions/:id')
  remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    requireRole(user, 'admin');
    return this.schemes.deleteDraft(id, user.id);
  }

  @Post('versions/:id/submit')
  submit(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    requireRole(user, 'admin');
    return this.schemes.submit(id, user.id);
  }

  @Post('versions/:id/approve')
  approve(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: approveSchema }) body: z.infer<typeof approveSchema>) {
    requireRole(user, 'admin');
    return this.schemes.approve(id, user.id, body.note);
  }

  @Post('versions/:id/reject')
  reject(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: rejectSchema }) body: z.infer<typeof rejectSchema>) {
    requireRole(user, 'admin');
    return this.schemes.reject(id, user.id, body.note);
  }
}
