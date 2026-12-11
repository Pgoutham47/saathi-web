import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { z } from 'zod';
import type { User } from '../users/user.js';
import { ApplicantStatusService } from './applicant-status.service.js';

const replySchema = z.object({ text: z.string().trim().max(1000).optional(), documentId: z.uuid().optional() }).refine((r) => !!r.text || !!r.documentId, 'reply-empty');
const consentSchema = z.object({ given: z.boolean() });

/** The applicant's view of a sent file: each step, questions from the lender or agency, and replies. */
@Controller('applications/:id')
export class ApplicantStatusController {
  constructor(private readonly status: ApplicantStatusService) {}

  @Get('status')
  view(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.status.view(id, user);
  }

  @Post('requests/:requestId/reply')
  @HttpCode(200)
  reply(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('requestId', ParseUUIDPipe) requestId: string,
    @Body({ schema: replySchema }) body: z.infer<typeof replySchema>,
  ) {
    return this.status.reply(id, requestId, user, body);
  }

  @Post('offer/response')
  @HttpCode(200)
  offerResponse(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: z.object({ offerId: z.number().int().positive(), accept: z.boolean() }) }) body: { offerId: number; accept: boolean }) {
    return this.status.respondToOffer(id, user, body.offerId, body.accept);
  }

  @Put('repayment-consent')
  consent(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Body({ schema: consentSchema }) body: z.infer<typeof consentSchema>) {
    return this.status.repaymentConsent(id, user, body.given);
  }
}
