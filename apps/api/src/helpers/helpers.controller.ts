import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Throttle, minutes } from '@nestjs/throttler';
import { z } from 'zod';
import { accountKey } from '../auth/throttle.js';
import { LANGUAGES } from '../db/schema.js';
import { phoneSchema } from '../groups/groups.schemas.js';
import type { User } from '../users/user.js';
import { ActingSessions } from './acting-session.js';
import { HelpersService } from './helpers.service.js';

const requestSchema = z.object({ phone: phoneSchema });
const verifySchema = z.object({ phone: phoneSchema, code: z.string().max(12), name: z.string().trim().min(1).max(80).optional(), language: z.enum(LANGUAGES).default('en') });

@Controller('helpers')
export class HelpersController {
  constructor(private readonly helpers: HelpersService) {}

  // The helper's side

  @Get('clients')
  clients(@CurrentUser() user: User) {
    return this.helpers.clients(user);
  }

  /** Asks to help the person with this phone: a code goes to their phone. */
  @Post('clients')
  @HttpCode(202)
  @Throttle({ default: { limit: 10, ttl: minutes(15) }, account: { limit: 3, ttl: minutes(15), getTracker: accountKey } })
  request(@CurrentUser() user: User, @Body({ schema: requestSchema }) body: z.infer<typeof requestSchema>) {
    return this.helpers.request(user, body.phone);
  }

  @Post('clients/verify')
  @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: minutes(15) } })
  verify(@CurrentUser() user: User, @Body({ schema: verifySchema }) body: z.infer<typeof verifySchema>) {
    return this.helpers.verify(user, body.phone, body.code, body.name, body.language);
  }

  @Post('clients/:linkId/act')
  @HttpCode(200)
  act(@CurrentUser() user: User, @Param('linkId', ParseUUIDPipe) linkId: string) {
    return this.helpers.act(user, linkId);
  }

  // The applicant's side

  @Get('mine')
  mine(@CurrentUser() user: User) {
    return this.helpers.mine(user);
  }

  @Post('mine/:linkId/approve')
  @HttpCode(200)
  approve(@CurrentUser() user: User, @Param('linkId', ParseUUIDPipe) linkId: string) {
    return this.helpers.approve(user, linkId);
  }

  @Delete('mine/:linkId')
  remove(@CurrentUser() user: User, @Param('linkId', ParseUUIDPipe) linkId: string) {
    return this.helpers.remove(user, linkId);
  }
}

/** Whether this browser is acting for an applicant, and stopping it. */
@Controller('acting')
export class ActingController {
  constructor(private readonly acting: ActingSessions) {}

  @Get()
  current(@CurrentUser() user: User) {
    return this.acting.current(user);
  }

  @Post('stop')
  @HttpCode(200)
  stop(@CurrentUser() user: User) {
    return this.acting.stop(user);
  }
}
