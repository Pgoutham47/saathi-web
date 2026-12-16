import { Module } from '@nestjs/common';
import { ConsentModule } from '../consent/consent.module.js';
import { InterviewModule } from '../interview/interview.module.js';
import { UsersModule } from '../users/users.module.js';
import { IncomeChanges } from './income-changes.js';
import { IncomeController } from './income.controller.js';
import { IncomeRepository } from './income.repository.js';
import { IncomeService } from './income.service.js';

/** Phase 2: proof of income. Other modules read the summary through IncomeService.summaryFor; IncomeChanges says when it changed. */
@Module({
  imports: [InterviewModule, ConsentModule, UsersModule],
  controllers: [IncomeController],
  providers: [IncomeChanges, IncomeRepository, IncomeService],
  exports: [IncomeChanges, IncomeRepository, IncomeService],
})
export class IncomeModule {}
