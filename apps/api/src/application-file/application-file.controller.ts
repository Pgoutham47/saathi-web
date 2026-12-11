import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import type { User } from '../users/user.js';
import { ApplicationFileService } from './application-file.service.js';

const approveSchema = z.object({ digest: z.string().regex(/^[0-9a-f]{64}$/) });
const sendSchema = z.object({ code: z.string().trim().max(12).optional() });
const udyamSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('registered'), number: z.string().trim().min(1).max(40) }),
  z.object({ status: z.literal('not_registered') }),
]);

@Controller('applications/:id')
export class ApplicationFileController {
  constructor(private readonly files: ApplicationFileService) {}

  /** The whole application file, in the applicant's language, with its digest and whether it is approved. */
  @Get('file')
  file(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.files.view(id, user);
  }

  /** "Yes, this is correct": approves the file whose digest the applicant was shown. */
  @Post('file/approve')
  @HttpCode(200)
  approve(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: approveSchema }) body: z.infer<typeof approveSchema>) {
    return this.files.approve(id, user, body.digest);
  }

  /**
   * Sends the approved file. Refused (409) without the applicant's yes to the file as it is now. A helper also needs the
   * code sent to the applicant's phone for this send (403 without it, 401 if wrong).
   */
  @Post('file/send')
  @HttpCode(200)
  @Throttle({ default: { limit: 20, ttl: 15 * 60_000 } })
  send(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: sendSchema }) body: z.infer<typeof sendSchema>) {
    return this.files.send(id, user, body.code);
  }

  /** A helper asks for the applicant's code before sending. */
  @Post('file/send-code')
  @HttpCode(200)
  // Each new code allows 5 guesses: 3 codes per 15 minutes keeps guessing hopeless.
  @Throttle({ default: { limit: 3, ttl: 15 * 60_000 } })
  sendCode(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.files.sendCode(id, user);
  }

  /** Steps for applying on JanSamarth, the PMEGP portal or the scheme's site, with the same details. */
  @Get('portal')
  portal(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.files.portal(id, user);
  }

  @Get('udyam')
  udyam(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.files.udyam(id, user);
  }

  @Put('udyam')
  saveUdyam(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: udyamSchema }) body: z.infer<typeof udyamSchema>) {
    return this.files.saveUdyam(id, user, body.status, body.status === 'registered' ? body.number : undefined);
  }
}
