import { Module } from '@nestjs/common';
import { ActingResolver } from '../helpers/acting.js';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { DrizzleSessionStore } from './drizzle-session.store.js';
import { PHONE_CODE_OPTIONS, PhoneCodeService, type PhoneCodeOptions } from './phone-code.service.js';
import { SessionAuth } from './session-auth.provider.js';

@Module({
  imports: [UsersModule],
  controllers: [AuthController],
  providers: [
    SessionAuth,
    ActingResolver,
    DrizzleSessionStore,
    PhoneCodeService,
    {
      provide: PHONE_CODE_OPTIONS,
      useFactory: (): PhoneCodeOptions => {
        const delivery = process.env.OTP_DELIVERY === 'sms' ? 'sms' : 'log';
        const secret = process.env.OTP_SECRET;
        if (!secret || secret.length < 32) throw new Error('OTP_SECRET must be set (at least 32 characters).');
        if (delivery === 'log' && process.env.NODE_ENV === 'production') {
          throw new Error('OTP_DELIVERY=log shows sign-in codes to the caller; it is refused in production.');
        }
        return { secret, delivery, ttlMs: 10 * 60_000, maxAttempts: 5 };
      },
    },
  ],
  // Phase 6: helpers and groups send consent codes and check who may act for whom.
  exports: [PhoneCodeService, ActingResolver],
})
export class AuthModule {}
