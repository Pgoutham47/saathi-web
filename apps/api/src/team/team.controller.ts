import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Throttle, minutes } from '@nestjs/throttler';
import { z } from 'zod';
import type { User } from '../users/user.js';
import { TeamService } from './team.service.js';

const answerSchema = z.object({ answer: z.string().trim().min(1).max(500) });

/** The agent team's work on one application: what it found, and its questions for the owner. */
@Controller('applications/:id/team')
export class TeamController {
  constructor(private readonly team: TeamService) {}

  @Get()
  get(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.team.view(id, user);
  }

  @Post('questions/:questionId')
  @HttpCode(200)
  answer(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('questionId', { schema: z.string().regex(/^a\d{1,3}$/) }) questionId: string,
    @Body({ schema: answerSchema }) body: z.infer<typeof answerSchema>,
  ) {
    return this.team.answer(id, user, questionId, body.answer);
  }

  /** Each run calls Claude, so not too often. */
  @Post('rerun')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: minutes(10) } })
  rerun(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.team.rerun(id, user);
  }
}
