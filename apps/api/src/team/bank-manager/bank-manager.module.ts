import { Module } from '@nestjs/common';
import { ApplicationFileModule } from '../../application-file/application-file.module.js';
import { ConsentModule } from '../../consent/consent.module.js';
import { UsersModule } from '../../users/users.module.js';
import { BankManagerController } from './bank-manager.controller.js';
import { BANK_MANAGER, BankManagerService } from './bank-manager.service.js';
import { ClaudeBankManager, type BankManager } from './manager.js';

/** Claude when it is on (AGENT_MODE=claude, or an ANTHROPIC_API_KEY); otherwise the review is off and the screen says so. */
export function chooseBankManager(env: NodeJS.ProcessEnv = process.env): BankManager | null {
  if (env.AGENT_MODE === 'scripted') return null;
  if (env.AGENT_MODE === 'claude' || env.ANTHROPIC_API_KEY) return new ClaudeBankManager();
  return null;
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
