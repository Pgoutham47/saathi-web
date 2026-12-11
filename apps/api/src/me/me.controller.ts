import { Body, Controller, Delete, Get, HttpCode, Patch } from '@nestjs/common';
import { CurrentUser, SignInService, SessionService } from '@nestjs/authentication';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import { ConsentService } from '../consent/consent.service.js';
import { CURRENT_NOTICE_VERSION } from '../consent/notice.js';
import { InterviewRepository } from '../interview/interview.repository.js';
import { DocumentsService } from '../documents/documents.service.js';
import { LANGUAGES } from '../db/schema.js';
import { publicUser, type User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';

const updateSchema = z.object({
  language: z.enum(LANGUAGES).optional(),
  name: z.string().trim().max(80).nullable().optional(),
});

@Controller('me')
export class MeController {
  constructor(
    private readonly users: UsersRepository,
    private readonly consent: ConsentService,
    private readonly audit: AuditService,
    private readonly signIn: SignInService,
    private readonly sessions: SessionService,
    private readonly interview: InterviewRepository,
    private readonly documents: DocumentsService,
  ) {}

  /** Who is signed in, and whether they have agreed to the current notice. */
  @Get()
  async me(@CurrentUser() user: User) {
    const consent = await this.consent.current(user.id);
    return {
      user: publicUser(user),
      consent: { required: CURRENT_NOTICE_VERSION, given: !!consent, givenAt: consent?.givenAt ?? null },
    };
  }

  @Patch()
  async update(@CurrentUser() user: User, @Body({ schema: updateSchema }) body: z.infer<typeof updateSchema>) {
    const updated = (await this.users.update(user.id, body)) ?? user;
    if (body.language && body.language !== user.language) {
      await this.audit.record('language.changed', { actorId: user.id, details: { from: user.language, to: body.language } });
    }
    return { user: publicUser(updated) };
  }

  /** The person's own history log. */
  @Get('history')
  async history(@CurrentUser() user: User) {
    return { events: await this.audit.listFor(user.id) };
  }

  /**
   * Delete my data: removes the phone number, email and name, the business answers, loans and conversations at once,
   * withdraws consent and signs out everywhere.
   * The id stays, so the history log and the proof of consent (which hold no personal details) still make sense.
   */
  @Delete()
  @HttpCode(200)
  async remove(@CurrentUser() user: User) {
    await this.consent.withdraw(user.id);
    // Document files and approvals go before the applications they belong to.
    await this.documents.eraseFor(user.id);
    await this.interview.eraseFor(user.id);
    // No helper keeps working for (or as) a person who deleted their data.
    await this.users.endHelperLinks(user.id);
    await this.users.erase(user.id);
    await this.audit.record('data.deleted', { actorId: user.id });
    await this.signIn.signOut();
    await this.sessions.revokeAll(user.id);
    return { deleted: true };
  }
}
