import { Body, ConflictException, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { z } from 'zod';
import { LANGUAGES } from '../db/schema.js';
import type { User } from '../users/user.js';
import { ConsentService } from './consent.service.js';
import { CURRENT_NOTICE_VERSION, getNotice } from './notice.js';

const languageQuery = z.object({ language: z.enum(LANGUAGES).default('en') });
const giveSchema = z.object({ noticeVersion: z.string().max(40), language: z.enum(LANGUAGES) });

@Controller('consent')
export class ConsentController {
  constructor(private readonly consent: ConsentService) {}

  /** The current privacy notice, in the asked language. Public: shown before anyone signs in. */
  @Public()
  @Get('notice')
  notice(@Query({ schema: languageQuery }) query: z.infer<typeof languageQuery>) {
    return getNotice(query.language);
  }

  /** Agree to the notice. The version must be the current one, so nobody agrees to a text they didn't see. */
  @Post()
  @HttpCode(200)
  async give(@CurrentUser() user: User, @Body({ schema: giveSchema }) body: z.infer<typeof giveSchema>) {
    if (body.noticeVersion !== CURRENT_NOTICE_VERSION) {
      throw new ConflictException({ message: 'The notice has changed. Please read it again.', currentVersion: CURRENT_NOTICE_VERSION });
    }
    const row = await this.consent.give(user.id, body.language);
    return { ok: true, noticeVersion: row.noticeVersion, givenAt: row.givenAt };
  }

  @Post('withdraw')
  @HttpCode(200)
  async withdraw(@CurrentUser() user: User) {
    return { withdrawn: await this.consent.withdraw(user.id) };
  }
}
