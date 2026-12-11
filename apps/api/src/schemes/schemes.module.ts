import { Module } from '@nestjs/common';
import { SchemesAdminController } from './schemes.controller.js';
import { SchemesService } from './schemes.service.js';

@Module({
  controllers: [SchemesAdminController],
  providers: [SchemesService],
  exports: [SchemesService],
})
export class SchemesModule {}
