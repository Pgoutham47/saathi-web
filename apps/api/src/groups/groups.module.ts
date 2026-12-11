import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { ConsentModule } from '../consent/consent.module.js';
import { DocumentsModule } from '../documents/documents.module.js';
import { HelpersModule } from '../helpers/helpers.module.js';
import { InterviewModule } from '../interview/interview.module.js';
import { GroupsController } from './groups.controller.js';
import { GroupsService } from './groups.service.js';

/** Phase 6: SHGs and group enterprises as applicants. */
@Module({
  imports: [AuthModule, ConsentModule, DocumentsModule, HelpersModule, InterviewModule],
  controllers: [GroupsController],
  providers: [GroupsService],
})
export class GroupsModule {}
