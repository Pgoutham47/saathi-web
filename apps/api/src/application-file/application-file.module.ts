import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { DocumentsModule } from '../documents/documents.module.js';
import { IncomeModule } from '../income/income.module.js';
import { InterviewModule } from '../interview/interview.module.js';
import { LendingModule } from '../lending/lending.module.js';
import { SchemesModule } from '../schemes/schemes.module.js';
import { TeamModule } from '../team/team.module.js';
import { ApplicationFileController } from './application-file.controller.js';
import { ApplicationFileService } from './application-file.service.js';

@Module({
  imports: [AuthModule, DocumentsModule, IncomeModule, InterviewModule, LendingModule, SchemesModule, TeamModule],
  controllers: [ApplicationFileController],
  providers: [ApplicationFileService],
  exports: [ApplicationFileService],
})
export class ApplicationFileModule {}
