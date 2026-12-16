import { Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import type { Request } from 'express';
import { tap, type Observable } from 'rxjs';
import { EscapeService } from './escape.service.js';

/**
 * Requests that change what the plan is worked out from: loans added or removed, answers (the loan amount and purpose,
 * also through the chat agent), the choice, and the income proof or monthly spending.
 */
const CHANGES = /^\/applications\/([0-9a-f-]{36})\/(loans|answer|message|choice|income)(\/|$)/i;
const WRITES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Tells the moneylender escape agent when one of those requests succeeded, so it plans again (after its debounce).
 * Kept here so the interview and income code need no change. Scheduling is cheap: the run itself checks whether
 * anything it uses changed, and skips when nothing did.
 */
@Injectable()
export class EscapeChangesInterceptor implements NestInterceptor {
  constructor(private readonly escape: EscapeService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const req = context.switchToHttp().getRequest<Request>();
    const match = WRITES.has(req.method) ? CHANGES.exec(req.path) : null;
    if (!match) return next.handle();
    const applicationId = match[1].toLowerCase();
    return next.handle().pipe(tap({ complete: () => this.escape.schedule(applicationId) }));
  }
}
