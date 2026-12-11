import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser } from '@nestjs/authentication';
import { requireRole } from '../auth/require-role.js';
import type { User } from '../users/user.js';
import { AgentRunner } from './agent-runner.service.js';
import { AgentTasksService } from './agent-tasks.service.js';

@Controller()
export class AgentTasksController {
  constructor(
    private readonly tasks: AgentTasksService,
    private readonly runner: AgentRunner,
  ) {}

  /** What the application is waiting for: the agent's to-do list. */
  @Get('applications/:id/todo')
  todo(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.tasks.todo(id, user);
  }

  /** After a rejection: why, simply, and the next option that fits. 409 unless the file was rejected. */
  @Get('applications/:id/next-option')
  nextOption(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.tasks.nextOption(id, user);
  }

  /** "Yes, try this": starts a new application with the suggested option. */
  @Post('applications/:id/next-option/start')
  @HttpCode(200)
  startNextOption(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: z.object({ amount: z.number().int().min(1000).max(100_000_000).optional(), newEvidence: z.boolean().optional() }).default({}) }) body: { amount?: number; newEvidence?: boolean }) {
    return this.tasks.startNextOption(id, user, body.amount, body.newEvidence);
  }

  /** Stuck files for helpers, federations and admins; follow-up notes for lenders and agencies on their own files. */
  @Get('agent/alerts')
  alerts(@CurrentUser() user: User) {
    requireRole(user, 'helper', 'federation', 'admin', 'lender', 'agency');
    return this.tasks.alerts(user);
  }

  /** Admin: run the agent now instead of waiting for the next 15-minute run. */
  @Post('agent/run')
  @HttpCode(200)
  run(@CurrentUser() user: User) {
    requireRole(user, 'admin');
    return this.runner.runNow();
  }
}
