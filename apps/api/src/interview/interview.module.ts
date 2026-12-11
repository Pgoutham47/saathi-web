import { Module } from '@nestjs/common';
import { ConsentModule } from '../consent/consent.module.js';
import { SchemesModule } from '../schemes/schemes.module.js';
import { InterviewController } from './interview.controller.js';
import { InterviewRepository } from './interview.repository.js';
import { InterviewService } from './interview.service.js';

@Module({
  imports: [SchemesModule, ConsentModule],
  controllers: [InterviewController],
  providers: [InterviewRepository, InterviewService],
  exports: [InterviewRepository],
})
export class InterviewModule {}
