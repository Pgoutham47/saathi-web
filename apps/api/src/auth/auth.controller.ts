import { Body, Controller, ForbiddenException, HttpCode, Post, UnauthorizedException } from '@nestjs/common';
import { CurrentUser, PasswordHasher, Public, SignInService } from '@nestjs/authentication';
import { Throttle, minutes } from '@nestjs/throttler';
import { AuditService } from '../audit/audit.service.js';
import { publicUser, STAFF_ROLES, type User } from '../users/user.js';
import { UsersRepository } from '../users/users.repository.js';
import {
  phoneCodeRequestSchema,
  phoneCodeVerifySchema,
  staffSignInSchema,
  type PhoneCodeRequest,
  type PhoneCodeVerify,
  type StaffSignIn,
} from './auth.schemas.js';
import { PhoneCodeService } from './phone-code.service.js';
import { accountKey } from './throttle.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly phoneCodes: PhoneCodeService,
    private readonly users: UsersRepository,
    private readonly signIn: SignInService,
    private readonly passwords: PasswordHasher,
    private readonly audit: AuditService,
  ) {}

  /** Sends a sign-in code to a phone. Answers the same whether or not the phone has an account. */
  @Public()
  @Throttle({
    default: { limit: 10, ttl: minutes(15) },
    // Per phone, from any IP address, so nobody can flood a phone with codes.
    account: { limit: 3, ttl: minutes(15), getTracker: accountKey },
  })
  @Post('phone/code')
  @HttpCode(202)
  async sendCode(@Body({ schema: phoneCodeRequestSchema }) body: PhoneCodeRequest) {
    const { devCode } = await this.phoneCodes.send(body.phone);
    return { sent: true, ...(devCode ? { devCode } : {}) };
  }

  /** Checks the code and signs the phone in, creating an applicant account the first time. */
  @Public()
  @Throttle({
    default: { limit: 30, ttl: minutes(15) },
    account: { limit: 10, ttl: minutes(15) },
  })
  @Post('phone/verify')
  @HttpCode(200)
  async verifyCode(@Body({ schema: phoneCodeVerifySchema }) body: PhoneCodeVerify) {
    if (!(await this.phoneCodes.verify(body.phone, body.code))) {
      throw new UnauthorizedException('Wrong or expired code. Ask for a new one.');
    }
    const { user, created } = await this.users.findOrCreateByPhone(body.phone, body.language ?? 'en');
    if (STAFF_ROLES.includes(user.role)) throw new ForbiddenException('Staff sign in with email.');
    if (created) await this.audit.record('account.created', { actorId: user.id, details: { method: 'phone' } });
    await this.signIn.signIn(user.id, { method: 'phone-code' });
    await this.audit.record('signed-in', { actorId: user.id, details: { method: 'phone-code' } });
    return { user: publicUser(user), isNew: created };
  }

  /** Staff (lenders, agencies, federations, admins) sign in with email and password. */
  @Public()
  @Throttle({
    default: { limit: 30, ttl: minutes(15) },
    account: { limit: 5, ttl: minutes(15) },
  })
  @Post('staff/sign-in')
  @HttpCode(200)
  async staffSignIn(@Body({ schema: staffSignInSchema }) body: StaffSignIn) {
    const email = body.email.trim().normalize('NFC').toLowerCase();
    const found = await this.users.findStaffCredentials(email);
    // With no account, verify() checks a dummy hash, so timing doesn't reveal which emails exist.
    const valid = await this.passwords.verify(body.password, found?.passwordHash);
    if (!valid || !found?.passwordHash || !STAFF_ROLES.includes(found.user.role)) {
      throw new UnauthorizedException('Wrong email or password');
    }
    if (this.passwords.needsRehash(found.passwordHash)) {
      await this.users.updatePasswordHash(found.user.id, await this.passwords.hash(body.password));
    }
    await this.signIn.signIn(found.user.id, { method: 'password' });
    await this.audit.record('signed-in', { actorId: found.user.id, details: { method: 'password' } });
    return { user: publicUser(found.user) };
  }

  @Post('sign-out')
  @HttpCode(204)
  async signOut(@CurrentUser() user: User) {
    await this.signIn.signOut();
    await this.audit.record('signed-out', { actorId: user.id });
  }
}
