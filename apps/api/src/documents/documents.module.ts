import { Module } from '@nestjs/common';
import { ConsentModule } from '../consent/consent.module.js';
import { InterviewModule } from '../interview/interview.module.js';
import { SchemesModule } from '../schemes/schemes.module.js';
import { ApplicationAccess } from './applicant.js';
import { DocumentsController } from './documents.controller.js';
import { DocumentsRepository } from './documents.repository.js';
import { DocumentsService } from './documents.service.js';
import { chooseReader } from './reader/claude-reader.js';
import { DOCUMENT_READER } from './reader/reader.js';
import { DocumentStorage } from './storage.js';

@Module({
  imports: [ConsentModule, InterviewModule, SchemesModule],
  controllers: [DocumentsController],
  providers: [
    ApplicationAccess,
    DocumentsRepository,
    DocumentsService,
    DocumentStorage,
    { provide: DOCUMENT_READER, useFactory: chooseReader },
  ],
  exports: [ApplicationAccess, DocumentsService],
})
export class DocumentsModule {}
