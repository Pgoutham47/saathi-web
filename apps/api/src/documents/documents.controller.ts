import { BadRequestException, Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle, minutes } from '@nestjs/throttler';
import { z } from 'zod';
import { DOCUMENT_KINDS } from '../db/schema.js';
import type { User } from '../users/user.js';
import { DocumentsService } from './documents.service.js';
import { MAX_FILE_BYTES } from './file-check.js';

// `masked`: the phone covered the first 8 Aadhaar digits on the photo before sending it (required for an Aadhaar photo).
const uploadSchema = z.object({ kind: z.enum(DOCUMENT_KINDS), masked: z.enum(['true', 'false']).optional() });

/** The part of an upload we use. */
interface UploadedDocument {
  buffer: Buffer;
  size: number;
}

@Controller('applications/:id/documents')
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Get()
  list(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.documents.list(id, user);
  }

  /**
   * One photo or PDF (field `file`) and what the applicant says it is (field `kind`). A rejected document comes back with the reason.
   * An Aadhaar photo also needs `masked=true`: the first 8 digits were covered on the phone, so the whole number never reaches Saathi.
   */
  @Post()
  @Throttle({ default: { limit: 20, ttl: minutes(1) } })
  // A little above the limit, so a slightly-too-big file gets the plain reason instead of an error.
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_FILE_BYTES + 2 * 1024 * 1024, files: 1, fields: 4 } }))
  upload(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: uploadSchema }) body: z.infer<typeof uploadSchema>,
    @UploadedFile() file: UploadedDocument | undefined,
  ) {
    if (!file?.buffer?.length) throw new BadRequestException('Add a photo or a file.');
    return this.documents.upload(id, user, body.kind, file.buffer, { masked: body.masked === 'true' });
  }

  @Post(':documentId/reuse')
  @Throttle({ default: { limit: 20, ttl: minutes(1) } })
  reuse(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Param('documentId', ParseUUIDPipe) documentId: string) {
    return this.documents.reuse(id, user, documentId);
  }

  @Delete(':documentId')
  remove(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Param('documentId', ParseUUIDPipe) documentId: string) {
    return this.documents.remove(id, user, documentId);
  }
}
