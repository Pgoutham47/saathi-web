import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { ConsentModule } from '../consent/consent.module.js';
import { UsersModule } from '../users/users.module.js';
import { ActingSessions } from './acting-session.js';
import { ActingController, HelpersController } from './helpers.controller.js';
import { HelpersService } from './helpers.service.js';

/** Phase 6: helpers who apply for someone with their yes, and "acting for" an applicant (helpers and group leaders). */
@Module({
  imports: [AuthModule, ConsentModule, UsersModule],
  controllers: [HelpersController, ActingController],
  providers: [HelpersService, ActingSessions],
  exports: [ActingSessions],
})
export class HelpersModule {}
