import { Injectable, Logger } from '@nestjs/common';

export type IncomeChangeListener = (applicationId: string) => void | Promise<void>;

/**
 * In-process notice that an application's proof of income changed (a file added or removed), fired after the change is
 * saved. The agent team listens, so the income detective looks again. A listener's error never breaks the upload.
 */
@Injectable()
export class IncomeChanges {
  private readonly logger = new Logger(IncomeChanges.name);
  private readonly listeners = new Set<IncomeChangeListener>();

  subscribe(listener: IncomeChangeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async publish(applicationId: string) {
    for (const listener of this.listeners) {
      try {
        await listener(applicationId);
      } catch (error) {
        this.logger.warn(`An income change listener failed: ${error instanceof Error ? error.name : 'error'}`);
      }
    }
  }
}
