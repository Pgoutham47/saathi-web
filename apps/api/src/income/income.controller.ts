import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle, minutes } from '@nestjs/throttler';
import { z } from 'zod';
import { INCOME_PHOTO_KINDS } from '../db/schema.js';
import type { User } from '../users/user.js';
import { IncomeService, MAX_FILE_BYTES, type UploadedFileData } from './income.service.js';

const addSchema = z.object({
  kind: z.enum(['statement', 'photo']),
  photoKind: z.enum(INCOME_PHOTO_KINDS).optional(),
  password: z.string().max(100).optional(),
  passbookLast4: z
    .string()
    .regex(/^\d{4}$/)
    .optional()
    .or(z.literal('').transform(() => undefined)),
});

/** Proof of income for one application: statements and photos in, the income summary out. */
@Controller('applications/:id/income')
export class IncomeController {
  constructor(private readonly income: IncomeService) {}

  /** The income summary (monthly income, weakest month, trust level and reasons, safe amounts) and the files. */
  @Get()
  get(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.income.view(id, user);
  }

  /** Upload one file (multipart field "file"). A PDF password, if any, is used to open it and then forgotten. */
  @Post('documents')
  @HttpCode(201)
  @Throttle({ default: { limit: 30, ttl: minutes(1) } })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 10 } }))
  add(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: UploadedFileData | undefined,
    @Body({ schema: addSchema }) body: z.infer<typeof addSchema>,
  ) {
    return this.income.add(id, user, file, body);
  }

  /** The file itself, for the applicant to look at again. */
  @Post('expenses')
  @HttpCode(200)
  expenses(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: z.object({ amount: z.number().int().min(0).max(100_000_000) }) }) body: { amount: number }) {
    return this.income.expenses(id, user, body.amount);
  }

  @Get('documents/:docId/file')
  async file(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Param('docId', ParseUUIDPipe) docId: string) {
    const file = await this.income.file(id, user, docId);
    return new StreamableFile(file.content, {
      type: file.mimeType,
      disposition: `inline; filename="${file.fileName.replace(/[^\w.-]/g, '_')}"`,
      length: file.content.length,
    });
  }

  @Delete('documents/:docId')
  remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Param('docId', ParseUUIDPipe) docId: string) {
    return this.income.remove(id, user, docId);
  }
}
