import { Module } from '@nestjs/common';
import { ConsentModule } from '../../consent/consent.module.js';
import { InterviewModule } from '../../interview/interview.module.js';
import { LendingModule } from '../../lending/lending.module.js';
import { SchemesModule } from '../../schemes/schemes.module.js';
import { UsersModule } from '../../users/users.module.js';
import { ClaudeCoach, type Coach } from './coach.js';
import { NeverGiveUpController } from './never-give-up.controller.js';
import { NEVER_GIVE_UP, NeverGiveUpService } from './never-give-up.service.js';
import { teamOn } from '../team-mode.js';

/** Claude when the team is on (TEAM_MODE, see team-mode.ts); otherwise the agent is off and the screen says so. */
export function chooseCoach(env: NodeJS.ProcessEnv = process.env): Coach | null {
  return teamOn(env) ? new ClaudeCoach() : null;
}

/** Agent 4 of the team: never give up. Advises the owner after a file is sent back or rejected. */
@Module({
  imports: [ConsentModule, InterviewModule, LendingModule, SchemesModule, UsersModule],
  controllers: [NeverGiveUpController],
  providers: [NeverGiveUpService, { provide: NEVER_GIVE_UP, useFactory: () => chooseCoach() }],
  exports: [NeverGiveUpService],
})
export class NeverGiveUpModule {}
