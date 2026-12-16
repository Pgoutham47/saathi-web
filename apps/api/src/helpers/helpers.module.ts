import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { ConsentModule } from '../consent/consent.module.js';
import { UsersModule } from '../users/users.module.js';
import { ActingSessions } from './acting-session.js';
import { HelperReportsController } from './helper-reports.controller.js';
import { HelperReportsService } from './helper-reports.service.js';
import { ActingController, HelpersController } from './helpers.controller.js';
import { HelpersService } from './helpers.service.js';

/** Phase 6: helpers who apply for someone with their yes, and "acting for" an applicant (helpers and group leaders). */
@Module({
  imports: [AuthModule, ConsentModule, UsersModule],
  controllers: [HelperReportsController, HelpersController, ActingController],
  providers: [HelpersService, HelperReportsService, ActingSessions],
  exports: [ActingSessions],
})
export class HelpersModule {}
