import { Module } from '@nestjs/common';
import { DocumentsModule } from '../documents/documents.module.js';
import { DocumentStorage } from '../documents/storage.js';
import { IncomeModule } from '../income/income.module.js';
import { InterviewModule } from '../interview/interview.module.js';
import { SchemesModule } from '../schemes/schemes.module.js';
import { ApplicantStatusController } from './applicant-status.controller.js';
import { ApplicantStatusService } from './applicant-status.service.js';
import { DeskController } from './desk.controller.js';
import { FileEventsBus } from './file-events.bus.js';
import { FileStatusService } from './file-status.service.js';
import { LendingService } from './lending.service.js';

/**
 * Phase 4: the lender's and agency's side. Sent files are routed here, officers ask and decide, applicants follow
 * each step and reply. Other phases read files through FileStatusService and FileEventsBus (docs/notes/phase4-contract.md).
 */
@Module({
  imports: [DocumentsModule, IncomeModule, InterviewModule, SchemesModule],
  controllers: [DeskController, ApplicantStatusController],
  providers: [LendingService, ApplicantStatusService, FileStatusService, FileEventsBus, DocumentStorage],
  exports: [LendingService, FileStatusService, FileEventsBus],
})
export class LendingModule {}
