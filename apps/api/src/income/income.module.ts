import { Module } from '@nestjs/common';
import { ConsentModule } from '../consent/consent.module.js';
import { InterviewModule } from '../interview/interview.module.js';
import { UsersModule } from '../users/users.module.js';
import { IncomeController } from './income.controller.js';
import { IncomeRepository } from './income.repository.js';
import { IncomeService } from './income.service.js';

/** Phase 2: proof of income. Other modules read the summary through IncomeService.summaryFor. */
@Module({
  imports: [InterviewModule, ConsentModule, UsersModule],
  controllers: [IncomeController],
  providers: [IncomeRepository, IncomeService],
  exports: [IncomeService],
})
export class IncomeModule {}
