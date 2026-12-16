import { Module } from '@nestjs/common';
import { ApplicationFileModule } from '../../application-file/application-file.module.js';
import { ConsentModule } from '../../consent/consent.module.js';
import { UsersModule } from '../../users/users.module.js';
import { BankManagerController } from './bank-manager.controller.js';
import { BANK_MANAGER, BankManagerService } from './bank-manager.service.js';
import { ClaudeBankManager, type BankManager } from './manager.js';
import { teamOn } from '../team-mode.js';

/** Claude when the team is on (TEAM_MODE, see team-mode.ts); otherwise the review is off and the screen says so. */
export function chooseBankManager(env: NodeJS.ProcessEnv = process.env): BankManager | null {
  return teamOn(env) ? new ClaudeBankManager() : null;
}

/**
 * Agent 3 of the team: the mock bank manager. It reads the application file through the file's own read-only view,
 * so it imports ApplicationFileModule (which imports TeamModule; never the other way round).
 */
@Module({
  imports: [ApplicationFileModule, ConsentModule, UsersModule],
  controllers: [BankManagerController],
  providers: [BankManagerService, { provide: BANK_MANAGER, useFactory: () => chooseBankManager() }],
  exports: [BankManagerService],
})
export class BankManagerModule {}
