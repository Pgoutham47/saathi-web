import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ConsentModule } from '../../consent/consent.module.js';
import { IncomeModule } from '../../income/income.module.js';
import { InterviewModule } from '../../interview/interview.module.js';
import { UsersModule } from '../../users/users.module.js';
import { EscapeChangesInterceptor } from './escape-changes.interceptor.js';
import { EscapeController } from './escape.controller.js';
import { ESCAPE_PLANNER, EscapeService } from './escape.service.js';
import { ClaudePlanner, type Planner } from './planner.js';

/** Claude when it is on (AGENT_MODE=claude, or an ANTHROPIC_API_KEY); otherwise the agent is off and the screen says so. */
export function choosePlanner(env: NodeJS.ProcessEnv = process.env): Planner | null {
  if (env.AGENT_MODE === 'scripted') return null;
  if (env.AGENT_MODE === 'claude' || env.ANTHROPIC_API_KEY) return new ClaudePlanner();
  return null;
}

/** Agent 2 of the team: the moneylender escape. */
@Module({
  imports: [ConsentModule, IncomeModule, InterviewModule, UsersModule],
  controllers: [EscapeController],
  providers: [
    EscapeService,
    { provide: ESCAPE_PLANNER, useFactory: () => choosePlanner() },
    { provide: APP_INTERCEPTOR, useClass: EscapeChangesInterceptor },
  ],
  exports: [EscapeService],
})
export class MoneylenderEscapeModule {}
