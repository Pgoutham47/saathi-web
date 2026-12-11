import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import { HELPER_KINDS } from '../db/schema.js';
import { phoneSchema } from '../groups/groups.schemas.js';
import { KARNATAKA_DISTRICTS } from '../profile/facts.js';
import type { User } from '../users/user.js';
import { FederationService } from './federation.service.js';

const codeQuery = z.object({ code: z.string().max(60).optional() });
const helperSchema = z.object({ phone: phoneSchema, name: z.string().trim().min(1).max(80), kind: z.enum(HELPER_KINDS), federationCode: z.string().max(60).optional() });
const districts = KARNATAKA_DISTRICTS.map((d) => d.value) as [string, ...string[]];
const federationSchema = z.object({
  code: z.string().trim().regex(/^[a-z0-9-]{2,60}$/),
  name: z.string().trim().min(2).max(120),
  district: z.enum(districts).nullable().optional(),
});
const memberSchema = z.object({ email: z.email().max(200), federationCode: z.string().max(60) });

@Controller('federation')
export class FederationController {
  constructor(private readonly federation: FederationService) {}

  /** Member groups and the helpers' applications, stuck ones first. Admins name the federation with ?code=. */
  @Get('overview')
  overview(@CurrentUser() user: User, @Query({ schema: codeQuery }) query: z.infer<typeof codeQuery>) {
    return this.federation.overview(user, query.code);
  }

  @Get('helpers')
  helpers(@CurrentUser() user: User, @Query({ schema: codeQuery }) query: z.infer<typeof codeQuery>) {
    return this.federation.listHelpers(user, query.code);
  }

  @Post('helpers')
  @HttpCode(200)
  addHelper(@CurrentUser() user: User, @Body({ schema: helperSchema }) body: z.infer<typeof helperSchema>) {
    return this.federation.addHelper(user, body);
  }

  @Get('admin/federations')
  async list(@CurrentUser() user: User) {
    return { federations: await this.federation.listFederations(user) };
  }

  @Post('admin/federations')
  addFederation(@CurrentUser() user: User, @Body({ schema: federationSchema }) body: z.infer<typeof federationSchema>) {
    return this.federation.addFederation(user, body);
  }

  @Post('admin/members')
  @HttpCode(200)
  addMember(@CurrentUser() user: User, @Body({ schema: memberSchema }) body: z.infer<typeof memberSchema>) {
    return this.federation.addMember(user, body);
  }
}
