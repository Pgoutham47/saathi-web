import { Body, Controller, Get, Header, HttpCode, Param, ParseUUIDPipe, Post, StreamableFile } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import { DOCUMENT_KINDS, ORGANISATION_KINDS, REJECTION_REASONS } from '../db/schema.js';
import { KARNATAKA_DISTRICTS } from '../profile/facts.js';
import type { User } from '../users/user.js';
import { bankTerms, type BankTerms } from './bank-offer.js';
import { LendingService } from './lending.service.js';

const DISTRICTS = KARNATAKA_DISTRICTS.map((d) => d.value as string);
const district = z
  .string()
  .refine((d) => DISTRICTS.includes(d), 'unknown district')
  .nullable();
const isoDate = z.iso.date();

const askSchema = z.object({
  items: z
    .array(
      z.object({
        kind: z.enum(['document', 'question']),
        documentKind: z.enum(DOCUMENT_KINDS).optional(),
        note: z.string().trim().max(500).optional(),
      }),
    )
    .min(1)
    .max(10),
});
const decisionSchema = z.discriminatedUnion('decision', [
  z.object({ decision: z.literal('approve') }),
  z.object({ decision: z.literal('reject'), reason: z.enum(REJECTION_REASONS), note: z.string().trim().max(1000).optional() }),
]);
const loanSchema = z.object({ amount: z.number().int().positive().max(100_000_000), on: isoDate });
const subsidySchema = z.object({ stage: z.enum(['approved', 'released']), amount: z.number().int().positive().max(100_000_000).optional(), on: isoDate });
const repaymentSchema = z.object({ months: z.union([z.literal(3), z.literal(6), z.literal(12)]), outcome: z.enum(['on_time', 'late']) });

const organisationSchema = z.object({
  kind: z.enum(ORGANISATION_KINDS),
  code: z.string().regex(/^[a-z0-9-]{2,40}$/),
  name: z.string().trim().min(2).max(120),
  district,
});
const memberSchema = z.object({ email: z.email(), organisationCode: z.string().min(2).max(40) });
const routeSchema = z.object({
  routeKey: z.string().regex(/^(@lender|@agency|bank_loan|[a-z0-9-]+)$/),
  district,
  organisationCode: z.string().min(2).max(40),
});

/** The lender's and agency's dashboard (roles lender and agency), and its set-up (admin). */
@Controller('desk')
export class DeskController {
  constructor(private readonly lending: LendingService) {}

  /** Incoming files for the officer's branch or office, with the "following the money" totals. */
  @Get('files')
  inbox(@CurrentUser() user: User) {
    return this.lending.inbox(user);
  }

  @Get('files/:fileId')
  file(@CurrentUser() user: User, @Param('fileId', ParseUUIDPipe) fileId: string) {
    return this.lending.view(user, fileId);
  }

  /** The full phone number (the file shows the last 4 digits). Each look is recorded in the applicant's history. */
  @Get('files/:fileId/phone')
  phone(@CurrentUser() user: User, @Param('fileId', ParseUUIDPipe) fileId: string) {
    return this.lending.applicantPhone(user, fileId);
  }

  @Get('files/:fileId/documents/:documentId')
  @Header('Cache-Control', 'no-store')
  @Header('Content-Security-Policy', 'sandbox')
  async document(@CurrentUser() user: User, @Param('fileId', ParseUUIDPipe) fileId: string, @Param('documentId', ParseUUIDPipe) documentId: string) {
    const { body, mimeType } = await this.lending.documentFile(user, fileId, documentId);
    // Not kept in the browser's cache (branch computers are shared); a PDF opens sandboxed, without the app's rights.
    return new StreamableFile(body, { type: mimeType, disposition: 'inline' });
  }

  /** Asks the applicant for missing items (one round). */
  @Post('files/:fileId/requests')
  @HttpCode(200)
  ask(@CurrentUser() user: User, @Param('fileId', ParseUUIDPipe) fileId: string, @Body({ schema: askSchema }) body: z.infer<typeof askSchema>) {
    return this.lending.ask(user, fileId, body.items);
  }

  @Post('files/:fileId/decision')
  @HttpCode(200)
  decide(@CurrentUser() user: User, @Param('fileId', ParseUUIDPipe) fileId: string, @Body({ schema: decisionSchema }) body: z.infer<typeof decisionSchema>) {
    return this.lending.decide(user, fileId, body.decision === 'approve' ? { approve: true } : { approve: false, reason: body.reason, note: body.note });
  }

  @Post('files/:fileId/offer')
  @HttpCode(200)
  offer(@CurrentUser() user: User, @Param('fileId', ParseUUIDPipe) fileId: string, @Body({ schema: bankTerms }) terms: BankTerms) {
    return this.lending.publishOffer(user, fileId, terms);
  }

  @Post('files/:fileId/loan')
  @HttpCode(200)
  loan(@CurrentUser() user: User, @Param('fileId', ParseUUIDPipe) fileId: string, @Body({ schema: loanSchema }) body: z.infer<typeof loanSchema>) {
    return this.lending.loanGiven(user, fileId, body);
  }

  @Post('files/:fileId/subsidy')
  @HttpCode(200)
  subsidy(@CurrentUser() user: User, @Param('fileId', ParseUUIDPipe) fileId: string, @Body({ schema: subsidySchema }) body: z.infer<typeof subsidySchema>) {
    return this.lending.subsidy(user, fileId, body);
  }

  @Post('files/:fileId/repayment')
  @HttpCode(200)
  repayment(@CurrentUser() user: User, @Param('fileId', ParseUUIDPipe) fileId: string, @Body({ schema: repaymentSchema }) body: z.infer<typeof repaymentSchema>) {
    return this.lending.repayment(user, fileId, body);
  }

  // Admin set-up

  @Get('admin/organisations')
  organisations(@CurrentUser() user: User) {
    return this.lending.listOrganisations(user);
  }

  @Post('admin/organisations')
  addOrganisation(@CurrentUser() user: User, @Body({ schema: organisationSchema }) body: z.infer<typeof organisationSchema>) {
    return this.lending.addOrganisation(user, body);
  }

  @Post('admin/members')
  @HttpCode(200)
  addMember(@CurrentUser() user: User, @Body({ schema: memberSchema }) body: z.infer<typeof memberSchema>) {
    return this.lending.addMember(user, body);
  }

  @Post('admin/routes')
  @HttpCode(200)
  addRoute(@CurrentUser() user: User, @Body({ schema: routeSchema }) body: z.infer<typeof routeSchema>) {
    return this.lending.addRoute(user, body);
  }
}
