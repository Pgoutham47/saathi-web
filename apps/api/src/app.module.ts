import './auth/auth-types.js';
import { Module } from '@nestjs/common';
import { APP_GUARD, APP_PIPE } from '@nestjs/core';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { createObserveModule } from '@nestjs/observe';
import { ThrottlerGuard, ThrottlerModule, minutes, normalizeIp } from '@nestjs/throttler';
import { drizzle } from 'drizzle-orm/node-postgres';
import { AuditModule } from './audit/audit.module.js';
import { AuthModule } from './auth/auth.module.js';
import { accountKey } from './auth/throttle.js';
import { ConsentModule } from './consent/consent.module.js';
import { HealthController } from './health/health.controller.js';
import { InterviewModule } from './interview/interview.module.js';
import { IncomeModule } from './income/income.module.js';
import { DocumentsModule } from './documents/documents.module.js';
import { ApplicationFileModule } from './application-file/application-file.module.js';
import { LendingModule } from './lending/lending.module.js';
import { AgentTasksModule } from './agent-tasks/agent-tasks.module.js';
import { TeamModule } from './team/team.module.js';
import { BankManagerModule } from './team/bank-manager/bank-manager.module.js';
import { MoneylenderEscapeModule } from './team/moneylender-escape/escape.module.js';
import { NeverGiveUpModule } from './team/never-give-up/never-give-up.module.js';
import { ReadinessModule } from './readiness/readiness.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { MeModule } from './me/me.module.js';
import { FederationModule } from './federation/federation.module.js';
import { GroupsModule } from './groups/groups.module.js';
import { HelpersModule } from './helpers/helpers.module.js';
import { SchemesModule } from './schemes/schemes.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

/** The web app's origin: it calls the API through its own /api path, so its requests carry this Origin. */
export const webOrigins = () => (process.env.WEB_ORIGIN ?? 'http://localhost:3100').split(',').map((o) => o.trim());

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Rate limits run before sign-in checks. `default`: per IP address. `account`: per phone or email named in the body.
    ThrottlerModule.forRoot([
      { name: 'default', ttl: minutes(1), limit: 120 },
      {
        name: 'account',
        ttl: minutes(15),
        limit: 10,
        skipIf: (context) => !accountKey(context.switchToHttp().getRequest()),
        getTracker: (req) => `${accountKey(req)}|${normalizeIp(req.ip)}`,
      },
    ]),
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        drizzle,
        connection: config.getOrThrow<string>('DATABASE_URL'),
      }),
    }),
    // Every route needs a signed-in user unless it is marked @Public().
    AuthenticationModule.forRoot({
      session: {
        absoluteTtl: '30d',
        idleTtl: '7d',
        trustedOrigins: webOrigins(),
      },
    }),
    AuditModule,
    AuthModule,
    ConsentModule,
    MeModule,
    SchemesModule,
    InterviewModule,
    IncomeModule,
    DocumentsModule,
    ApplicationFileModule,
    LendingModule,
    AgentTasksModule,
    TeamModule,
    BankManagerModule,
    MoneylenderEscapeModule,
    NeverGiveUpModule,
    // Phase 6: groups, helpers and federations
    HelpersModule,
    GroupsModule,
    FederationModule,
    ReadinessModule,
    ReportsModule,
    // NestJS Observe (tracing, logs, errors). Sends nothing until OBSERVE_APP_KEY is set in .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'api',
    }),
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_PIPE, useValue: new StandardSchemaValidationPipe() },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
