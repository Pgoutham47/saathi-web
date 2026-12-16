import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Throttle, minutes } from '@nestjs/throttler';
import { z } from 'zod';
import type { User } from '../../users/user.js';
import { EscapeService } from './escape.service.js';

const answerSchema = z.object({ answer: z.string().trim().min(1).max(500) });

/** The moneylender escape plan for one application, and its questions for the owner. */
@Controller('applications/:id/team/moneylender-escape')
export class EscapeController {
  constructor(private readonly escape: EscapeService) {}

  @Get()
  get(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.escape.view(id, user);
  }

  @Post('questions/:questionId')
  @HttpCode(200)
  answer(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('questionId', { schema: z.string().regex(/^a\d{1,3}$/) }) questionId: string,
    @Body({ schema: answerSchema }) body: z.infer<typeof answerSchema>,
  ) {
    return this.escape.answer(id, user, questionId, body.answer);
  }

  /** Each run calls Claude, so not too often. */
  @Post('rerun')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: minutes(10) } })
  rerun(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.escape.rerun(id, user);
  }
}
