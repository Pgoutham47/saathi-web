import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Throttle, minutes } from '@nestjs/throttler';
import type { User } from '../../users/user.js';
import { BankManagerService } from './bank-manager.service.js';

/** The mock bank manager's practice review of one application file. */
@Controller('applications/:id/team/bank-manager')
export class BankManagerController {
  constructor(private readonly manager: BankManagerService) {}

  @Get()
  get(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.manager.view(id, user);
  }

  /** Each run calls Claude, so not too often. */
  @Post('rerun')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: minutes(10) } })
  rerun(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.manager.rerun(id, user);
  }
}
