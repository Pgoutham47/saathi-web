import { Module } from '@nestjs/common';
import { ConsentModule } from '../consent/consent.module.js';
import { InterviewModule } from '../interview/interview.module.js';
import { DocumentsModule } from '../documents/documents.module.js';
import { UsersModule } from '../users/users.module.js';
import { MeController } from './me.controller.js';

@Module({ imports: [UsersModule, ConsentModule, InterviewModule, DocumentsModule], controllers: [MeController] })
export class MeModule {}
