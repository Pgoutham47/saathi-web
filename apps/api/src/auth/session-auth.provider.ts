import { Injectable, type ExecutionContext } from '@nestjs/common';
import { AuthenticationRegistry, SessionCookieProvider, type SessionRecord } from '@nestjs/authentication';
import { ActingResolver } from '../helpers/acting.js';
import type { User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';

/** Reads the session cookie and loads its user. A deleted user ends the session. */
@Injectable()
export class SessionAuth extends SessionCookieProvider<User> {
  constructor(
    private readonly usersRepository: UsersRepository,
    registry: AuthenticationRegistry,
    private readonly acting: ActingResolver,
  ) {
    super();
    registry.registerProvider(this);
  }

  validate(session: SessionRecord) {
    return this.usersRepository.findById(session.userId);
  }

  /** Phase 6: while a helper or a group's leader acts for an applicant, applicant routes run as that applicant. */
  override async authenticate(context: ExecutionContext) {
    const result = await super.authenticate(context);
    if (!result) return result;
    const request = context.getType() === 'http' ? context.switchToHttp().getRequest<{ method?: string; originalUrl?: string; url?: string }>() : {};
    return { ...result, user: await this.acting.resolve(result.user, result.session?.metadata, request) };
  }
}
