import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { ApplicationFileModule } from '../application-file/application-file.module.js';
import { ConsentModule } from '../consent/consent.module.js';
import { DocumentsModule } from '../documents/documents.module.js';
import { InterviewModule } from '../interview/interview.module.js';
import { LendingModule } from '../lending/lending.module.js';
import { SchemesModule } from '../schemes/schemes.module.js';
import { SmsModule } from '../sms/sms.module.js';
import { UsersModule } from '../users/users.module.js';
import { AgentActionsService } from './agent-actions.service.js';
import { AgentRunner } from './agent-runner.service.js';
import { AgentTasksController } from './agent-tasks.controller.js';
import { AgentTasksService } from './agent-tasks.service.js';
import { Clock } from './clock.js';
import { ApplicationStateReader } from './state.js';

/**
 * Phase 5: the agent works on its own. A to-do list per application, SMS reminders, follow-ups on stuck files,
 * alerts for helpers, and the next option after a rejection. Every effect goes through AgentActionsService's allow-list.
 */
@Module({
  imports: [ScheduleModule.forRoot(), ApplicationFileModule, ConsentModule, DocumentsModule, InterviewModule, LendingModule, SchemesModule, SmsModule, UsersModule],
  controllers: [AgentTasksController],
  providers: [AgentActionsService, AgentRunner, AgentTasksService, ApplicationStateReader, Clock],
  exports: [AgentRunner, Clock],
})
export class AgentTasksModule {}
