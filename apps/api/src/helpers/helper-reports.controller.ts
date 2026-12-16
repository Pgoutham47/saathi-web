import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Throttle, minutes } from '@nestjs/throttler';
import type { User } from '../users/user.js';
import { reportSchema, type ReportBody } from './helper-reports.rules.js';
import { HelperReportsService } from './helper-reports.service.js';

/** "Did a helper ask you for money? Tell us": the owner's report, and the admin's list of reports. */
@Controller('helpers/reports')
export class HelperReportsController {
  constructor(private readonly reports: HelperReportsService) {}

  // The owner's side

  @Get('options')
  options(@CurrentUser() user: User) {
    return this.reports.options(user);
  }

  @Post()
  @HttpCode(201)
  @Throttle({ default: { limit: 10, ttl: minutes(15) } })
  report(@CurrentUser() user: User, @Body({ schema: reportSchema }) body: ReportBody) {
    return this.reports.report(user, body);
  }

  // The admin's side

  @Get()
  list(@CurrentUser() user: User) {
    return this.reports.list(user);
  }

  @Post(':id/check')
  @HttpCode(200)
  check(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.reports.check(user, id);
  }

  @Post(':id/pause')
  @HttpCode(200)
  pause(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.reports.pause(user, id);
  }

  @Post(':id/resume')
  @HttpCode(200)
  resume(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.reports.resume(user, id);
  }
}
