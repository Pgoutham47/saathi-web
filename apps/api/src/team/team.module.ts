import { Module } from '@nestjs/common';
import { ConsentModule } from '../consent/consent.module.js';
import { IncomeModule } from '../income/income.module.js';
import { InterviewModule } from '../interview/interview.module.js';
import { UsersModule } from '../users/users.module.js';
import { ClaudeDetective, type Detective } from './income-detective/detective.js';
import { TeamController } from './team.controller.js';
import { DETECTIVE, TeamService } from './team.service.js';
import { teamOn } from './team-mode.js';

/** Claude when the team is on (TEAM_MODE, see team-mode.ts); otherwise the team is off and the screen says so. */
export function chooseDetective(env: NodeJS.ProcessEnv = process.env): Detective | null {
  return teamOn(env) ? new ClaudeDetective() : null;
}

/**
 * The agent team (Dec 2026): agents that work on an application in order and advise the owner and helper.
 * Built so far: the income detective.
 */
@Module({
  imports: [ConsentModule, IncomeModule, InterviewModule, UsersModule],
  controllers: [TeamController],
  providers: [TeamService, { provide: DETECTIVE, useFactory: () => chooseDetective() }],
  exports: [TeamService],
})
export class TeamModule {}
