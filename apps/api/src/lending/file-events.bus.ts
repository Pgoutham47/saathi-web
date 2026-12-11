import { Injectable, Logger } from '@nestjs/common';
import type { FileEventType } from '../db/schema.js';

/** One step of a sent file, as stored in file_events. */
export interface FileEvent {
  id: number;
  fileId: string;
  applicationId: string;
  type: FileEventType;
  actorId: string | null;
  actorRole: 'applicant' | 'lender' | 'agency' | 'system';
  requestId: string | null;
  details: Record<string, string | number | boolean | null> | null;
  at: Date;
}

export type FileEventListener = (event: FileEvent) => void | Promise<void>;

/**
 * In-process notice of file steps (lender asked for X, applicant replied, decision recorded…), fired after the row is
 * written. For the agent (Phase 5). A listener's error is logged and never breaks the request that caused the event.
 */
@Injectable()
export class FileEventsBus {
  private readonly logger = new Logger(FileEventsBus.name);
  private readonly listeners = new Set<FileEventListener>();

  subscribe(listener: FileEventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async publish(events: FileEvent[]) {
    for (const event of events) {
      for (const listener of this.listeners) {
        try {
          await listener(event);
        } catch (error) {
          this.logger.warn(`A file event listener failed on ${event.type}: ${error instanceof Error ? error.name : 'error'}`);
        }
      }
    }
  }
}
