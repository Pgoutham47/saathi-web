import { Module } from '@nestjs/common';
import { DocumentsModule } from '../documents/documents.module.js';
import { IncomeModule } from '../income/income.module.js';
import { InterviewModule } from '../interview/interview.module.js';
import { LendingModule } from '../lending/lending.module.js';
import { ReadinessController } from './readiness.controller.js';
import { ReadinessService } from './readiness.service.js';

/** Phase 7: the readiness score (fixed published weights, plain reasons, not yet calibrated). Never decides eligibility. */
@Module({
  imports: [DocumentsModule, IncomeModule, InterviewModule, LendingModule],
  controllers: [ReadinessController],
  providers: [ReadinessService],
  exports: [ReadinessService],
})
export class ReadinessModule {}
