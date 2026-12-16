import { Body, ConflictException, Controller, Get, HttpCode, Post, Put, Query } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { z } from 'zod';
import { aiFeatures } from '../config/ai.js';
import { LANGUAGES } from '../db/schema.js';
import type { User } from '../users/user.js';
import { ConsentService } from './consent.service.js';
import { CURRENT_NOTICE_VERSION, getNotice } from './notice.js';

const languageQuery = z.object({ language: z.enum(LANGUAGES).default('en') });
/** `ai`: the separate, optional yes to AI (data sent to the USA). Left out or false: AI stays off. */
const giveSchema = z.object({ noticeVersion: z.string().max(40), language: z.enum(LANGUAGES), ai: z.boolean().optional() });
const aiSchema = z.object({ allow: z.boolean() });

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
    if (body.ai) await this.consent.allowAi(user.id, body.language);
    return { ok: true, noticeVersion: row.noticeVersion, givenAt: row.givenAt, ai: await this.consent.aiAllowed(user.id) };
  }

  /** The person's yes to AI, and what this server would use it for. Closed to helpers, like every consent route. */
  @Get('ai')
  async ai(@CurrentUser() user: User) {
    return { allowed: await this.consent.aiAllowed(user.id), features: aiFeatures() };
  }

  /** Turn AI on or off for yourself. On needs your live agreement to the current notice. */
  @Put('ai')
  async setAi(@CurrentUser() user: User, @Body({ schema: aiSchema }) body: z.infer<typeof aiSchema>) {
    if (body.allow) {
      if (!(await this.consent.current(user.id))) throw new ConflictException('consent-required');
      await this.consent.allowAi(user.id, user.language);
    } else await this.consent.stopAi(user.id);
    return { allowed: await this.consent.aiAllowed(user.id), features: aiFeatures() };
  }

  @Post('withdraw')
  @HttpCode(200)
  async withdraw(@CurrentUser() user: User) {
    return { withdrawn: await this.consent.withdraw(user.id) };
  }
}
