import { Module } from '@nestjs/common';
import { FederationController } from './federation.controller.js';
import { FederationService } from './federation.service.js';

/** Phase 6: the SHG federation's view of its groups and helpers. */
@Module({ controllers: [FederationController], providers: [FederationService] })
export class FederationModule {}
