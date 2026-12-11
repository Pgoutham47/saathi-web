import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { requireRole } from '../auth/require-role.js';
import type { User } from '../users/user.js';
import { ReadinessService } from './readiness.service.js';

/** The readiness score with its reasons: for the applicant's own application, and on the officer's file view. */
@Controller()
export class ReadinessController {
  constructor(private readonly readiness: ReadinessService) {}

  @Get('applications/:id/readiness')
  applicant(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    requireRole(user, 'applicant');
    return this.readiness.forApplicant(id, user);
  }

  @Get('desk/files/:fileId/readiness')
  officer(@CurrentUser() user: User, @Param('fileId', ParseUUIDPipe) fileId: string) {
    requireRole(user, 'lender', 'agency');
    return this.readiness.forOfficer(fileId, user);
  }
}
