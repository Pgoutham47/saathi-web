import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { requireRole } from '../auth/require-role.js';
import { ConsentService } from '../consent/consent.service.js';
import { InterviewRepository, type Application } from '../interview/interview.repository.js';
import type { User } from '../users/user.js';

/** The applicant's own open application, after the notice is agreed. Shared by the documents and the application file. */
@Injectable()
export class ApplicationAccess {
  constructor(
    private readonly consent: ConsentService,
    private readonly interview: InterviewRepository,
  ) {}

  async mine(id: string, user: User): Promise<Application> {
    requireRole(user, 'applicant');
    if (!(await this.consent.current(user.id))) throw new ForbiddenException('consent-required');
    const application = await this.interview.getApplication(id, user.id);
    if (!application || application.closedAt) throw new NotFoundException('No such application.');
    return application;
  }

  /** The application, once a scheme or the bank loan has been chosen. */
  async chosen(id: string, user: User): Promise<Application & { choice: NonNullable<Application['choice']> }> {
    const application = await this.mine(id, user);
    if (application.stage !== 'chosen' || !application.choice) throw new ConflictException('choose-first');
    return application as Application & { choice: NonNullable<Application['choice']> };
  }
}
